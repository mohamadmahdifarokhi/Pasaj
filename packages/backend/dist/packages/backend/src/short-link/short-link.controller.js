"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShortLinkController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const short_link_service_1 = require("./short-link.service");
let ShortLinkController = class ShortLinkController {
    shortLinkService;
    constructor(shortLinkService) {
        this.shortLinkService = shortLinkService;
    }
    async createShortLink(dto) {
        return this.shortLinkService.createShortLink(dto);
    }
    async resolveShortLink(codeOrAlias, res) {
        const targetUrl = await this.shortLinkService.resolve(codeOrAlias);
        res.redirect(common_1.HttpStatus.MOVED_PERMANENTLY, targetUrl);
    }
    async getUserShortLinks(userId) {
        if (!userId) {
            throw new common_1.BadRequestException('شناسه کاربر الزامی است');
        }
        return this.shortLinkService.getUserShortLinks(userId);
    }
    async deactivateShortLink(code, userId) {
        if (!userId) {
            throw new common_1.BadRequestException('شناسه کاربر الزامی است');
        }
        await this.shortLinkService.deactivate(code, userId);
        return { message: 'لینک کوتاه غیرفعال شد' };
    }
};
exports.ShortLinkController = ShortLinkController;
tslib_1.__decorate([
    (0, common_1.Post)(),
    tslib_1.__param(0, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ShortLinkController.prototype, "createShortLink", null);
tslib_1.__decorate([
    (0, common_1.Get)('resolve/:codeOrAlias'),
    tslib_1.__param(0, (0, common_1.Param)('codeOrAlias')),
    tslib_1.__param(1, (0, common_1.Res)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ShortLinkController.prototype, "resolveShortLink", null);
tslib_1.__decorate([
    (0, common_1.Get)('user/:userId'),
    tslib_1.__param(0, (0, common_1.Param)('userId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], ShortLinkController.prototype, "getUserShortLinks", null);
tslib_1.__decorate([
    (0, common_1.Delete)(':code'),
    tslib_1.__param(0, (0, common_1.Param)('code')),
    tslib_1.__param(1, (0, common_1.Body)('userId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ShortLinkController.prototype, "deactivateShortLink", null);
exports.ShortLinkController = ShortLinkController = tslib_1.__decorate([
    (0, common_1.Controller)('short-links'),
    tslib_1.__metadata("design:paramtypes", [short_link_service_1.ShortLinkService])
], ShortLinkController);
//# sourceMappingURL=short-link.controller.js.map