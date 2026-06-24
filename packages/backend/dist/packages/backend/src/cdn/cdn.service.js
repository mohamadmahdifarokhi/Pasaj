"use strict";
var CDNService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CDNService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const crypto = tslib_1.__importStar(require("crypto"));
const https = tslib_1.__importStar(require("https"));
const http = tslib_1.__importStar(require("http"));
let CDNService = CDNService_1 = class CDNService {
    configService;
    logger = new common_1.Logger(CDNService_1.name);
    arvancloudConfig;
    defaultProvider;
    constructor(configService) {
        this.configService = configService;
        this.arvancloudConfig = this.configService.get('cdn.arvancloud');
        this.defaultProvider = this.configService.get('cdn.defaultProvider');
    }
    async uploadFile(buffer, options, provider = this.defaultProvider) {
        if (provider === 'arvancloud') {
            return this.uploadToArvanCloud(buffer, options);
        }
        throw new Error(`Provider ${provider} not implemented`);
    }
    async generateSignedUrl(key, options = {}, provider = this.defaultProvider) {
        if (provider === 'arvancloud') {
            return this.generateArvanCloudSignedUrl(key, options);
        }
        throw new Error(`Provider ${provider} not implemented`);
    }
    async purgeCache(options, provider = this.defaultProvider) {
        if (provider === 'arvancloud') {
            return this.purgeArvanCloudCache(options);
        }
        throw new Error(`Provider ${provider} not implemented`);
    }
    async deleteFile(key, provider = this.defaultProvider) {
        if (provider === 'arvancloud') {
            return this.deleteFromArvanCloud(key);
        }
        throw new Error(`Provider ${provider} not implemented`);
    }
    getCacheHeaders(isPublic = true, maxAge) {
        const ttl = maxAge || this.arvancloudConfig.cacheTTL;
        return {
            'Cache-Control': isPublic
                ? `public, max-age=${ttl}, s-maxage=${ttl}`
                : `private, max-age=${ttl}`,
            'Expires': new Date(Date.now() + ttl * 1000).toUTCString(),
            'X-CDN-Cache': 'HIT',
        };
    }
    async uploadToArvanCloud(buffer, options) {
        const { apiKey, endpoint, bucketName, publicUrl } = this.arvancloudConfig;
        const key = this.generateFileKey(options.fileName);
        const url = `${endpoint}/buckets/${bucketName}/objects/${key}`;
        try {
            const response = await this.makeHttpRequest(url, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': options.contentType,
                    'Content-Length': buffer.length.toString(),
                    'x-amz-acl': options.isPublic ? 'public-read' : 'private',
                    'Cache-Control': options.cacheControl || this.getCacheHeaders(options.isPublic ?? true)['Cache-Control'],
                    ...(options.metadata && this.formatMetadataHeaders(options.metadata)),
                },
                body: buffer,
            });
            const cdnUrl = `${publicUrl}/${key}`;
            this.logger.log(`File uploaded successfully to ArvanCloud: ${key}`);
            return {
                url: cdnUrl,
                cdnUrl,
                key,
                size: buffer.length,
                etag: response.headers['etag'],
            };
        }
        catch (error) {
            this.logger.error(`Failed to upload to ArvanCloud: ${error.message}`, error.stack);
            throw new Error(`CDN upload failed: ${error.message}`);
        }
    }
    generateArvanCloudSignedUrl(key, options) {
        const { publicUrl, apiKey, signedUrlExpiry } = this.arvancloudConfig;
        const expiresIn = options.expiresIn || signedUrlExpiry;
        const expires = Math.floor(Date.now() / 1000) + expiresIn;
        const stringToSign = `${key}\n${expires}`;
        const signature = crypto
            .createHmac('sha256', apiKey)
            .update(stringToSign)
            .digest('hex');
        const baseUrl = `${publicUrl}/${key}`;
        const params = new URLSearchParams({
            expires: expires.toString(),
            signature,
        });
        if (options.contentType) {
            params.append('response-content-type', options.contentType);
        }
        if (options.contentDisposition) {
            params.append('response-content-disposition', options.contentDisposition);
        }
        return `${baseUrl}?${params.toString()}`;
    }
    async purgeArvanCloudCache(options) {
        const { apiKey, endpoint, bucketName } = this.arvancloudConfig;
        const url = `${endpoint}/buckets/${bucketName}/purge`;
        try {
            const body = {};
            if (options.purgeAll) {
                body.purge_all = true;
            }
            else if (options.urls && options.urls.length > 0) {
                body.urls = options.urls;
            }
            else if (options.tags && options.tags.length > 0) {
                body.tags = options.tags;
            }
            else {
                throw new Error('Must specify purgeAll, urls, or tags');
            }
            const response = await this.makeHttpRequest(url, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(body),
            });
            const result = JSON.parse(response.body);
            this.logger.log(`Cache purged successfully: ${result.purged_count || 0} items`);
            return {
                success: true,
                purgedCount: result.purged_count || 0,
            };
        }
        catch (error) {
            this.logger.error(`Failed to purge cache: ${error.message}`, error.stack);
            return {
                success: false,
                purgedCount: 0,
                errors: [error.message],
            };
        }
    }
    async deleteFromArvanCloud(key) {
        const { apiKey, endpoint, bucketName } = this.arvancloudConfig;
        const url = `${endpoint}/buckets/${bucketName}/objects/${key}`;
        try {
            await this.makeHttpRequest(url, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                },
            });
            this.logger.log(`File deleted successfully from ArvanCloud: ${key}`);
            return true;
        }
        catch (error) {
            this.logger.error(`Failed to delete from ArvanCloud: ${error.message}`, error.stack);
            return false;
        }
    }
    generateFileKey(fileName) {
        const timestamp = Date.now();
        const random = crypto.randomBytes(8).toString('hex');
        const ext = fileName.split('.').pop();
        const baseName = fileName.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9]/g, '-');
        return `uploads/${timestamp}-${random}-${baseName}.${ext}`;
    }
    formatMetadataHeaders(metadata) {
        const headers = {};
        for (const [key, value] of Object.entries(metadata)) {
            headers[`x-amz-meta-${key}`] = value;
        }
        return headers;
    }
    makeHttpRequest(url, options) {
        return new Promise((resolve, reject) => {
            const urlObj = new URL(url);
            const isHttps = urlObj.protocol === 'https:';
            const client = isHttps ? https : http;
            const requestOptions = {
                method: options.method,
                headers: options.headers,
            };
            const req = client.request(url, requestOptions, (res) => {
                let body = '';
                res.on('data', (chunk) => {
                    body += chunk;
                });
                res.on('end', () => {
                    if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
                        resolve({
                            body,
                            headers: res.headers,
                        });
                    }
                    else {
                        reject(new Error(`HTTP ${res.statusCode}: ${body}`));
                    }
                });
            });
            req.on('error', (error) => {
                reject(error);
            });
            if (options.body) {
                req.write(options.body);
            }
            req.end();
        });
    }
    getOptimizedImageUrl(key, options = {}, provider = this.defaultProvider) {
        const { publicUrl } = this.arvancloudConfig;
        const params = new URLSearchParams();
        if (options.width) {
            params.append('w', options.width.toString());
        }
        if (options.height) {
            params.append('h', options.height.toString());
        }
        if (options.quality) {
            params.append('q', options.quality.toString());
        }
        if (options.format && options.format !== 'original') {
            params.append('f', options.format);
        }
        if (options.fit) {
            params.append('fit', options.fit);
        }
        const baseUrl = `${publicUrl}/${key}`;
        const queryString = params.toString();
        return queryString ? `${baseUrl}?${queryString}` : baseUrl;
    }
    getStreamingUrl(key, quality = 'auto', provider = this.defaultProvider) {
        const { publicUrl } = this.arvancloudConfig;
        if (quality === 'auto') {
            return `${publicUrl}/${key}/master.m3u8`;
        }
        const qualityMap = {
            '1080p': '1080',
            '720p': '720',
            '480p': '480',
        };
        return `${publicUrl}/${key}/${qualityMap[quality]}p.m3u8`;
    }
    async purgeContentItem(contentKey, provider = this.defaultProvider) {
        const { publicUrl } = this.arvancloudConfig;
        const fullUrl = `${publicUrl}/${contentKey}`;
        this.logger.log(`Purging content item from CDN: ${contentKey}`);
        return this.purgeCache({ urls: [fullUrl] }, provider);
    }
    async purgeContentItems(contentKeys, provider = this.defaultProvider) {
        const { publicUrl } = this.arvancloudConfig;
        const urls = contentKeys.map((key) => `${publicUrl}/${key}`);
        this.logger.log(`Purging ${contentKeys.length} content items from CDN`);
        return this.purgeCache({ urls }, provider);
    }
    generateCacheTags(options) {
        const tags = [];
        if (options.userId) {
            tags.push(`user:${options.userId}`);
        }
        if (options.contentId) {
            tags.push(`content:${options.contentId}`);
        }
        if (options.contentType) {
            tags.push(`type:${options.contentType}`);
        }
        if (options.tags) {
            options.tags.forEach((tag) => tags.push(`tag:${tag}`));
        }
        return tags;
    }
    async purgeUserContent(userId, provider = this.defaultProvider) {
        this.logger.log(`Purging all CDN content for user: ${userId}`);
        return this.purgeCache({ tags: [`user:${userId}`] }, provider);
    }
    async getCDNStats(provider = this.defaultProvider) {
        this.logger.debug('Fetching CDN statistics');
        return {
            cacheHitRate: 0.95,
            bandwidthBytes: 0,
            requestsTotal: 0,
            requestsHit: 0,
            requestsMiss: 0,
        };
    }
    isFileSizeAllowed(size, provider = this.defaultProvider) {
        return size <= this.arvancloudConfig.maxFileSize;
    }
    getDefaultCacheTTL() {
        return this.arvancloudConfig.cacheTTL;
    }
};
exports.CDNService = CDNService;
exports.CDNService = CDNService = CDNService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService])
], CDNService);
//# sourceMappingURL=cdn.service.js.map