"use strict";
var BunnyNetService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BunnyNetService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const crypto = tslib_1.__importStar(require("crypto"));
const https = tslib_1.__importStar(require("https"));
const http = tslib_1.__importStar(require("http"));
let BunnyNetService = BunnyNetService_1 = class BunnyNetService {
    configService;
    logger = new common_1.Logger(BunnyNetService_1.name);
    apiKey;
    storageZoneName;
    storageZonePassword;
    region;
    publicUrl;
    pullZoneId;
    storageApiUrls = {
        de: 'https://storage.bunnycdn.com',
        ny: 'https://ny.storage.bunnycdn.com',
        la: 'https://la.storage.bunnycdn.com',
        sg: 'https://sg.storage.bunnycdn.com',
        syd: 'https://syd.storage.bunnycdn.com',
        uk: 'https://uk.storage.bunnycdn.com',
        se: 'https://se.storage.bunnycdn.com',
        br: 'https://br.storage.bunnycdn.com',
        jh: 'https://jh.storage.bunnycdn.com',
    };
    constructor(configService) {
        this.configService = configService;
        this.apiKey = this.configService.get('BUNNYNET_API_KEY') || '';
        this.storageZoneName =
            this.configService.get('BUNNYNET_STORAGE_ZONE') ||
                'pasaj-international';
        this.storageZonePassword =
            this.configService.get('BUNNYNET_STORAGE_ZONE_PASSWORD') || '';
        this.region =
            this.configService.get('BUNNYNET_REGION') || 'de';
        this.publicUrl =
            this.configService.get('BUNNYNET_PUBLIC_URL') || '';
        this.pullZoneId =
            this.configService.get('BUNNYNET_PULL_ZONE_ID') || '';
    }
    async uploadFile(buffer, fileName, contentType, directory = 'uploads') {
        const key = this.generateFileKey(fileName, directory);
        const storageApiUrl = this.storageApiUrls[this.region] || this.storageApiUrls['de'];
        const url = `${storageApiUrl}/${this.storageZoneName}/${key}`;
        const checksumSha256 = crypto
            .createHash('sha256')
            .update(buffer)
            .digest('hex');
        try {
            await this.makeHttpRequest(url, {
                method: 'PUT',
                headers: {
                    AccessKey: this.storageZonePassword,
                    'Content-Type': contentType,
                    'Content-Length': buffer.length.toString(),
                    Checksum: checksumSha256.toUpperCase(),
                },
                body: buffer,
            });
            const cdnUrl = `${this.publicUrl}/${key}`;
            this.logger.log(`File uploaded to Bunny.net: ${key}`);
            return {
                url: cdnUrl,
                cdnUrl,
                key,
                size: buffer.length,
                checksumSha256,
            };
        }
        catch (error) {
            this.logger.error(`Failed to upload to Bunny.net: ${error.message}`, error.stack);
            throw new Error(`Bunny.net upload failed: ${error.message}`);
        }
    }
    async downloadAndUpload(sourceUrl, fileName, contentType, directory = 'uploads') {
        this.logger.log(`Downloading from ${sourceUrl} for Bunny.net upload`);
        const buffer = await this.downloadFile(sourceUrl);
        return this.uploadFile(buffer, fileName, contentType, directory);
    }
    async deleteFile(key) {
        const storageApiUrl = this.storageApiUrls[this.region] || this.storageApiUrls['de'];
        const url = `${storageApiUrl}/${this.storageZoneName}/${key}`;
        try {
            await this.makeHttpRequest(url, {
                method: 'DELETE',
                headers: {
                    AccessKey: this.storageZonePassword,
                },
            });
            this.logger.log(`File deleted from Bunny.net: ${key}`);
            return true;
        }
        catch (error) {
            this.logger.error(`Failed to delete from Bunny.net: ${error.message}`, error.stack);
            return false;
        }
    }
    async purgeUrl(cdnUrl) {
        const url = `https://api.bunny.net/purge?url=${encodeURIComponent(cdnUrl)}`;
        try {
            await this.makeHttpRequest(url, {
                method: 'POST',
                headers: {
                    AccessKey: this.apiKey,
                    'Content-Type': 'application/json',
                },
            });
            this.logger.log(`Purged Bunny.net CDN cache for: ${cdnUrl}`);
            return true;
        }
        catch (error) {
            this.logger.error(`Failed to purge Bunny.net cache: ${error.message}`, error.stack);
            return false;
        }
    }
    async purgePullZone() {
        if (!this.pullZoneId) {
            this.logger.warn('No pull zone ID configured for Bunny.net cache purge');
            return false;
        }
        const url = `https://api.bunny.net/pullzone/${this.pullZoneId}/purgeCache`;
        try {
            await this.makeHttpRequest(url, {
                method: 'POST',
                headers: {
                    AccessKey: this.apiKey,
                    'Content-Type': 'application/json',
                },
            });
            this.logger.log(`Purged entire Bunny.net pull zone: ${this.pullZoneId}`);
            return true;
        }
        catch (error) {
            this.logger.error(`Failed to purge Bunny.net pull zone: ${error.message}`, error.stack);
            return false;
        }
    }
    getPublicUrl(key) {
        return `${this.publicUrl}/${key}`;
    }
    verifyChecksum(buffer, expectedChecksum) {
        const actualChecksum = crypto
            .createHash('sha256')
            .update(buffer)
            .digest('hex');
        return actualChecksum.toLowerCase() === expectedChecksum.toLowerCase();
    }
    generateFileKey(fileName, directory) {
        const timestamp = Date.now();
        const random = crypto.randomBytes(8).toString('hex');
        const ext = fileName.split('.').pop() || 'bin';
        const baseName = fileName
            .replace(/\.[^/.]+$/, '')
            .replace(/[^a-zA-Z0-9]/g, '-')
            .substring(0, 50);
        return `${directory}/${timestamp}-${random}-${baseName}.${ext}`;
    }
    downloadFile(url) {
        return new Promise((resolve, reject) => {
            const urlObj = new URL(url);
            const isHttps = urlObj.protocol === 'https:';
            const client = isHttps ? https : http;
            const chunks = [];
            const req = client.get(url, (res) => {
                if (res.statusCode &&
                    res.statusCode >= 300 &&
                    res.statusCode < 400 &&
                    res.headers.location) {
                    this.downloadFile(res.headers.location)
                        .then(resolve)
                        .catch(reject);
                    return;
                }
                if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
                    reject(new Error(`HTTP ${res.statusCode} downloading file`));
                    return;
                }
                res.on('data', (chunk) => chunks.push(chunk));
                res.on('end', () => resolve(Buffer.concat(chunks)));
                res.on('error', reject);
            });
            req.on('error', reject);
            req.setTimeout(60000, () => {
                req.destroy();
                reject(new Error('Download timeout after 60 seconds'));
            });
        });
    }
    makeHttpRequest(url, options) {
        return new Promise((resolve, reject) => {
            const urlObj = new URL(url);
            const isHttps = urlObj.protocol === 'https:';
            const client = isHttps ? https : http;
            const req = client.request(url, { method: options.method, headers: options.headers }, (res) => {
                let body = '';
                res.on('data', (chunk) => {
                    body += chunk;
                });
                res.on('end', () => {
                    const statusCode = res.statusCode || 0;
                    if (statusCode >= 200 && statusCode < 300) {
                        resolve({
                            body,
                            headers: res.headers,
                            statusCode,
                        });
                    }
                    else {
                        reject(new Error(`HTTP ${statusCode}: ${body}`));
                    }
                });
            });
            req.on('error', reject);
            req.setTimeout(30000, () => {
                req.destroy();
                reject(new Error('Request timeout after 30 seconds'));
            });
            if (options.body) {
                req.write(options.body);
            }
            req.end();
        });
    }
};
exports.BunnyNetService = BunnyNetService;
exports.BunnyNetService = BunnyNetService = BunnyNetService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService])
], BunnyNetService);
//# sourceMappingURL=bunnynet.service.js.map