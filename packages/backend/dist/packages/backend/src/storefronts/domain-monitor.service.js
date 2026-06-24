"use strict";
var DomainMonitorService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.DomainMonitorService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const safe_require_1 = require("../utils/safe-require");
const storefront_schema_1 = require("../schemas/storefront.schema");
const dns_verification_service_1 = require("./dns-verification.service");
const ssl_provisioning_service_1 = require("./ssl-provisioning.service");
const email_service_1 = require("../email/email.service");
const user_schema_1 = require("../schemas/user.schema");
let DomainMonitorService = DomainMonitorService_1 = class DomainMonitorService {
    storefrontModel;
    userModel;
    dnsVerificationService;
    sslProvisioningService;
    emailService;
    logger = new common_1.Logger(DomainMonitorService_1.name);
    constructor(storefrontModel, userModel, dnsVerificationService, sslProvisioningService, emailService) {
        this.storefrontModel = storefrontModel;
        this.userModel = userModel;
        this.dnsVerificationService = dnsVerificationService;
        this.sslProvisioningService = sslProvisioningService;
        this.emailService = emailService;
    }
    async scheduledDnsCheck() {
        this.logger.log('Starting scheduled domain DNS validation check');
        await this.checkAllDomains();
        this.logger.log('Scheduled domain DNS validation check complete');
    }
    async scheduledSslRenewalCheck() {
        this.logger.log('Starting scheduled SSL certificate renewal check');
        await this.checkAllSslCertificates();
        this.logger.log('Scheduled SSL certificate renewal check complete');
    }
    async checkAllDomains() {
        const storefronts = await this.storefrontModel.find({
            'customDomain.domain': { $exists: true, $ne: null },
            'customDomain.verified': true,
        });
        let valid = 0;
        let invalid = 0;
        const errors = [];
        for (const storefront of storefronts) {
            try {
                await this.checkDomainHealth(storefront);
                valid++;
            }
            catch (error) {
                invalid++;
                errors.push(`${storefront.customDomain?.domain}: ${error?.message}`);
            }
        }
        return { checked: storefronts.length, valid, invalid, errors };
    }
    async checkAllSslCertificates() {
        const storefronts = await this.storefrontModel.find({
            'customDomain.sslEnabled': true,
        });
        let renewed = 0;
        const errors = [];
        for (const storefront of storefronts) {
            const domain = storefront.customDomain.domain;
            try {
                const result = await this.sslProvisioningService.checkAndRenewCertificate(domain);
                if (result.renewed) {
                    renewed++;
                    this.logger.log(`SSL certificate renewed for domain: ${domain}`);
                }
            }
            catch (error) {
                errors.push(`${domain}: ${error?.message}`);
                this.logger.error(`SSL renewal check failed for ${domain}`, error?.stack);
            }
        }
        return { checked: storefronts.length, renewed, errors };
    }
    async checkDomainHealth(storefront) {
        const domain = storefront.customDomain.domain;
        const isApex = this.dnsVerificationService.isApexDomain(domain);
        let isValid;
        if (isApex) {
            const [apexOk, wwwOk] = await Promise.all([
                this.dnsVerificationService.verifyARecord(domain),
                this.dnsVerificationService.verifyCnameRecord(`www.${domain}`),
            ]);
            isValid = apexOk && wwwOk;
        }
        else {
            isValid = await this.dnsVerificationService.verifyCnameRecord(domain);
        }
        if (!isValid) {
            this.logger.warn(`DNS configuration invalid for domain: ${domain}`);
            storefront.customDomain.verified = false;
            storefront.customDomain.sslEnabled = false;
            await storefront.save();
            await this.sendInvalidDnsNotification(storefront, domain);
        }
    }
    async sendInvalidDnsNotification(storefront, domain) {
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
                html: this.emailService.buildHtmlEmail(`
          <p>کاربر گرامی،</p>
          <p>تنظیمات DNS دامنه <strong>${domain}</strong> شما دیگر معتبر نیست.</p>
          <p>لطفاً به پنل مدیریت فروشگاه مراجعه کنید و دستورالعمل‌های DNS را مجدداً بررسی نمایید.</p>
          <p>تا زمان رفع مشکل، دامنه سفارشی شما از حالت فعال خارج شده است.</p>
          <hr />
          <p>برای دریافت راهنمایی، به بخش <strong>تنظیمات دامنه</strong> در داشبورد مراجعه کنید.</p>
          `, `تنظیمات DNS دامنه ${domain} نامعتبر شده است`),
                text: `تنظیمات DNS دامنه ${domain} شما نامعتبر شده است. لطفاً به داشبورد مراجعه کنید.`,
            });
            this.logger.log(`DNS invalidity notification sent for domain: ${domain}`);
        }
        catch (error) {
            this.logger.error(`Failed to send DNS notification for domain ${domain}`, error?.stack);
        }
    }
};
exports.DomainMonitorService = DomainMonitorService;
tslib_1.__decorate([
    (0, safe_require_1.Cron)(safe_require_1.CronExpression.EVERY_6_HOURS),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], DomainMonitorService.prototype, "scheduledDnsCheck", null);
tslib_1.__decorate([
    (0, safe_require_1.Cron)('0 3 * * *'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], DomainMonitorService.prototype, "scheduledSslRenewalCheck", null);
exports.DomainMonitorService = DomainMonitorService = DomainMonitorService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(storefront_schema_1.Storefront.name)),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        dns_verification_service_1.DnsVerificationService,
        ssl_provisioning_service_1.SslProvisioningService,
        email_service_1.EmailService])
], DomainMonitorService);
//# sourceMappingURL=domain-monitor.service.js.map