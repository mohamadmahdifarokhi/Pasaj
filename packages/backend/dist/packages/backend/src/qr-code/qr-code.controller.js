"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QrCodeController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const qr_code_service_1 = require("./qr-code.service");
let QrCodeController = class QrCodeController {
    qrCodeService;
    constructor(qrCodeService) {
        this.qrCodeService = qrCodeService;
    }
    async generateQRCode(url, size, res) {
        if (!url) {
            throw new common_1.BadRequestException('پارامتر url الزامی است');
        }
        const pixelSize = size ? parseInt(size, 10) : qr_code_service_1.QrCodeService.DEFAULT_SIZE;
        if (isNaN(pixelSize) || pixelSize <= 0) {
            throw new common_1.BadRequestException('مقدار size باید یک عدد صحیح مثبت باشد');
        }
        const result = await this.qrCodeService.generateQRCode(url, { size: pixelSize });
        res
            .status(common_1.HttpStatus.OK)
            .set({
            'Content-Type': 'image/png',
            'Content-Length': result.buffer.length.toString(),
            'X-QR-Width': result.width.toString(),
            'X-QR-Height': result.height.toString(),
            'X-Generation-Time-Ms': result.generationTimeMs.toString(),
            'Cache-Control': 'public, max-age=3600',
        })
            .end(result.buffer);
    }
    async generateSvgQRCode(url, res) {
        if (!url) {
            throw new common_1.BadRequestException('پارامتر url الزامی است');
        }
        const result = await this.qrCodeService.generateQRCodeSvg(url);
        res
            .status(common_1.HttpStatus.OK)
            .set({
            'Content-Type': 'image/svg+xml; charset=utf-8',
            'X-Generation-Time-Ms': result.generationTimeMs.toString(),
            'Cache-Control': 'public, max-age=3600',
        })
            .send(result.svg);
    }
    async generateBrandedQRCode(body, res) {
        if (!body.url) {
            throw new common_1.BadRequestException('پارامتر url الزامی است');
        }
        if (!body.logoBase64) {
            throw new common_1.BadRequestException('پارامتر logoBase64 الزامی است');
        }
        let logoBuffer;
        try {
            logoBuffer = Buffer.from(body.logoBase64, 'base64');
        }
        catch {
            throw new common_1.BadRequestException('لوگو باید Base64 معتبر باشد');
        }
        const result = await this.qrCodeService.generateBrandedQRCode(body.url, logoBuffer, { size: body.size });
        res
            .status(common_1.HttpStatus.OK)
            .set({
            'Content-Type': 'image/png',
            'Content-Length': result.buffer.length.toString(),
            'X-QR-Width': result.width.toString(),
            'X-QR-Height': result.height.toString(),
            'X-Generation-Time-Ms': result.generationTimeMs.toString(),
            'Cache-Control': 'public, max-age=3600',
        })
            .end(result.buffer);
    }
    async generateStorefrontQRCode(username, size, res) {
        if (!username) {
            throw new common_1.BadRequestException('پارامتر username الزامی است');
        }
        const pixelSize = size ? parseInt(size, 10) : qr_code_service_1.QrCodeService.DEFAULT_SIZE;
        if (isNaN(pixelSize) || pixelSize <= 0) {
            throw new common_1.BadRequestException('مقدار size باید یک عدد صحیح مثبت باشد');
        }
        const result = await this.qrCodeService.generateStorefrontQRCode(username, undefined, {
            size: pixelSize,
        });
        res
            .status(common_1.HttpStatus.OK)
            .set({
            'Content-Type': 'image/png',
            'Content-Length': result.buffer.length.toString(),
            'X-QR-Width': result.width.toString(),
            'X-QR-Height': result.height.toString(),
            'X-Generation-Time-Ms': result.generationTimeMs.toString(),
            'Cache-Control': 'public, max-age=3600',
        })
            .end(result.buffer);
    }
    async generateProductQRCode(username, productId, size, res) {
        if (!username) {
            throw new common_1.BadRequestException('پارامتر username الزامی است');
        }
        if (!productId) {
            throw new common_1.BadRequestException('پارامتر productId الزامی است');
        }
        const pixelSize = size ? parseInt(size, 10) : qr_code_service_1.QrCodeService.DEFAULT_SIZE;
        if (isNaN(pixelSize) || pixelSize <= 0) {
            throw new common_1.BadRequestException('مقدار size باید یک عدد صحیح مثبت باشد');
        }
        const result = await this.qrCodeService.generateProductQRCode(username, productId, undefined, { size: pixelSize });
        res
            .status(common_1.HttpStatus.OK)
            .set({
            'Content-Type': 'image/png',
            'Content-Length': result.buffer.length.toString(),
            'X-QR-Width': result.width.toString(),
            'X-QR-Height': result.height.toString(),
            'X-Generation-Time-Ms': result.generationTimeMs.toString(),
            'Cache-Control': 'public, max-age=3600',
        })
            .end(result.buffer);
    }
};
exports.QrCodeController = QrCodeController;
tslib_1.__decorate([
    (0, common_1.Get)(),
    tslib_1.__param(0, (0, common_1.Query)('url')),
    tslib_1.__param(1, (0, common_1.Query)('size')),
    tslib_1.__param(2, (0, common_1.Res)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], QrCodeController.prototype, "generateQRCode", null);
tslib_1.__decorate([
    (0, common_1.Get)('svg'),
    tslib_1.__param(0, (0, common_1.Query)('url')),
    tslib_1.__param(1, (0, common_1.Res)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], QrCodeController.prototype, "generateSvgQRCode", null);
tslib_1.__decorate([
    (0, common_1.Post)('branded'),
    tslib_1.__param(0, (0, common_1.Body)()),
    tslib_1.__param(1, (0, common_1.Res)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], QrCodeController.prototype, "generateBrandedQRCode", null);
tslib_1.__decorate([
    (0, common_1.Get)('storefront'),
    tslib_1.__param(0, (0, common_1.Query)('username')),
    tslib_1.__param(1, (0, common_1.Query)('size')),
    tslib_1.__param(2, (0, common_1.Res)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], QrCodeController.prototype, "generateStorefrontQRCode", null);
tslib_1.__decorate([
    (0, common_1.Get)('product'),
    tslib_1.__param(0, (0, common_1.Query)('username')),
    tslib_1.__param(1, (0, common_1.Query)('productId')),
    tslib_1.__param(2, (0, common_1.Query)('size')),
    tslib_1.__param(3, (0, common_1.Res)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, String, String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], QrCodeController.prototype, "generateProductQRCode", null);
exports.QrCodeController = QrCodeController = tslib_1.__decorate([
    (0, common_1.Controller)('qr'),
    tslib_1.__metadata("design:paramtypes", [qr_code_service_1.QrCodeService])
], QrCodeController);
//# sourceMappingURL=qr-code.controller.js.map