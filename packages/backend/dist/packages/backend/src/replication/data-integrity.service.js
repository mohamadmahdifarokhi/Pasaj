"use strict";
var DataIntegrityService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.DataIntegrityService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const crypto = tslib_1.__importStar(require("crypto"));
const https = tslib_1.__importStar(require("https"));
const http = tslib_1.__importStar(require("http"));
let DataIntegrityService = DataIntegrityService_1 = class DataIntegrityService {
    logger = new common_1.Logger(DataIntegrityService_1.name);
    calculateChecksum(data) {
        return crypto.createHash('sha256').update(data).digest('hex');
    }
    calculateChecksumFromString(data) {
        return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
    }
    compareChecksums(a, b) {
        const bufA = Buffer.from(a.toLowerCase(), 'hex');
        const bufB = Buffer.from(b.toLowerCase(), 'hex');
        if (bufA.length !== bufB.length) {
            return false;
        }
        try {
            return crypto.timingSafeEqual(bufA, bufB);
        }
        catch {
            return false;
        }
    }
    async verifyRemoteFile(contentId, fileUrl, expectedChecksum) {
        this.logger.debug(`Verifying integrity of content ${contentId} at ${fileUrl}`);
        try {
            const { buffer, downloadedBytes } = await this.downloadToBuffer(fileUrl);
            const actualChecksum = this.calculateChecksum(buffer);
            const verified = this.compareChecksums(actualChecksum, expectedChecksum);
            if (!verified) {
                this.logger.warn(`Checksum mismatch for content ${contentId}: ` +
                    `expected=${expectedChecksum.slice(0, 16)}…, ` +
                    `actual=${actualChecksum.slice(0, 16)}… — re-replication required`);
            }
            else {
                this.logger.debug(`Checksum verified for content ${contentId} (${downloadedBytes} bytes)`);
            }
            return {
                contentId,
                fileUrl,
                expectedChecksum,
                actualChecksum,
                verified,
                downloadedBytes,
            };
        }
        catch (error) {
            const errorMsg = error instanceof Error ? error.message : String(error);
            this.logger.error(`Failed to verify content ${contentId} at ${fileUrl}: ${errorMsg}`);
            return {
                contentId,
                fileUrl,
                expectedChecksum,
                actualChecksum: '',
                verified: false,
                downloadedBytes: 0,
            };
        }
    }
    verifyBuffer(contentId, buffer, expectedChecksum) {
        const actualChecksum = this.calculateChecksum(buffer);
        const verified = this.compareChecksums(actualChecksum, expectedChecksum);
        if (!verified) {
            this.logger.warn(`Buffer checksum mismatch for content ${contentId}: ` +
                `expected=${expectedChecksum.slice(0, 16)}…, actual=${actualChecksum.slice(0, 16)}…`);
        }
        return { verified, actualChecksum };
    }
    async verifyBatch(items, concurrency = 5) {
        const results = [];
        for (let i = 0; i < items.length; i += concurrency) {
            const chunk = items.slice(i, i + concurrency);
            const chunkResults = await Promise.all(chunk.map((item) => this.verifyRemoteFile(item.contentId, item.fileUrl, item.expectedChecksum)));
            results.push(...chunkResults);
        }
        const totalVerified = results.filter((r) => r.verified).length;
        const totalFailed = results.filter((r) => !r.verified).length;
        const failedItems = results
            .filter((r) => !r.verified)
            .map((r) => r.contentId);
        this.logger.log(`Batch verification complete: ${totalVerified}/${results.length} verified, ` +
            `${totalFailed} failed`);
        return { results, totalVerified, totalFailed, failedItems };
    }
    downloadToBuffer(url, redirectCount = 0) {
        const MAX_REDIRECTS = 3;
        const DOWNLOAD_TIMEOUT_MS = 60_000;
        return new Promise((resolve, reject) => {
            if (redirectCount > MAX_REDIRECTS) {
                reject(new Error(`Too many redirects (>${MAX_REDIRECTS}) for URL: ${url}`));
                return;
            }
            const urlObj = new URL(url);
            const client = urlObj.protocol === 'https:' ? https : http;
            const chunks = [];
            const req = client.get(url, (res) => {
                const { statusCode, headers } = res;
                if (statusCode && statusCode >= 300 && statusCode < 400 && headers.location) {
                    res.resume();
                    this.downloadToBuffer(headers.location, redirectCount + 1)
                        .then(resolve)
                        .catch(reject);
                    return;
                }
                if (!statusCode || statusCode < 200 || statusCode >= 300) {
                    res.resume();
                    reject(new Error(`HTTP ${statusCode} when downloading ${url}`));
                    return;
                }
                res.on('data', (chunk) => chunks.push(chunk));
                res.on('end', () => {
                    const buffer = Buffer.concat(chunks);
                    resolve({ buffer, downloadedBytes: buffer.length });
                });
                res.on('error', reject);
            });
            req.on('error', reject);
            req.setTimeout(DOWNLOAD_TIMEOUT_MS, () => {
                req.destroy(new Error(`Download timeout after ${DOWNLOAD_TIMEOUT_MS}ms for ${url}`));
            });
        });
    }
};
exports.DataIntegrityService = DataIntegrityService;
exports.DataIntegrityService = DataIntegrityService = DataIntegrityService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)()
], DataIntegrityService);
//# sourceMappingURL=data-integrity.service.js.map