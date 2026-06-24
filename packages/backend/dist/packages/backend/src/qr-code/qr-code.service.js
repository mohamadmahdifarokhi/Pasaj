"use strict";
var QrCodeService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.QrCodeService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
let _qrCode = null;
let _sharp = null;
function getQRCode() {
    if (!_qrCode) {
        try {
            _qrCode = require('qrcode');
        }
        catch {
            _qrCode = null;
        }
    }
    return _qrCode;
}
function getSharp() {
    if (!_sharp) {
        try {
            _sharp = require('sharp');
        }
        catch {
            _sharp = null;
        }
    }
    return _sharp;
}
let QrCodeService = class QrCodeService {
    static { QrCodeService_1 = this; }
    logger = new common_1.Logger(QrCodeService_1.name);
    static MIN_SIZE = 300;
    static DEFAULT_SIZE = 300;
    static MAX_GENERATION_TIME_MS = 3000;
    async generateQRCode(url, opts = {}) {
        if (!url || url.trim().length === 0) {
            throw new common_1.BadRequestException('آدرس URL نمی‌تواند خالی باشد');
        }
        const size = Math.max(opts.size ?? QrCodeService_1.DEFAULT_SIZE, QrCodeService_1.MIN_SIZE);
        const startTime = Date.now();
        try {
            const buffer = await getQRCode().toBuffer(url.trim(), {
                type: 'png',
                width: size,
                errorCorrectionLevel: opts.errorCorrectionLevel ?? 'M',
                margin: opts.margin ?? 2,
                color: {
                    dark: opts.color?.dark ?? '#000000',
                    light: opts.color?.light ?? '#FFFFFF',
                },
            });
            const generationTimeMs = Date.now() - startTime;
            if (generationTimeMs > QrCodeService_1.MAX_GENERATION_TIME_MS) {
                this.logger.warn(`QR code generation took ${generationTimeMs}ms, exceeding the 3-second limit for URL: ${url}`);
            }
            this.logger.debug(`QR code generated in ${generationTimeMs}ms for URL: ${url}`);
            return { buffer, width: size, height: size, url: url.trim(), generationTimeMs };
        }
        catch (error) {
            this.logger.error(`Failed to generate QR code for URL: ${url}`, error?.stack);
            throw new common_1.BadRequestException('خطا در تولید کد QR: ' + (error?.message ?? 'خطای ناشناخته'));
        }
    }
    async generateQRCodeSvg(url, opts = {}) {
        if (!url || url.trim().length === 0) {
            throw new common_1.BadRequestException('آدرس URL نمی‌تواند خالی باشد');
        }
        const startTime = Date.now();
        try {
            const svg = await getQRCode().toString(url.trim(), {
                type: 'svg',
                errorCorrectionLevel: opts.errorCorrectionLevel ?? 'H',
                margin: opts.margin ?? 4,
                color: {
                    dark: opts.color?.dark ?? '#000000',
                    light: opts.color?.light ?? '#FFFFFF',
                },
            });
            const generationTimeMs = Date.now() - startTime;
            this.logger.debug(`QR code SVG generated in ${generationTimeMs}ms for URL: ${url}`);
            return { svg, url: url.trim(), generationTimeMs };
        }
        catch (error) {
            this.logger.error(`Failed to generate SVG QR code for URL: ${url}`, error?.stack);
            throw new common_1.BadRequestException('خطا در تولید کد QR وکتور: ' + (error?.message ?? 'خطای ناشناخته'));
        }
    }
    async generateBrandedQRCode(url, logoBuffer, opts = {}) {
        if (!url || url.trim().length === 0) {
            throw new common_1.BadRequestException('آدرس URL نمی‌تواند خالی باشد');
        }
        if (!logoBuffer || logoBuffer.length === 0) {
            throw new common_1.BadRequestException('لوگو نمی‌تواند خالی باشد');
        }
        const size = Math.max(opts.size ?? QrCodeService_1.DEFAULT_SIZE, QrCodeService_1.MIN_SIZE);
        const startTime = Date.now();
        try {
            const qrBuffer = await getQRCode().toBuffer(url.trim(), {
                type: 'png',
                width: size,
                errorCorrectionLevel: 'H',
                margin: opts.margin ?? 2,
                color: {
                    dark: opts.color?.dark ?? '#000000',
                    light: opts.color?.light ?? '#FFFFFF',
                },
            });
            const logoSize = Math.floor(size * 0.2);
            const logoResized = await getSharp()(logoBuffer)
                .resize(logoSize, logoSize, {
                fit: 'contain',
                background: { r: 255, g: 255, b: 255, alpha: 1 },
            })
                .png()
                .toBuffer();
            const centerOffset = Math.floor((size - logoSize) / 2);
            const branded = await getSharp()(qrBuffer)
                .composite([{ input: logoResized, top: centerOffset, left: centerOffset }])
                .png()
                .toBuffer();
            const generationTimeMs = Date.now() - startTime;
            this.logger.debug(`Branded QR code generated in ${generationTimeMs}ms for URL: ${url}`);
            return { buffer: branded, width: size, height: size, url: url.trim(), generationTimeMs };
        }
        catch (error) {
            this.logger.error(`Failed to generate branded QR code for URL: ${url}`, error?.stack);
            throw new common_1.BadRequestException('خطا در تولید کد QR با برند: ' + (error?.message ?? 'خطای ناشناخته'));
        }
    }
    async generateStorefrontQRCode(username, baseUrl = 'https://pasaj.ir', opts = {}) {
        if (!username || username.trim().length === 0) {
            throw new common_1.BadRequestException('نام کاربری نمی‌تواند خالی باشد');
        }
        const storefrontUrl = `${baseUrl.replace(/\/$/, '')}/${username.trim().toLowerCase()}`;
        return this.generateQRCode(storefrontUrl, opts);
    }
    async generateProductQRCode(username, productId, baseUrl = 'https://pasaj.ir', opts = {}) {
        if (!username || username.trim().length === 0) {
            throw new common_1.BadRequestException('نام کاربری نمی‌تواند خالی باشد');
        }
        if (!productId || productId.trim().length === 0) {
            throw new common_1.BadRequestException('شناسه محصول نمی‌تواند خالی باشد');
        }
        const productUrl = `${baseUrl.replace(/\/$/, '')}/${username.trim().toLowerCase()}/products/${productId.trim()}`;
        return this.generateQRCode(productUrl, opts);
    }
};
exports.QrCodeService = QrCodeService;
exports.QrCodeService = QrCodeService = QrCodeService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)()
], QrCodeService);
//# sourceMappingURL=qr-code.service.js.map