"use strict";
var DnsVerificationService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.DnsVerificationService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const dns = tslib_1.__importStar(require("dns"));
const util_1 = require("util");
const storefront_schema_1 = require("../schemas/storefront.schema");
const resolveCname = (0, util_1.promisify)(dns.resolveCname);
const resolve4 = (0, util_1.promisify)(dns.resolve4);
const PLATFORM_CNAME_TARGET = 'storefront.pasaj.ir';
const PLATFORM_A_RECORD_IP = '185.143.234.10';
let DnsVerificationService = DnsVerificationService_1 = class DnsVerificationService {
    storefrontModel;
    logger = new common_1.Logger(DnsVerificationService_1.name);
    constructor(storefrontModel) {
        this.storefrontModel = storefrontModel;
    }
    async verifyDomain(userId) {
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
        const { domain } = storefront.customDomain;
        const isApexDomain = this.isApexDomain(domain);
        let apexVerified = false;
        let wwwVerified = false;
        if (isApexDomain) {
            apexVerified = await this.verifyARecord(domain);
            wwwVerified = await this.verifyCnameRecord(`www.${domain}`);
        }
        else {
            apexVerified = await this.verifyCnameRecord(domain);
            wwwVerified = true;
        }
        const verified = isApexDomain ? (apexVerified && wwwVerified) : apexVerified;
        if (verified) {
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
    async verifyCnameRecord(hostname) {
        try {
            const records = await resolveCname(hostname);
            return records.some((record) => record.toLowerCase() === PLATFORM_CNAME_TARGET.toLowerCase());
        }
        catch (error) {
            this.logger.debug(`CNAME lookup failed for ${hostname}: ${error?.code || error?.message}`);
            return false;
        }
    }
    async verifyARecord(hostname) {
        try {
            const records = await resolve4(hostname);
            return records.includes(PLATFORM_A_RECORD_IP);
        }
        catch (error) {
            this.logger.debug(`A record lookup failed for ${hostname}: ${error?.code || error?.message}`);
            return false;
        }
    }
    isApexDomain(domain) {
        const parts = domain.split('.');
        return parts.length === 2;
    }
    buildVerificationDetails(domain, isApexDomain, apexVerified, wwwVerified) {
        if (isApexDomain) {
            const parts = [];
            if (apexVerified && wwwVerified) {
                return `دامنه ${domain} با موفقیت تأیید شد. رکورد A و CNAME برای www به درستی تنظیم شده‌اند.`;
            }
            if (!apexVerified) {
                parts.push(`رکورد A برای ${domain} به آدرس ${PLATFORM_A_RECORD_IP} تنظیم نشده است.`);
            }
            if (!wwwVerified) {
                parts.push(`رکورد CNAME برای www.${domain} به ${PLATFORM_CNAME_TARGET} تنظیم نشده است.`);
            }
            return parts.join(' ');
        }
        else {
            if (apexVerified) {
                return `دامنه ${domain} با موفقیت تأیید شد. رکورد CNAME به درستی تنظیم شده است.`;
            }
            return `رکورد CNAME برای ${domain} به ${PLATFORM_CNAME_TARGET} تنظیم نشده است.`;
        }
    }
};
exports.DnsVerificationService = DnsVerificationService;
exports.DnsVerificationService = DnsVerificationService = DnsVerificationService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(storefront_schema_1.Storefront.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model])
], DnsVerificationService);
//# sourceMappingURL=dns-verification.service.js.map