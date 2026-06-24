"use strict";
var StorefrontsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.StorefrontsService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const crypto_1 = require("crypto");
const storefront_schema_1 = require("../schemas/storefront.schema");
const user_schema_1 = require("../schemas/user.schema");
const subscription_service_1 = require("../subscription/subscription.service");
let StorefrontsService = StorefrontsService_1 = class StorefrontsService {
    storefrontModel;
    userModel;
    subscriptionService;
    logger = new common_1.Logger(StorefrontsService_1.name);
    constructor(storefrontModel, userModel, subscriptionService) {
        this.storefrontModel = storefrontModel;
        this.userModel = userModel;
        this.subscriptionService = subscriptionService;
    }
    async createDefaultStorefront(userId, username, displayName) {
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const existingStorefront = await this.storefrontModel
            .findOne({ userId: new mongoose_2.Types.ObjectId(userId) })
            .exec();
        if (existingStorefront) {
            throw new common_1.ConflictException('این کاربر قبلاً یک فروشگاه دارد');
        }
        const storefront = new this.storefrontModel({
            userId: new mongoose_2.Types.ObjectId(userId),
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
        }
        catch (error) {
            this.logger.error(`Failed to create storefront for user ${username}`, error?.stack);
            if (error?.code === 11000) {
                throw new common_1.ConflictException('این نام فروشگاه قبلاً استفاده شده است');
            }
            throw error;
        }
    }
    async ensureStorefront(userId) {
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const existing = await this.storefrontModel
            .findOne({ userId: new mongoose_2.Types.ObjectId(userId) })
            .exec();
        if (existing)
            return existing;
        const user = await this.userModel.findById(userId).lean().exec();
        if (!user) {
            throw new common_1.NotFoundException('کاربر یافت نشد');
        }
        return this.createDefaultStorefront(userId, user.username, user.profile?.displayName || user.username);
    }
    async getStorefrontByUserId(userId) {
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const storefront = await this.storefrontModel
            .findOne({ userId: new mongoose_2.Types.ObjectId(userId) })
            .exec();
        if (!storefront) {
            throw new common_1.NotFoundException('فروشگاه یافت نشد');
        }
        return storefront;
    }
    async getStorefrontBySlug(slug) {
        const storefront = await this.storefrontModel
            .findOne({ slug: slug.toLowerCase() })
            .exec();
        if (!storefront) {
            throw new common_1.NotFoundException('فروشگاه یافت نشد');
        }
        return storefront;
    }
    async updateTheme(userId, themeUpdate) {
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const storefront = await this.storefrontModel
            .findOne({ userId: new mongoose_2.Types.ObjectId(userId) })
            .exec();
        if (!storefront) {
            throw new common_1.NotFoundException('فروشگاه یافت نشد');
        }
        storefront.theme = {
            ...storefront.theme,
            ...themeUpdate,
        };
        return storefront.save();
    }
    async updateBranding(userId, brandingUpdate) {
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const storefront = await this.storefrontModel
            .findOne({ userId: new mongoose_2.Types.ObjectId(userId) })
            .exec();
        if (!storefront) {
            throw new common_1.NotFoundException('فروشگاه یافت نشد');
        }
        if (brandingUpdate.showPoweredBy === false) {
            const hasWhiteLabel = await this.subscriptionService.checkFeatureAccess(userId, 'whiteLabel');
            if (!hasWhiteLabel) {
                throw new common_1.ForbiddenException('مخفی کردن برچسب «قدرت‌گرفته از پاساژ» فقط برای کاربران Enterprise در دسترس است');
            }
        }
        storefront.branding = {
            ...storefront.branding,
            ...brandingUpdate,
        };
        return storefront.save();
    }
    async updateSEO(userId, seoUpdate) {
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const storefront = await this.storefrontModel
            .findOne({ userId: new mongoose_2.Types.ObjectId(userId) })
            .exec();
        if (!storefront) {
            throw new common_1.NotFoundException('فروشگاه یافت نشد');
        }
        storefront.seo = {
            ...storefront.seo,
            ...seoUpdate,
        };
        return storefront.save();
    }
    async updateSettings(userId, settingsUpdate) {
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const storefront = await this.storefrontModel
            .findOne({ userId: new mongoose_2.Types.ObjectId(userId) })
            .exec();
        if (!storefront) {
            throw new common_1.NotFoundException('فروشگاه یافت نشد');
        }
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
    async updateSocialLinks(userId, socialLinksUpdate) {
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const storefront = await this.storefrontModel
            .findOne({ userId: new mongoose_2.Types.ObjectId(userId) })
            .exec();
        if (!storefront) {
            throw new common_1.NotFoundException('فروشگاه یافت نشد');
        }
        storefront.socialLinks = {
            ...storefront.socialLinks,
            ...socialLinksUpdate,
        };
        return storefront.save();
    }
    async incrementViews(slug) {
        await this.storefrontModel
            .updateOne({ slug: slug.toLowerCase() }, {
            $inc: {
                'analytics.totalViews': 1,
            },
        })
            .exec();
    }
    async setCustomDomain(userId, domain) {
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const hasAccess = await this.subscriptionService.checkFeatureAccess(userId, 'customDomain');
        if (!hasAccess) {
            throw new common_1.ForbiddenException('دامنه سفارشی فقط برای کاربران Growth و Enterprise در دسترس است');
        }
        const normalizedDomain = domain.toLowerCase().trim();
        const existingWithDomain = await this.storefrontModel
            .findOne({
            'customDomain.domain': normalizedDomain,
            userId: { $ne: new mongoose_2.Types.ObjectId(userId) },
        })
            .exec();
        if (existingWithDomain) {
            throw new common_1.ConflictException('این دامنه قبلاً توسط فروشگاه دیگری استفاده شده است');
        }
        const storefront = await this.storefrontModel
            .findOne({ userId: new mongoose_2.Types.ObjectId(userId) })
            .exec();
        if (!storefront) {
            throw new common_1.NotFoundException('فروشگاه یافت نشد');
        }
        const verificationToken = `pasaj-verify=${(0, crypto_1.randomBytes)(16).toString('hex')}`;
        storefront.customDomain = {
            domain: normalizedDomain,
            verified: false,
            sslEnabled: false,
            verificationToken,
        };
        const saved = await storefront.save();
        this.logger.log(`Custom domain '${normalizedDomain}' configured for user ${userId}. ` +
            `Verification token: ${verificationToken}`);
        return saved;
    }
    async getDnsInstructions(userId) {
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const storefront = await this.storefrontModel
            .findOne({ userId: new mongoose_2.Types.ObjectId(userId) })
            .exec();
        if (!storefront) {
            throw new common_1.NotFoundException('فروشگاه یافت نشد');
        }
        if (!storefront.customDomain) {
            throw new common_1.BadRequestException('ابتدا باید یک دامنه سفارشی تنظیم کنید');
        }
        const { domain, verified, sslEnabled, verificationToken } = storefront.customDomain;
        const domainParts = domain.split('.');
        const isApexDomain = domainParts.length === 2;
        const records = [];
        records.push({
            type: 'TXT',
            name: isApexDomain ? `_pasaj.${domain}` : `_pasaj.${domain}`,
            value: verificationToken || '',
            purpose: 'تأیید مالکیت دامنه',
        });
        if (isApexDomain) {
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
        }
        else {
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
    async resolveCustomDomain(domain) {
        const storefront = await this.storefrontModel
            .findOne({
            'customDomain.domain': domain.toLowerCase().trim(),
            'customDomain.verified': true,
        })
            .select('slug')
            .lean();
        if (!storefront)
            return null;
        return { slug: storefront.slug };
    }
    async removeCustomDomain(userId) {
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const storefront = await this.storefrontModel
            .findOne({ userId: new mongoose_2.Types.ObjectId(userId) })
            .exec();
        if (!storefront) {
            throw new common_1.NotFoundException('فروشگاه یافت نشد');
        }
        if (!storefront.customDomain) {
            throw new common_1.BadRequestException('این فروشگاه دامنه سفارشی ندارد');
        }
        const removedDomain = storefront.customDomain.domain;
        storefront.customDomain = undefined;
        const saved = await storefront.save();
        this.logger.log(`Custom domain '${removedDomain}' removed for user ${userId}`);
        return saved;
    }
};
exports.StorefrontsService = StorefrontsService;
exports.StorefrontsService = StorefrontsService = StorefrontsService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(storefront_schema_1.Storefront.name)),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        subscription_service_1.SubscriptionService])
], StorefrontsService);
//# sourceMappingURL=storefronts.service.js.map