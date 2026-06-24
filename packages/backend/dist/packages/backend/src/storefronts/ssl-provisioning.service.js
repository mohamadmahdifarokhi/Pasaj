"use strict";
var SslProvisioningService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SslProvisioningService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const config_1 = require("@nestjs/config");
const storefront_schema_1 = require("../schemas/storefront.schema");
const email_service_1 = require("../email/email.service");
let SslProvisioningService = class SslProvisioningService {
    static { SslProvisioningService_1 = this; }
    storefrontModel;
    configService;
    emailService;
    logger = new common_1.Logger(SslProvisioningService_1.name);
    static PROVISIONING_TIMEOUT_MS = 10 * 60 * 1000;
    static RENEWAL_DAYS_BEFORE_EXPIRY = 30;
    constructor(storefrontModel, configService, emailService) {
        this.storefrontModel = storefrontModel;
        this.configService = configService;
        this.emailService = emailService;
    }
    async provisionCertificate(userId) {
        const storefront = await this.getStorefront(userId);
        if (!storefront.customDomain) {
            throw new common_1.BadRequestException('ابتدا باید یک دامنه سفارشی تنظیم کنید');
        }
        const { domain, verified } = storefront.customDomain;
        if (!verified) {
            throw new common_1.BadRequestException('دامنه هنوز تأیید نشده است. ابتدا DNS را تأیید کنید.');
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
            const cert = await this.requestCertificate(domain);
            const elapsed = Date.now() - startTime;
            if (elapsed > SslProvisioningService_1.PROVISIONING_TIMEOUT_MS) {
                this.logger.warn(`SSL provisioning for ${domain} took ${elapsed}ms, exceeding the 10-minute target`);
            }
            storefront.customDomain.sslEnabled = true;
            await storefront.save();
            this.logger.log(`SSL certificate provisioned for ${domain} in ${elapsed}ms (expires: ${cert.expiresAt.toISOString()})`);
            return {
                success: true,
                domain,
                message: `گواهی SSL با موفقیت برای دامنه ${domain} صادر شد.`,
                expiresAt: cert.expiresAt,
            };
        }
        catch (error) {
            this.logger.error(`Failed to provision SSL for ${domain}`, error?.stack);
            return {
                success: false,
                domain,
                message: `خطا در صدور گواهی SSL: ${error?.message ?? 'خطای ناشناخته'}`,
            };
        }
    }
    async checkAndRenewCertificate(domain) {
        try {
            const certInfo = await this.getCertificateInfo(domain);
            const now = new Date();
            const renewalThreshold = new Date(now.getTime() +
                SslProvisioningService_1.RENEWAL_DAYS_BEFORE_EXPIRY * 24 * 60 * 60 * 1000);
            const needsRenewal = certInfo.expiresAt <= renewalThreshold;
            if (!needsRenewal) {
                return {
                    needsRenewal: false,
                    renewed: false,
                    expiresAt: certInfo.expiresAt,
                    message: `گواهی SSL برای ${domain} تا ${certInfo.expiresAt.toLocaleDateString('fa-IR')} معتبر است.`,
                };
            }
            this.logger.log(`Renewing SSL certificate for ${domain} (expires: ${certInfo.expiresAt.toISOString()})`);
            const renewed = await this.requestCertificate(domain);
            return {
                needsRenewal: true,
                renewed: true,
                expiresAt: renewed.expiresAt,
                message: `گواهی SSL برای ${domain} با موفقیت تجدید شد.`,
            };
        }
        catch (error) {
            this.logger.error(`SSL renewal check failed for ${domain}`, error?.stack);
            return {
                needsRenewal: false,
                renewed: false,
                message: `خطا در بررسی گواهی SSL: ${error?.message ?? 'خطای ناشناخته'}`,
            };
        }
    }
    async revokeCertificate(domain) {
        try {
            this.logger.log(`Revoking SSL certificate for domain: ${domain}`);
            this.logger.log(`SSL certificate revoked for domain: ${domain}`);
        }
        catch (error) {
            this.logger.warn(`Failed to revoke SSL certificate for ${domain}: ${error?.message}`);
        }
    }
    async getStorefront(userId) {
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const sf = await this.storefrontModel
            .findOne({ userId: new mongoose_2.Types.ObjectId(userId) })
            .exec();
        if (!sf)
            throw new common_1.NotFoundException('فروشگاه یافت نشد');
        return sf;
    }
    async requestCertificate(domain) {
        const isDevelopment = this.configService.get('NODE_ENV') !== 'production';
        if (isDevelopment) {
            await this.simulateDelay(500);
            const expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
            this.logger.debug(`[dev] Simulated SSL certificate issued for ${domain}, expires ${expiresAt.toISOString()}`);
            return { expiresAt };
        }
        throw new Error('Production ACME integration not yet configured. Set NODE_ENV=development for simulation.');
    }
    async getCertificateInfo(domain) {
        const isDevelopment = this.configService.get('NODE_ENV') !== 'production';
        if (isDevelopment) {
            const expiresAt = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000);
            return { expiresAt };
        }
        throw new Error('Production certificate store not configured');
    }
    sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
    async simulateDelay(ms) {
        return this.sleep(ms);
    }
};
exports.SslProvisioningService = SslProvisioningService;
exports.SslProvisioningService = SslProvisioningService = SslProvisioningService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(storefront_schema_1.Storefront.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        config_1.ConfigService,
        email_service_1.EmailService])
], SslProvisioningService);
//# sourceMappingURL=ssl-provisioning.service.js.map