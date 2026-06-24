import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as dns from 'dns';
import { promisify } from 'util';
import { Storefront, StorefrontDocument } from '../schemas/storefront.schema';

const resolveCname = promisify(dns.resolveCname);
const resolve4 = promisify(dns.resolve4);

/**
 * Expected CNAME target for custom domains pointing to the platform.
 */
const PLATFORM_CNAME_TARGET = 'storefront.pasaj.ir';

/**
 * Expected A record IP for apex domains.
 */
const PLATFORM_A_RECORD_IP = '185.143.234.10';

export interface DnsVerificationResult {
  domain: string;
  verified: boolean;
  apexVerified: boolean;
  wwwVerified: boolean;
  details: string;
}

/**
 * DNS Verification Service
 *
 * Checks that a custom domain's DNS records are correctly configured
 * to point to the Pasaj platform. Supports both apex domains and subdomains.
 *
 * Requirements: 17.3, 17.7
 */
@Injectable()
export class DnsVerificationService {
  private readonly logger = new Logger(DnsVerificationService.name);

  constructor(
    @InjectModel(Storefront.name) private storefrontModel: Model<StorefrontDocument>,
  ) {}

  /**
   * Verify DNS configuration for a user's custom domain.
   *
   * For apex domains (e.g., example.com):
   *   - Checks A record points to platform IP
   *   - Checks www.example.com CNAME points to storefront.pasaj.ir
   *
   * For subdomains (e.g., shop.example.com):
   *   - Checks CNAME record points to storefront.pasaj.ir
   *
   * On success, marks the domain as verified in the database.
   *
   * Requirements: 17.3, 17.7
   */
  async verifyDomain(userId: string): Promise<DnsVerificationResult> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const storefront = await this.storefrontModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();

    if (!storefront) {
      throw new NotFoundException('فروشگاه یافت نشد');
    }

    if (!storefront.customDomain) {
      throw new BadRequestException('ابتدا باید یک دامنه سفارشی تنظیم کنید');
    }

    const { domain } = storefront.customDomain;
    const isApexDomain = this.isApexDomain(domain);

    let apexVerified = false;
    let wwwVerified = false;

    if (isApexDomain) {
      // For apex domains, verify both A record and www CNAME
      apexVerified = await this.verifyARecord(domain);
      wwwVerified = await this.verifyCnameRecord(`www.${domain}`);
    } else {
      // For subdomains, verify CNAME record
      apexVerified = await this.verifyCnameRecord(domain);
      wwwVerified = true; // Not applicable for subdomains
    }

    const verified = isApexDomain ? (apexVerified && wwwVerified) : apexVerified;

    if (verified) {
      // Mark domain as verified in the database
      storefront.customDomain.verified = true;
      await storefront.save();

      this.logger.log(`Domain '${domain}' verified successfully for user ${userId}`);
    }

    const details = this.buildVerificationDetails(domain, isApexDomain, apexVerified, wwwVerified);

    return {
      domain,
      verified,
      apexVerified,
      wwwVerified,
      details,
    };
  }

  /**
   * Check if a CNAME record for the given hostname points to the platform.
   */
  async verifyCnameRecord(hostname: string): Promise<boolean> {
    try {
      const records = await resolveCname(hostname);
      return records.some(
        (record) => record.toLowerCase() === PLATFORM_CNAME_TARGET.toLowerCase(),
      );
    } catch (error: any) {
      this.logger.debug(
        `CNAME lookup failed for ${hostname}: ${error?.code || error?.message}`,
      );
      return false;
    }
  }

  /**
   * Check if an A record for the given hostname points to the platform IP.
   */
  async verifyARecord(hostname: string): Promise<boolean> {
    try {
      const records = await resolve4(hostname);
      return records.includes(PLATFORM_A_RECORD_IP);
    } catch (error: any) {
      this.logger.debug(
        `A record lookup failed for ${hostname}: ${error?.code || error?.message}`,
      );
      return false;
    }
  }

  /**
   * Determine if a domain is an apex domain (e.g., example.com vs shop.example.com).
   */
  isApexDomain(domain: string): boolean {
    const parts = domain.split('.');
    return parts.length === 2;
  }

  /**
   * Build a human-readable verification details message in Persian.
   */
  private buildVerificationDetails(
    domain: string,
    isApexDomain: boolean,
    apexVerified: boolean,
    wwwVerified: boolean,
  ): string {
    if (isApexDomain) {
      const parts: string[] = [];
      if (apexVerified && wwwVerified) {
        return `دامنه ${domain} با موفقیت تأیید شد. رکورد A و CNAME برای www به درستی تنظیم شده‌اند.`;
      }
      if (!apexVerified) {
        parts.push(
          `رکورد A برای ${domain} به آدرس ${PLATFORM_A_RECORD_IP} تنظیم نشده است.`,
        );
      }
      if (!wwwVerified) {
        parts.push(
          `رکورد CNAME برای www.${domain} به ${PLATFORM_CNAME_TARGET} تنظیم نشده است.`,
        );
      }
      return parts.join(' ');
    } else {
      if (apexVerified) {
        return `دامنه ${domain} با موفقیت تأیید شد. رکورد CNAME به درستی تنظیم شده است.`;
      }
      return `رکورد CNAME برای ${domain} به ${PLATFORM_CNAME_TARGET} تنظیم نشده است.`;
    }
  }
}
