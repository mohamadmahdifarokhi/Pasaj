"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StorefrontsController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const storefronts_service_1 = require("./storefronts.service");
const branding_asset_service_1 = require("./branding-asset.service");
const dns_verification_service_1 = require("./dns-verification.service");
const ssl_provisioning_service_1 = require("./ssl-provisioning.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const update_theme_dto_1 = require("./dto/update-theme.dto");
const update_branding_dto_1 = require("./dto/update-branding.dto");
const update_seo_dto_1 = require("./dto/update-seo.dto");
const update_settings_dto_1 = require("./dto/update-settings.dto");
const update_social_links_dto_1 = require("./dto/update-social-links.dto");
const set_custom_domain_dto_1 = require("./dto/set-custom-domain.dto");
let StorefrontsController = class StorefrontsController {
    storefrontsService;
    brandingAssetService;
    dnsVerificationService;
    sslProvisioningService;
    constructor(storefrontsService, brandingAssetService, dnsVerificationService, sslProvisioningService) {
        this.storefrontsService = storefrontsService;
        this.brandingAssetService = brandingAssetService;
        this.dnsVerificationService = dnsVerificationService;
        this.sslProvisioningService = sslProvisioningService;
    }
    async getMyStorefront(req) {
        return this.storefrontsService.getStorefrontByUserId(req.user.userId);
    }
    async getStorefrontBySlug(slug) {
        await this.storefrontsService.incrementViews(slug);
        return this.storefrontsService.getStorefrontBySlug(slug);
    }
    async updateTheme(req, updateThemeDto) {
        return this.storefrontsService.updateTheme(req.user.userId, updateThemeDto);
    }
    async updateBranding(req, updateBrandingDto) {
        return this.storefrontsService.updateBranding(req.user.userId, updateBrandingDto);
    }
    async uploadBrandingImage(req, file, type) {
        if (!file) {
            throw new common_1.BadRequestException('فایلی ارسال نشده است');
        }
        const validTypes = ['logo', 'cover', 'favicon'];
        if (!validTypes.includes(type)) {
            throw new common_1.BadRequestException('نوع تصویر نامعتبر است (logo، cover یا favicon)');
        }
        const userId = req.user.userId;
        const assetType = type;
        await this.storefrontsService.ensureStorefront(userId);
        const result = await this.brandingAssetService.uploadBrandingImage(file.buffer, file.mimetype, userId, assetType);
        const fieldMap = {
            logo: 'logo',
            cover: 'coverImage',
            favicon: 'favicon',
        };
        const field = fieldMap[assetType];
        await this.storefrontsService.updateBranding(userId, { [field]: result.url });
        return {
            message: 'تصویر با موفقیت آپلود شد',
            type: assetType,
            field,
            url: result.url,
            width: result.width,
            height: result.height,
            size: result.size,
        };
    }
    async updateSEO(req, updateSEODto) {
        return this.storefrontsService.updateSEO(req.user.userId, updateSEODto);
    }
    async updateSettings(req, updateSettingsDto) {
        return this.storefrontsService.updateSettings(req.user.userId, updateSettingsDto);
    }
    async updateSocialLinks(req, updateSocialLinksDto) {
        return this.storefrontsService.updateSocialLinks(req.user.userId, updateSocialLinksDto);
    }
    async setCustomDomain(req, setCustomDomainDto) {
        return this.storefrontsService.setCustomDomain(req.user.userId, setCustomDomainDto.domain);
    }
    async getDnsInstructions(req) {
        return this.storefrontsService.getDnsInstructions(req.user.userId);
    }
    async verifyCustomDomain(req) {
        return this.dnsVerificationService.verifyDomain(req.user.userId);
    }
    async removeCustomDomain(req) {
        return this.storefrontsService.removeCustomDomain(req.user.userId);
    }
    async provisionSsl(req) {
        return this.sslProvisioningService.provisionCertificate(req.user.userId);
    }
    async resolveCustomDomain(domain) {
        if (!domain)
            throw new common_1.NotFoundException('Domain not found');
        const result = await this.storefrontsService.resolveCustomDomain(domain);
        if (!result)
            throw new common_1.NotFoundException('Domain not found');
        return result;
    }
};
exports.StorefrontsController = StorefrontsController;
tslib_1.__decorate([
    (0, common_1.Get)('me'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], StorefrontsController.prototype, "getMyStorefront", null);
tslib_1.__decorate([
    (0, common_1.Get)(':slug'),
    tslib_1.__param(0, (0, common_1.Param)('slug')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], StorefrontsController.prototype, "getStorefrontBySlug", null);
tslib_1.__decorate([
    (0, common_1.Patch)('me/theme'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, update_theme_dto_1.UpdateThemeDto]),
    tslib_1.__metadata("design:returntype", Promise)
], StorefrontsController.prototype, "updateTheme", null);
tslib_1.__decorate([
    (0, common_1.Patch)('me/branding'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, update_branding_dto_1.UpdateBrandingDto]),
    tslib_1.__metadata("design:returntype", Promise)
], StorefrontsController.prototype, "updateBranding", null);
tslib_1.__decorate([
    (0, common_1.Post)('me/branding/upload'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file')),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.UploadedFile)()),
    tslib_1.__param(2, (0, common_1.Query)('type')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], StorefrontsController.prototype, "uploadBrandingImage", null);
tslib_1.__decorate([
    (0, common_1.Patch)('me/seo'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, update_seo_dto_1.UpdateSEODto]),
    tslib_1.__metadata("design:returntype", Promise)
], StorefrontsController.prototype, "updateSEO", null);
tslib_1.__decorate([
    (0, common_1.Patch)('me/settings'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, update_settings_dto_1.UpdateSettingsDto]),
    tslib_1.__metadata("design:returntype", Promise)
], StorefrontsController.prototype, "updateSettings", null);
tslib_1.__decorate([
    (0, common_1.Patch)('me/social-links'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, update_social_links_dto_1.UpdateSocialLinksDto]),
    tslib_1.__metadata("design:returntype", Promise)
], StorefrontsController.prototype, "updateSocialLinks", null);
tslib_1.__decorate([
    (0, common_1.Post)('custom-domain'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, set_custom_domain_dto_1.SetCustomDomainDto]),
    tslib_1.__metadata("design:returntype", Promise)
], StorefrontsController.prototype, "setCustomDomain", null);
tslib_1.__decorate([
    (0, common_1.Get)('custom-domain/dns-instructions'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], StorefrontsController.prototype, "getDnsInstructions", null);
tslib_1.__decorate([
    (0, common_1.Post)('custom-domain/verify'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], StorefrontsController.prototype, "verifyCustomDomain", null);
tslib_1.__decorate([
    (0, common_1.Delete)('custom-domain'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], StorefrontsController.prototype, "removeCustomDomain", null);
tslib_1.__decorate([
    (0, common_1.Post)('custom-domain/ssl'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Request)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], StorefrontsController.prototype, "provisionSsl", null);
tslib_1.__decorate([
    (0, common_1.Get)('custom-domain/resolve'),
    tslib_1.__param(0, (0, common_1.Query)('domain')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String]),
    tslib_1.__metadata("design:returntype", Promise)
], StorefrontsController.prototype, "resolveCustomDomain", null);
exports.StorefrontsController = StorefrontsController = tslib_1.__decorate([
    (0, common_1.Controller)('storefronts'),
    tslib_1.__metadata("design:paramtypes", [storefronts_service_1.StorefrontsService,
        branding_asset_service_1.BrandingAssetService,
        dns_verification_service_1.DnsVerificationService,
        ssl_provisioning_service_1.SslProvisioningService])
], StorefrontsController);
//# sourceMappingURL=storefronts.controller.js.map