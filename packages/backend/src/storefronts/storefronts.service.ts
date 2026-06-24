import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { randomBytes } from 'crypto';
import { Storefront, StorefrontDocument } from '../schemas/storefront.schema';
import { User, UserDocument } from '../schemas/user.schema';
import { SubscriptionService } from '../subscription/subscription.service';

@Injectable()
export class StorefrontsService {
  private readonly logger = new Logger(StorefrontsService.name);

  constructor(
    @InjectModel(Storefront.name) private storefrontModel: Model<StorefrontDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private readonly subscriptionService: SubscriptionService,
  ) {}

  /**
   * Create default storefront for a new user
   * Requirements: 6.1, 6.8
   * Called automatically during user registration
   */
  async createDefaultStorefront(
    userId: string,
    username: string,
    displayName: string,
  ): Promise<StorefrontDocument> {
    // Validate userId is a valid ObjectId
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    // Check if storefront already exists for this user
    const existingStorefront = await this.storefrontModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();

    if (existingStorefront) {
      throw new ConflictException('این کاربر قبلاً یک فروشگاه دارد');
    }

    // Create storefront with default theme and settings
    const storefront = new this.storefrontModel({
      userId: new Types.ObjectId(userId),
      slug: username.toLowerCase(),
      theme: {
        primaryColor: '#3B82F6',
        secondaryColor: '#10B981',
        backgroundColor: '#FFFFFF',
        textColor: '#1F2937',
        fontFamily: 'Vazir',
        layout: 'grid',
        gridColumns: 3,
      },
      branding: {
        showPoweredBy: true,
      },
      seo: {
        title: `فروشگاه ${displayName}`,
        description: `فروشگاه آنلاین ${displayName} - محصولات با کیفیت`,
        keywords: [],
      },
      socialLinks: {},
      settings: {
        showProductPrices: true,
        showViewCounts: true,
        enableSearch: true,
        enableFilters: true,
        contactInfo: {},
      },
      analytics: {
        totalViews: 0,
        uniqueVisitors: 0,
        averageSessionDuration: 0,
      },
    });

    try {
      const savedStorefront = await storefront.save();
      this.logger.log(`Default storefront created for user: ${username}`);
      return savedStorefront;
    } catch (error: any) {
      this.logger.error(`Failed to create storefront for user ${username}`, error?.stack);
      if (error?.code === 11000) {
        throw new ConflictException('این نام فروشگاه قبلاً استفاده شده است');
      }
      throw error;
    }
  }

  /**
   * Ensure a storefront exists for the user, creating a default one if missing.
   * Used by flows (e.g. branding image upload) that must succeed even for
   * accounts created before storefront auto-provisioning.
   */
  async ensureStorefront(userId: string): Promise<StorefrontDocument> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const existing = await this.storefrontModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();
    if (existing) return existing;

    const user = await this.userModel.findById(userId).lean().exec();
    if (!user) {
      throw new NotFoundException('کاربر یافت نشد');
    }

    return this.createDefaultStorefront(
      userId,
      (user as any).username,
      (user as any).profile?.displayName || (user as any).username,
    );
  }

  /**
   * Get storefront by userId
   * Requirements: 6.1, 6.8
   */
  async getStorefrontByUserId(userId: string): Promise<StorefrontDocument> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const storefront = await this.storefrontModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();

    if (!storefront) {
      throw new NotFoundException('فروشگاه یافت نشد');
    }

    return storefront;
  }

  /**
   * Get storefront by slug (public access)
   * Requirements: 6.1
   */
  async getStorefrontBySlug(slug: string): Promise<StorefrontDocument> {
    const storefront = await this.storefrontModel
      .findOne({ slug: slug.toLowerCase() })
      .exec();

    if (!storefront) {
      throw new NotFoundException('فروشگاه یافت نشد');
    }

    return storefront;
  }

  /**
   * Update storefront theme
   * Requirements: 6.1
   */
  async updateTheme(
    userId: string,
    themeUpdate: Partial<Storefront['theme']>,
  ): Promise<StorefrontDocument> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const storefront = await this.storefrontModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();

    if (!storefront) {
      throw new NotFoundException('فروشگاه یافت نشد');
    }

    // Update theme fields
    storefront.theme = {
      ...storefront.theme,
      ...themeUpdate,
    };

    return storefront.save();
  }

  /**
   * Update storefront branding
   * Requirements: 6.8, 25.1, 25.2, 25.3, 25.4
   *
   * Enterprise tier is required to:
   * - Hide "Powered by Pasaj" (showPoweredBy: false)
   * All tiers can update logo, coverImage, favicon, customFont, and brand colors.
   */
  async updateBranding(
    userId: string,
    brandingUpdate: Partial<Storefront['branding']>,
  ): Promise<StorefrontDocument> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const storefront = await this.storefrontModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();

    if (!storefront) {
      throw new NotFoundException('فروشگاه یافت نشد');
    }

    // Enforce Enterprise tier for hiding "Powered by Pasaj" (Requirement 25.1, 25.4)
    if (brandingUpdate.showPoweredBy === false) {
      const hasWhiteLabel = await this.subscriptionService.checkFeatureAccess(userId, 'whiteLabel');
      if (!hasWhiteLabel) {
        throw new ForbiddenException(
          'مخفی کردن برچسب «قدرت‌گرفته از پاساژ» فقط برای کاربران Enterprise در دسترس است',
        );
      }
    }

    // Update branding fields
    storefront.branding = {
      ...storefront.branding,
      ...brandingUpdate,
    };

    return storefront.save();
  }

  /**
   * Update storefront SEO settings
   * Requirements: 6.1
   */
  async updateSEO(
    userId: string,
    seoUpdate: Partial<Storefront['seo']>,
  ): Promise<StorefrontDocument> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const storefront = await this.storefrontModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();

    if (!storefront) {
      throw new NotFoundException('فروشگاه یافت نشد');
    }

    // Update SEO fields
    storefront.seo = {
      ...storefront.seo,
      ...seoUpdate,
    };

    return storefront.save();
  }

  /**
   * Update storefront settings
   * Requirements: 6.1
   */
  async updateSettings(
    userId: string,
    settingsUpdate: Partial<Storefront['settings']>,
  ): Promise<StorefrontDocument> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const storefront = await this.storefrontModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();

    if (!storefront) {
      throw new NotFoundException('فروشگاه یافت نشد');
    }

    // Update settings fields
    storefront.settings = {
      ...storefront.settings,
      ...settingsUpdate,
      contactInfo: {
        ...storefront.settings.contactInfo,
        ...(settingsUpdate.contactInfo || {}),
      },
    };

    return storefront.save();
  }

  /**
   * Update storefront social links
   * Requirements: 6.8
   */
  async updateSocialLinks(
    userId: string,
    socialLinksUpdate: Partial<Storefront['socialLinks']>,
  ): Promise<StorefrontDocument> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const storefront = await this.storefrontModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();

    if (!storefront) {
      throw new NotFoundException('فروشگاه یافت نشد');
    }

    // Update social links
    storefront.socialLinks = {
      ...storefront.socialLinks,
      ...socialLinksUpdate,
    };

    return storefront.save();
  }

  /**
   * Increment storefront view count
   * Requirements: 6.1
   */
  async incrementViews(slug: string): Promise<void> {
    await this.storefrontModel
      .updateOne(
        { slug: slug.toLowerCase() },
        {
          $inc: {
            'analytics.totalViews': 1,
          },
        },
      )
      .exec();
  }

  /**
   * Set a custom domain for the storefront
   * Only available for Growth and Enterprise tier users.
   * Generates a DNS verification token for the domain.
   * Requirements: 17.1, 17.9
   */
  async setCustomDomain(
    userId: string,
    domain: string,
  ): Promise<StorefrontDocument> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    // Enforce Growth/Enterprise tier requirement (Requirement 17.1, 13.8)
    const hasAccess = await this.subscriptionService.checkFeatureAccess(userId, 'customDomain');
    if (!hasAccess) {
      throw new ForbiddenException(
        'دامنه سفارشی فقط برای کاربران Growth و Enterprise در دسترس است',
      );
    }

    // Normalize domain to lowercase
    const normalizedDomain = domain.toLowerCase().trim();

    // Check if this domain is already used by another storefront (Requirement 17.9)
    const existingWithDomain = await this.storefrontModel
      .findOne({
        'customDomain.domain': normalizedDomain,
        userId: { $ne: new Types.ObjectId(userId) },
      })
      .exec();

    if (existingWithDomain) {
      throw new ConflictException('این دامنه قبلاً توسط فروشگاه دیگری استفاده شده است');
    }

    const storefront = await this.storefrontModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();

    if (!storefront) {
      throw new NotFoundException('فروشگاه یافت نشد');
    }

    // Generate a DNS verification token (TXT record value)
    const verificationToken = `pasaj-verify=${randomBytes(16).toString('hex')}`;

    // Set the custom domain configuration (unverified, SSL not yet enabled)
    storefront.customDomain = {
      domain: normalizedDomain,
      verified: false,
      sslEnabled: false,
      verificationToken,
    };

    const saved = await storefront.save();

    this.logger.log(
      `Custom domain '${normalizedDomain}' configured for user ${userId}. ` +
      `Verification token: ${verificationToken}`,
    );

    return saved;
  }

  /**
   * Get DNS configuration instructions for the custom domain.
   * Returns the records the user needs to add to their DNS provider.
   * Requirements: 17.2
   */
  async getDnsInstructions(userId: string): Promise<{
    domain: string;
    verified: boolean;
    sslEnabled: boolean;
    records: {
      type: string;
      name: string;
      value: string;
      purpose: string;
    }[];
    instructions: string;
  }> {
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
      throw new BadRequestException(
        'ابتدا باید یک دامنه سفارشی تنظیم کنید',
      );
    }

    const { domain, verified, sslEnabled, verificationToken } = storefront.customDomain;

    // Determine if this is an apex domain or subdomain
    const domainParts = domain.split('.');
    const isApexDomain = domainParts.length === 2;

    const records: { type: string; name: string; value: string; purpose: string }[] = [];

    // TXT record for domain verification
    records.push({
      type: 'TXT',
      name: isApexDomain ? `_pasaj.${domain}` : `_pasaj.${domain}`,
      value: verificationToken || '',
      purpose: 'تأیید مالکیت دامنه',
    });

    if (isApexDomain) {
      // For apex domains, use A record (or ALIAS/ANAME if supported)
      records.push({
        type: 'CNAME',
        name: `www.${domain}`,
        value: 'storefront.pasaj.ir',
        purpose: 'اتصال ساب‌دامین www به پاساژ',
      });
      records.push({
        type: 'A',
        name: domain,
        value: '185.143.234.10',
        purpose: 'اتصال دامنه اصلی به پاساژ',
      });
    } else {
      // For subdomains, use CNAME
      records.push({
        type: 'CNAME',
        name: domain,
        value: 'storefront.pasaj.ir',
        purpose: 'اتصال ساب‌دامین به پاساژ',
      });
    }

    const instructions = [
      `برای اتصال دامنه ${domain} به فروشگاه خود، رکوردهای DNS زیر را در پنل مدیریت دامنه خود اضافه کنید:`,
      '',
      '۱. ابتدا رکورد TXT را برای تأیید مالکیت دامنه اضافه کنید.',
      isApexDomain
        ? '۲. رکورد A را برای دامنه اصلی و رکورد CNAME را برای www اضافه کنید.'
        : '۲. رکورد CNAME را برای اتصال ساب‌دامین اضافه کنید.',
      '۳. پس از اضافه کردن رکوردها، ممکن است تا ۲۴ ساعت زمان برای انتشار DNS نیاز باشد.',
      '۴. پس از انتشار، دامنه شما به صورت خودکار تأیید و گواهی SSL صادر خواهد شد.',
    ].join('\n');

    return {
      domain,
      verified,
      sslEnabled,
      records,
      instructions,
    };
  }

  /**
   * Resolve a custom domain to its storefront slug.
   * Used by the Next.js middleware for custom domain routing.
   * Requirements: 17.5
   */
  async resolveCustomDomain(domain: string): Promise<{ slug: string } | null> {
    const storefront = await this.storefrontModel
      .findOne({
        'customDomain.domain': domain.toLowerCase().trim(),
        'customDomain.verified': true,
      })
      .select('slug')
      .lean();

    if (!storefront) return null;
    return { slug: storefront.slug };
  }

  /**
   * Remove the custom domain from the storefront
   * Requirements: 17.1, 17.9
   */
  async removeCustomDomain(userId: string): Promise<StorefrontDocument> {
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
      throw new BadRequestException('این فروشگاه دامنه سفارشی ندارد');
    }

    const removedDomain = storefront.customDomain.domain;

    // Remove the custom domain
    storefront.customDomain = undefined;

    const saved = await storefront.save();

    this.logger.log(`Custom domain '${removedDomain}' removed for user ${userId}`);

    return saved;
  }
}
