"use strict";
var ShortLinkService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShortLinkService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const short_link_schema_1 = require("../schemas/short-link.schema");
let ShortLinkService = class ShortLinkService {
    static { ShortLinkService_1 = this; }
    shortLinkModel;
    logger = new common_1.Logger(ShortLinkService_1.name);
    static CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    static CODE_LENGTH = 5;
    static MAX_RETRIES = 10;
    static BASE_URL = 'https://pasaj.ir';
    constructor(shortLinkModel) {
        this.shortLinkModel = shortLinkModel;
    }
    generateCode() {
        let code = '';
        for (let i = 0; i < ShortLinkService_1.CODE_LENGTH; i++) {
            const randomIndex = Math.floor(Math.random() * ShortLinkService_1.CHARSET.length);
            code += ShortLinkService_1.CHARSET[randomIndex];
        }
        return code;
    }
    async createShortLink(dto) {
        if (!dto.targetUrl || dto.targetUrl.trim().length === 0) {
            throw new common_1.BadRequestException('آدرس URL مقصد نمی‌تواند خالی باشد');
        }
        if (!dto.userId || dto.userId.trim().length === 0) {
            throw new common_1.BadRequestException('شناسه کاربر الزامی است');
        }
        if (dto.alias) {
            return this.createWithAlias(dto);
        }
        let code = null;
        for (let attempt = 0; attempt < ShortLinkService_1.MAX_RETRIES; attempt++) {
            const candidate = this.generateCode();
            const existing = await this.shortLinkModel.findOne({ code: candidate }).lean();
            if (!existing) {
                code = candidate;
                break;
            }
            this.logger.debug(`Code collision on attempt ${attempt + 1}: ${candidate}`);
        }
        if (!code) {
            this.logger.error('Failed to generate unique short link code after max retries');
            throw new common_1.ConflictException('خطا در تولید لینک کوتاه یکتا. لطفاً دوباره تلاش کنید.');
        }
        const shortLink = await this.shortLinkModel.create({
            code,
            targetUrl: dto.targetUrl.trim(),
            userId: new mongoose_2.Types.ObjectId(dto.userId),
            alias: null,
        });
        this.logger.debug(`Short link created: ${code} -> ${dto.targetUrl}`);
        return {
            code: shortLink.code,
            shortUrl: `${ShortLinkService_1.BASE_URL}/${shortLink.code}`,
            targetUrl: shortLink.targetUrl,
            createdAt: shortLink.createdAt,
        };
    }
    async createWithAlias(dto) {
        const alias = dto.alias.trim().toLowerCase();
        if (alias.length < 3 || alias.length > 30) {
            throw new common_1.BadRequestException('نام مستعار باید بین ۳ تا ۳۰ کاراکتر باشد');
        }
        if (!/^[a-z0-9_-]+$/.test(alias)) {
            throw new common_1.BadRequestException('نام مستعار فقط می‌تواند شامل حروف انگلیسی، اعداد، خط تیره و زیرخط باشد');
        }
        const existing = await this.shortLinkModel.findOne({ alias }).lean();
        if (existing) {
            throw new common_1.ConflictException('این نام مستعار قبلاً استفاده شده است');
        }
        let code = null;
        for (let attempt = 0; attempt < ShortLinkService_1.MAX_RETRIES; attempt++) {
            const candidate = this.generateCode();
            const existingCode = await this.shortLinkModel.findOne({ code: candidate }).lean();
            if (!existingCode) {
                code = candidate;
                break;
            }
        }
        if (!code) {
            throw new common_1.ConflictException('خطا در تولید لینک کوتاه یکتا. لطفاً دوباره تلاش کنید.');
        }
        const shortLink = await this.shortLinkModel.create({
            code,
            targetUrl: dto.targetUrl.trim(),
            userId: new mongoose_2.Types.ObjectId(dto.userId),
            alias,
        });
        return {
            code: shortLink.code,
            shortUrl: `${ShortLinkService_1.BASE_URL}/${alias}`,
            targetUrl: shortLink.targetUrl,
            createdAt: shortLink.createdAt,
        };
    }
    async resolve(codeOrAlias) {
        if (!codeOrAlias || codeOrAlias.trim().length === 0) {
            throw new common_1.BadRequestException('کد لینک کوتاه نمی‌تواند خالی باشد');
        }
        const trimmed = codeOrAlias.trim();
        const shortLink = await this.shortLinkModel.findOneAndUpdate({
            $or: [{ code: trimmed }, { alias: trimmed.toLowerCase() }],
            isActive: true,
        }, { $inc: { clickCount: 1 } }, { new: true }).lean();
        if (!shortLink) {
            throw new common_1.NotFoundException('لینک کوتاه یافت نشد');
        }
        return shortLink.targetUrl;
    }
    async getUserShortLinks(userId) {
        const links = await this.shortLinkModel
            .find({ userId: new mongoose_2.Types.ObjectId(userId), isActive: true })
            .sort({ createdAt: -1 })
            .lean();
        return links.map((link) => ({
            code: link.code,
            shortUrl: link.alias
                ? `${ShortLinkService_1.BASE_URL}/${link.alias}`
                : `${ShortLinkService_1.BASE_URL}/${link.code}`,
            targetUrl: link.targetUrl,
            createdAt: link.createdAt,
        }));
    }
    async deactivate(code, userId) {
        const result = await this.shortLinkModel.updateOne({ code, userId: new mongoose_2.Types.ObjectId(userId) }, { isActive: false });
        if (result.matchedCount === 0) {
            throw new common_1.NotFoundException('لینک کوتاه یافت نشد');
        }
    }
    async codeExists(code) {
        const existing = await this.shortLinkModel.findOne({ code }).lean();
        return !!existing;
    }
};
exports.ShortLinkService = ShortLinkService;
exports.ShortLinkService = ShortLinkService = ShortLinkService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(short_link_schema_1.ShortLink.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model])
], ShortLinkService);
//# sourceMappingURL=short-link.service.js.map