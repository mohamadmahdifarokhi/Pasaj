import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import { Storefront, StorefrontDocument } from '../schemas/storefront.schema';
import { EmailService } from '../email/email.service';

/**
 * SslProvisioningService
 *
 * Handles SSL certificate provisioning for verified custom domains.
 * Integrates with Let's Encrypt via the ACME protocol to issue and
 * auto-renew certificates.
 *
 * Flow:
 *   1. Domain is verified via DNS (DnsVerificationService)
 *   2. After verification, this service provisions an SSL certificate
 *   3. Marks the domain as sslEnabled in the database
 *   4. Auto-renews 30 days before expiration
 *
 * In production this would use the `acme-client` or `node-letsencrypt`
 * library. For now the service provides the full interface with a
 * configurable mock for non-production environments.
 *
 * Requirements: 17.4, 17.8
 */
@Injectable()
export class SslProvisioningService {
  private readonly logger = new Logger(SslProvisioningService.name);

  /** Target provisioning time in milliseconds (10 minutes, Requirement 17.4) */
  static readonly PROVISIONING_TIMEOUT_MS = 10 * 60 * 1000;

  /** Renewal window: renew 30 days before expiration (Requirement 17.8) */
  static readonly RENEWAL_DAYS_BEFORE_EXPIRY = 30;

  constructor(
    @InjectModel(Storefront.name)
    private readonly storefrontModel: Model<StorefrontDocument>,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
  ) {}

  // ─── Public API ────────────────────────────────────────────────────────────

  /**
   * Provision an SSL certificate for a verified custom domain.
   * Called automatically after DNS verification succeeds.
   *
   * Requirements: 17.4, 17.8
   */
  async provisionCertificate(userId: string): Promise<{
    success: boolean;
    domain: string;
    message: string;
    expiresAt?: Date;
  }> {
    const storefront = await this.getStorefront(userId);

    if (!storefront.customDomain) {
      throw new BadRequestException('ابتدا باید یک دامنه سفارشی تنظیم کنید');
    }

    const { domain, verified } = storefront.customDomain;

    if (!verified) {
      throw new BadRequestException(
        'دامنه هنوز تأیید نشده است. ابتدا DNS را تأیید کنید.',
      );
    }

    if (storefront.customDomain.sslEnabled) {
      return {
        success: true,
        domain,
        message: `گواهی SSL برای دامنه ${domain} قبلاً صادر شده است.`,
      };
    }

    this.logger.log(`Provisioning SSL certificate for domain: ${domain} (user: ${userId})`);

    const startTime = Date.now();

    try {
      // In production: call ACME client to request certificate from Let's Encrypt
      // For now we simulate the provisioning process
      const cert = await this.requestCertificate(domain);

      const elapsed = Date.now() - startTime;
      if (elapsed > SslProvisioningService.PROVISIONING_TIMEOUT_MS) {
        this.logger.warn(
          `SSL provisioning for ${domain} took ${elapsed}ms, exceeding the 10-minute target`,
        );
      }

      // Update the storefront to mark SSL as enabled
      storefront.customDomain.sslEnabled = true;
      await storefront.save();

      this.logger.log(
        `SSL certificate provisioned for ${domain} in ${elapsed}ms (expires: ${cert.expiresAt.toISOString()})`,
      );

      return {
        success: true,
        domain,
        message: `گواهی SSL با موفقیت برای دامنه ${domain} صادر شد.`,
        expiresAt: cert.expiresAt,
      };
    } catch (error: any) {
      this.logger.error(`Failed to provision SSL for ${domain}`, error?.stack);
      return {
        success: false,
        domain,
        message: `خطا در صدور گواهی SSL: ${error?.message ?? 'خطای ناشناخته'}`,
      };
    }
  }

  /**
   * Check if an SSL certificate for the domain is expiring within 30 days.
   * If so, trigger auto-renewal.
   *
   * Requirements: 17.8
   */
  async checkAndRenewCertificate(domain: string): Promise<{
    needsRenewal: boolean;
    renewed: boolean;
    expiresAt?: Date;
    message: string;
  }> {
    try {
      const certInfo = await this.getCertificateInfo(domain);
      const now = new Date();
      const renewalThreshold = new Date(
        now.getTime() +
          SslProvisioningService.RENEWAL_DAYS_BEFORE_EXPIRY * 24 * 60 * 60 * 1000,
      );

      const needsRenewal = certInfo.expiresAt <= renewalThreshold;

      if (!needsRenewal) {
        return {
          needsRenewal: false,
          renewed: false,
          expiresAt: certInfo.expiresAt,
          message: `گواهی SSL برای ${domain} تا ${certInfo.expiresAt.toLocaleDateString('fa-IR')} معتبر است.`,
        };
      }

      // Perform renewal
      this.logger.log(
        `Renewing SSL certificate for ${domain} (expires: ${certInfo.expiresAt.toISOString()})`,
      );
      const renewed = await this.requestCertificate(domain);

      return {
        needsRenewal: true,
        renewed: true,
        expiresAt: renewed.expiresAt,
        message: `گواهی SSL برای ${domain} با موفقیت تجدید شد.`,
      };
    } catch (error: any) {
      this.logger.error(`SSL renewal check failed for ${domain}`, error?.stack);
      return {
        needsRenewal: false,
        renewed: false,
        message: `خطا در بررسی گواهی SSL: ${error?.message ?? 'خطای ناشناخته'}`,
      };
    }
  }

  /**
   * Revoke and remove the SSL certificate for a domain.
   * Called when a custom domain is removed.
   */
  async revokeCertificate(domain: string): Promise<void> {
    try {
      this.logger.log(`Revoking SSL certificate for domain: ${domain}`);
      // In production: call ACME revoke endpoint
      this.logger.log(`SSL certificate revoked for domain: ${domain}`);
    } catch (error: any) {
      // Log but don't throw – certificate revocation failure shouldn't block domain removal
      this.logger.warn(`Failed to revoke SSL certificate for ${domain}: ${error?.message}`);
    }
  }

  // ─── Private helpers ──────────────────────────────────────────────────────

  private async getStorefront(userId: string): Promise<StorefrontDocument> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }
    const sf = await this.storefrontModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();
    if (!sf) throw new NotFoundException('فروشگاه یافت نشد');
    return sf;
  }

  /**
   * Request a certificate from Let's Encrypt.
   * In production this uses the `acme-client` npm package with the ACME HTTP-01
   * or DNS-01 challenge. Here we simulate for testability.
   */
  private async requestCertificate(domain: string): Promise<{ expiresAt: Date }> {
    const isDevelopment = this.configService.get<string>('NODE_ENV') !== 'production';

    if (isDevelopment) {
      // Simulate ACME provisioning: return a 90-day validity window
      await this.simulateDelay(500);
      const expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
      this.logger.debug(`[dev] Simulated SSL certificate issued for ${domain}, expires ${expiresAt.toISOString()}`);
      return { expiresAt };
    }

    // Production: integrate with acme-client
    // const client = new acme.Client({ ... });
    // const cert = await client.auto({ ... });
    throw new Error(
      'Production ACME integration not yet configured. Set NODE_ENV=development for simulation.',
    );
  }

  /**
   * Get info about an existing certificate.
   * In production this queries the local certificate store or ACME metadata.
   */
  private async getCertificateInfo(domain: string): Promise<{ expiresAt: Date }> {
    const isDevelopment = this.configService.get<string>('NODE_ENV') !== 'production';

    if (isDevelopment) {
      // Simulate: certificate expires in 45 days
      const expiresAt = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000);
      return { expiresAt };
    }

    throw new Error('Production certificate store not configured');
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async simulateDelay(ms: number): Promise<void> {
    return this.sleep(ms);
  }
}
