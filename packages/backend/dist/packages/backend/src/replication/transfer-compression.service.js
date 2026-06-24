"use strict";
var TransferCompressionService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TransferCompressionService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const zlib = tslib_1.__importStar(require("zlib"));
const util_1 = require("util");
const gzip = (0, util_1.promisify)(zlib.gzip);
const gunzip = (0, util_1.promisify)(zlib.gunzip);
const brotliCompress = (0, util_1.promisify)(zlib.brotliCompress);
const brotliDecompress = (0, util_1.promisify)(zlib.brotliDecompress);
let TransferCompressionService = class TransferCompressionService {
    static { TransferCompressionService_1 = this; }
    logger = new common_1.Logger(TransferCompressionService_1.name);
    static MIN_SIZE_BYTES = 1_024;
    static ALREADY_COMPRESSED_TYPES = new Set([
        'video/mp4',
        'video/quicktime',
        'video/x-msvideo',
        'video/webm',
        'video/hevc',
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'image/heic',
        'application/zip',
        'application/gzip',
        'application/x-bzip2',
    ]);
    async compress(data, contentType, algorithm = 'auto') {
        const originalSize = data.length;
        if (originalSize < TransferCompressionService_1.MIN_SIZE_BYTES) {
            return {
                data,
                algorithm: 'none',
                originalSize,
                compressedSize: originalSize,
                compressionRatio: 1.0,
            };
        }
        const baseType = contentType.split(';')[0].trim().toLowerCase();
        if (TransferCompressionService_1.ALREADY_COMPRESSED_TYPES.has(baseType)) {
            this.logger.debug(`Skipping compression for ${contentType} (already compressed format)`);
            return {
                data,
                algorithm: 'none',
                originalSize,
                compressedSize: originalSize,
                compressionRatio: 1.0,
            };
        }
        const selectedAlgorithm = algorithm === 'auto'
            ? this.selectAlgorithm(contentType)
            : algorithm;
        try {
            let compressed;
            if (selectedAlgorithm === 'brotli') {
                compressed = await brotliCompress(data, {
                    params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 },
                });
            }
            else {
                compressed = await gzip(data, { level: 6 });
            }
            const compressionRatio = originalSize / compressed.length;
            if (compressed.length >= originalSize) {
                this.logger.debug(`Compression ineffective for ${contentType} — sending uncompressed`);
                return { data, algorithm: 'none', originalSize, compressedSize: originalSize, compressionRatio: 1.0 };
            }
            this.logger.debug(`Compressed ${originalSize} → ${compressed.length} bytes ` +
                `(${Math.round((1 - compressed.length / originalSize) * 100)}% reduction, ${selectedAlgorithm})`);
            return {
                data: compressed,
                algorithm: selectedAlgorithm,
                originalSize,
                compressedSize: compressed.length,
                compressionRatio,
            };
        }
        catch (error) {
            this.logger.error(`Compression failed for ${contentType}: ${error instanceof Error ? error.message : String(error)} — sending uncompressed`);
            return {
                data,
                algorithm: 'none',
                originalSize,
                compressedSize: originalSize,
                compressionRatio: 1.0,
            };
        }
    }
    async decompress(data, algorithm) {
        if (algorithm === 'none') {
            return data;
        }
        try {
            if (algorithm === 'brotli') {
                return await brotliDecompress(data);
            }
            return await gunzip(data);
        }
        catch (error) {
            this.logger.error(`Decompression failed (${algorithm}): ${error instanceof Error ? error.message : String(error)}`);
            throw new Error(`Failed to decompress data with ${algorithm}: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    async compressPayload(payload) {
        const json = JSON.stringify(payload);
        const jsonBuffer = Buffer.from(json, 'utf8');
        const result = await this.compress(jsonBuffer, 'application/json');
        return {
            buffer: result.data,
            contentEncoding: result.algorithm === 'none' ? 'identity' : result.algorithm,
            originalSize: result.originalSize,
            compressedSize: result.compressedSize,
        };
    }
    async decompressPayload(data, algorithm) {
        const decompressed = await this.decompress(data, algorithm);
        return JSON.parse(decompressed.toString('utf8'));
    }
    calculateBandwidthSavings(results) {
        const totalOriginalBytes = results.reduce((sum, r) => sum + r.originalSize, 0);
        const totalCompressedBytes = results.reduce((sum, r) => sum + r.compressedSize, 0);
        const savedBytes = totalOriginalBytes - totalCompressedBytes;
        const savedPercent = totalOriginalBytes > 0
            ? Math.round((savedBytes / totalOriginalBytes) * 100 * 10) / 10
            : 0;
        return { totalOriginalBytes, totalCompressedBytes, savedBytes, savedPercent };
    }
    selectAlgorithm(contentType) {
        const type = contentType.split(';')[0].trim().toLowerCase();
        if (type.includes('json') ||
            type.includes('text') ||
            type.includes('xml') ||
            type.includes('html') ||
            type.includes('javascript') ||
            type.includes('css')) {
            return 'brotli';
        }
        return 'gzip';
    }
};
exports.TransferCompressionService = TransferCompressionService;
exports.TransferCompressionService = TransferCompressionService = TransferCompressionService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)()
], TransferCompressionService);
//# sourceMappingURL=transfer-compression.service.js.map