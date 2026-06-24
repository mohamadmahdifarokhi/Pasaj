import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Cron, CronExpression } from '../utils/safe-require';
import { Storefront, StorefrontDocument } from '../schemas/storefront.schema';
import { DnsVerificationService } from './dns-verification.service';
import { SslProvisioningService } from './ssl-provisioning.service';
import { EmailService } from '../email/email.service';
import { User, UserDocument } from '../schemas/user.schema';

/**
 * DomainMonitorService
 *
 * Periodically monitors all verified custom domains:
 * 1. Re-checks DNS to ensure configuration is still valid (Requirement 17.10)
 * 2. Sends notifications when a domain's DNS configuration becomes invalid
 * 3. Triggers SSL certificate renewal 30 days before expiry (Requirement 17.8)
 *
 * Requirements: 17.8, 17.10
 */
@Injectable()
export class DomainMonitorService {
  private readonly logger = new Logger(DomainMonitorService.name);

  constructor(
    @InjectModel(Storefront.name)
    private readonly storefrontModel: Model<StorefrontDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly dnsVerificationService: DnsVerificationService,
    private readonly sslProvisioningService: SslProvisioningService,
    private readonly emailService: EmailService,
  ) {}

  // ─── Scheduled Jobs ───────────────────────────────────────────────────────

  /**
   * Run DNS validation checks every 6 hours.
   * Requirements: 17.10
   */
  @Cron(CronExpression.EVERY_6_HOURS)
  async scheduledDnsCheck(): Promise<void> {
    this.logger.log('Starting scheduled domain DNS validation check');
    await this.checkAllDomains();
    this.logger.log('Scheduled domain DNS validation check complete');
  }

  /**
   * Run SSL renewal checks daily at 3 AM.
   * Requirements: 17.8
   */
  @Cron('0 3 * * *')
  async scheduledSslRenewalCheck(): Promise<void> {
    this.logger.log('Starting scheduled SSL certificate renewal check');
    await this.checkAllSslCertificates();
    this.logger.log('Scheduled SSL certificate renewal check complete');
  }

  // ─── Public Methods (also usable for manual checks) ────────────────────────

  /**
   * Check DNS configuration for all storefronts with verified custom domains.
   * Sends notifications if configuration becomes invalid.
   * Requirements: 17.10
   */
  async checkAllDomains(): Promise<{
    checked: number;
    valid: number;
    invalid: number;
    errors: string[];
  }> {
    const storefronts = await this.storefrontModel.find({
      'customDomain.domain': { $exists: true, $ne: null },
      'customDomain.verified': true,
    });

    let valid = 0;
    let invalid = 0;
    const errors: string[] = [];

    for (const storefront of storefronts) {
      try {
        await this.checkDomainHealth(storefront);
        valid++;
      } catch (error: any) {
        invalid++;
        errors.push(`${storefront.customDomain?.domain}: ${error?.message}`);
      }
    }

    return { checked: storefronts.length, valid, invalid, errors };
  }

  /**
   * Check and renew SSL certificates for all domains with SSL enabled.
   * Requirements: 17.8
   */
  async checkAllSslCertificates(): Promise<{
    checked: number;
    renewed: number;
    errors: string[];
  }> {
    const storefronts = await this.storefrontModel.find({
      'customDomain.sslEnabled': true,
    });

    let renewed = 0;
    const errors: string[] = [];

    for (const storefront of storefronts) {
      const domain = storefront.customDomain!.domain;
      try {
        const result = await this.sslProvisioningService.checkAndRenewCertificate(domain);
        if (result.renewed) {
          renewed++;
          this.logger.log(`SSL certificate renewed for domain: ${domain}`);
        }
      } catch (error: any) {
        errors.push(`${domain}: ${error?.message}`);
        this.logger.error(`SSL renewal check failed for ${domain}`, error?.stack);
      }
    }

    return { checked: storefronts.length, renewed, errors };
  }

  /**
   * Check DNS health for a single storefront.
   * If DNS configuration has become invalid, sends a notification email
   * and marks the domain as unverified.
   */
  private async checkDomainHealth(storefront: StorefrontDocument): Promise<void> {
    const domain = storefront.customDomain!.domain;
    const isApex = this.dnsVerificationService.isApexDomain(domain);

    let isValid: boolean;

    if (isApex) {
      const [apexOk, wwwOk] = await Promise.all([
        this.dnsVerificationService.verifyARecord(domain),
        this.dnsVerificationService.verifyCnameRecord(`www.${domain}`),
      ]);
      isValid = apexOk && wwwOk;
    } else {
      isValid = await this.dnsVerificationService.verifyCnameRecord(domain);
    }

    if (!isValid) {
      this.logger.warn(`DNS configuration invalid for domain: ${domain}`);

      // Mark domain as unverified and disable SSL
      storefront.customDomain!.verified = false;
      storefront.customDomain!.sslEnabled = false;
      await storefront.save();

      // Send notification to the store owner
      await this.sendInvalidDnsNotification(storefront, domain);
    }
  }

  /**
   * Send an email notification to the store owner when DNS becomes invalid.
   * Requirements: 17.10
   */
  private async sendInvalidDnsNotification(
    storefront: StorefrontDocument,
    domain: string,
  ): Promise<void> {
    try {
      const user = await this.userModel
        .findById(storefront.userId)
        .select('email')
        .lean();

      if (!user?.email) {
        this.logger.warn(`Cannot send DNS notification: no email for user ${storefront.userId}`);
        return;
      }

      await this.emailService.sendEmail({
        to: user.email,
        subject: `تنظیمات DNS دامنه ${domain} نامعتبر شده است`,
        html: this.emailService.buildHtmlEmail(
          `
          <p>کاربر گرامی،</p>
          <p>تنظیمات DNS دامنه <strong>${domain}</strong> شما دیگر معتبر نیست.</p>
          <p>لطفاً به پنل مدیریت فروشگاه مراجعه کنید و دستورالعمل‌های DNS را مجدداً بررسی نمایید.</p>
          <p>تا زمان رفع مشکل، دامنه سفارشی شما از حالت فعال خارج شده است.</p>
          <hr />
          <p>برای دریافت راهنمایی، به بخش <strong>تنظیمات دامنه</strong> در داشبورد مراجعه کنید.</p>
          `,
          `تنظیمات DNS دامنه ${domain} نامعتبر شده است`,
        ),
        text: `تنظیمات DNS دامنه ${domain} شما نامعتبر شده است. لطفاً به داشبورد مراجعه کنید.`,
      });

      this.logger.log(`DNS invalidity notification sent for domain: ${domain}`);
    } catch (error: any) {
      this.logger.error(
        `Failed to send DNS notification for domain ${domain}`,
        error?.stack,
      );
    }
  }
}
