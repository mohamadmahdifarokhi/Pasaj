"use strict";
var BackupStorageService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BackupStorageService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const fs = tslib_1.__importStar(require("fs"));
const path = tslib_1.__importStar(require("path"));
const crypto = tslib_1.__importStar(require("crypto"));
const https = tslib_1.__importStar(require("https"));
const http = tslib_1.__importStar(require("http"));
let BackupStorageService = BackupStorageService_1 = class BackupStorageService {
    configService;
    logger = new common_1.Logger(BackupStorageService_1.name);
    constructor(configService) {
        this.configService = configService;
    }
    async uploadBackup(filePath) {
        const config = this.getStorageConfig();
        if (!config.endpoint || !config.bucket || !config.accessKeyId || !config.secretAccessKey) {
            throw new Error('Backup storage is not configured. Set BACKUP_S3_ENDPOINT, BACKUP_S3_BUCKET, ' +
                'BACKUP_S3_ACCESS_KEY_ID, and BACKUP_S3_SECRET_ACCESS_KEY environment variables.');
        }
        if (!fs.existsSync(filePath)) {
            throw new Error(`Backup file not found: ${filePath}`);
        }
        const fileName = path.basename(filePath);
        const key = `${config.prefix}${fileName}`;
        const fileBuffer = fs.readFileSync(filePath);
        const sizeBytes = fileBuffer.length;
        const checksum = crypto.createHash('sha256').update(fileBuffer).digest('hex');
        const contentMd5 = crypto.createHash('md5').update(fileBuffer).digest('base64');
        this.logger.log(`Uploading backup to S3: ${key} (${sizeBytes} bytes)`);
        await this.putObject(config, key, fileBuffer, contentMd5);
        const url = this.buildObjectUrl(config, key);
        this.logger.log(`Backup uploaded successfully: ${url}`);
        return {
            key,
            url,
            sizeBytes,
            checksum,
            uploadedAt: new Date(),
        };
    }
    async listBackups() {
        const config = this.getStorageConfig();
        if (!config.endpoint || !config.bucket || !config.accessKeyId || !config.secretAccessKey) {
            throw new Error('Backup storage is not configured.');
        }
        const response = await this.listObjects(config);
        return response;
    }
    async deleteBackup(key) {
        const config = this.getStorageConfig();
        if (!config.endpoint || !config.bucket || !config.accessKeyId || !config.secretAccessKey) {
            throw new Error('Backup storage is not configured.');
        }
        this.logger.log(`Deleting backup from S3: ${key}`);
        await this.deleteObject(config, key);
        this.logger.log(`Backup deleted successfully: ${key}`);
    }
    async isConfigured() {
        const config = this.getStorageConfig();
        return !!(config.endpoint && config.bucket && config.accessKeyId && config.secretAccessKey);
    }
    async putObject(config, key, body, contentMd5) {
        const now = new Date();
        const dateStamp = now.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
        const shortDate = dateStamp.substring(0, 8);
        const parsedEndpoint = new URL(config.endpoint);
        const host = `${config.bucket}.${parsedEndpoint.hostname}`;
        const pathname = `/${key}`;
        const protocol = parsedEndpoint.protocol;
        const headers = {
            Host: host,
            'Content-Type': 'application/gzip',
            'Content-Length': body.length.toString(),
            'Content-MD5': contentMd5,
            'x-amz-content-sha256': crypto.createHash('sha256').update(body).digest('hex'),
            'x-amz-date': dateStamp,
        };
        const signedHeaders = Object.keys(headers)
            .map((h) => h.toLowerCase())
            .sort()
            .join(';');
        const canonicalHeaders = Object.keys(headers)
            .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
            .map((h) => `${h.toLowerCase()}:${headers[h].trim()}`)
            .join('\n');
        const payloadHash = headers['x-amz-content-sha256'];
        const canonicalRequest = [
            'PUT',
            pathname,
            '',
            canonicalHeaders + '\n',
            signedHeaders,
            payloadHash,
        ].join('\n');
        const credentialScope = `${shortDate}/${config.region}/s3/aws4_request`;
        const stringToSign = [
            'AWS4-HMAC-SHA256',
            dateStamp,
            credentialScope,
            crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
        ].join('\n');
        const signingKey = this.getSignatureKey(config.secretAccessKey, shortDate, config.region, 's3');
        const signature = crypto
            .createHmac('sha256', signingKey)
            .update(stringToSign)
            .digest('hex');
        const authorization = `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
        headers['Authorization'] = authorization;
        return new Promise((resolve, reject) => {
            const requestModule = protocol === 'https:' ? https : http;
            const port = parsedEndpoint.port
                ? parseInt(parsedEndpoint.port, 10)
                : protocol === 'https:'
                    ? 443
                    : 80;
            const req = requestModule.request({
                hostname: host,
                port,
                path: pathname,
                method: 'PUT',
                headers,
            }, (res) => {
                let responseBody = '';
                res.on('data', (chunk) => (responseBody += chunk));
                res.on('end', () => {
                    if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
                        resolve();
                    }
                    else {
                        reject(new Error(`S3 PUT failed with status ${res.statusCode}: ${responseBody}`));
                    }
                });
            });
            req.on('error', (err) => reject(new Error(`S3 PUT request error: ${err.message}`)));
            req.write(body);
            req.end();
        });
    }
    async listObjects(config) {
        const now = new Date();
        const dateStamp = now.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
        const shortDate = dateStamp.substring(0, 8);
        const parsedEndpoint = new URL(config.endpoint);
        const host = `${config.bucket}.${parsedEndpoint.hostname}`;
        const pathname = '/';
        const queryString = `list-type=2&prefix=${encodeURIComponent(config.prefix)}`;
        const protocol = parsedEndpoint.protocol;
        const payloadHash = crypto.createHash('sha256').update('').digest('hex');
        const headers = {
            Host: host,
            'x-amz-content-sha256': payloadHash,
            'x-amz-date': dateStamp,
        };
        const signedHeaders = Object.keys(headers)
            .map((h) => h.toLowerCase())
            .sort()
            .join(';');
        const canonicalHeaders = Object.keys(headers)
            .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
            .map((h) => `${h.toLowerCase()}:${headers[h].trim()}`)
            .join('\n');
        const canonicalRequest = [
            'GET',
            pathname,
            queryString,
            canonicalHeaders + '\n',
            signedHeaders,
            payloadHash,
        ].join('\n');
        const credentialScope = `${shortDate}/${config.region}/s3/aws4_request`;
        const stringToSign = [
            'AWS4-HMAC-SHA256',
            dateStamp,
            credentialScope,
            crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
        ].join('\n');
        const signingKey = this.getSignatureKey(config.secretAccessKey, shortDate, config.region, 's3');
        const signature = crypto
            .createHmac('sha256', signingKey)
            .update(stringToSign)
            .digest('hex');
        const authorization = `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
        headers['Authorization'] = authorization;
        return new Promise((resolve, reject) => {
            const requestModule = protocol === 'https:' ? https : http;
            const port = parsedEndpoint.port
                ? parseInt(parsedEndpoint.port, 10)
                : protocol === 'https:'
                    ? 443
                    : 80;
            const req = requestModule.request({
                hostname: host,
                port,
                path: `${pathname}?${queryString}`,
                method: 'GET',
                headers,
            }, (res) => {
                let responseBody = '';
                res.on('data', (chunk) => (responseBody += chunk));
                res.on('end', () => {
                    if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
                        const keys = this.parseListObjectsResponse(responseBody);
                        resolve(keys);
                    }
                    else {
                        reject(new Error(`S3 LIST failed with status ${res.statusCode}: ${responseBody}`));
                    }
                });
            });
            req.on('error', (err) => reject(new Error(`S3 LIST request error: ${err.message}`)));
            req.end();
        });
    }
    async deleteObject(config, key) {
        const now = new Date();
        const dateStamp = now.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
        const shortDate = dateStamp.substring(0, 8);
        const parsedEndpoint = new URL(config.endpoint);
        const host = `${config.bucket}.${parsedEndpoint.hostname}`;
        const pathname = `/${key}`;
        const protocol = parsedEndpoint.protocol;
        const payloadHash = crypto.createHash('sha256').update('').digest('hex');
        const headers = {
            Host: host,
            'x-amz-content-sha256': payloadHash,
            'x-amz-date': dateStamp,
        };
        const signedHeaders = Object.keys(headers)
            .map((h) => h.toLowerCase())
            .sort()
            .join(';');
        const canonicalHeaders = Object.keys(headers)
            .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
            .map((h) => `${h.toLowerCase()}:${headers[h].trim()}`)
            .join('\n');
        const canonicalRequest = [
            'DELETE',
            pathname,
            '',
            canonicalHeaders + '\n',
            signedHeaders,
            payloadHash,
        ].join('\n');
        const credentialScope = `${shortDate}/${config.region}/s3/aws4_request`;
        const stringToSign = [
            'AWS4-HMAC-SHA256',
            dateStamp,
            credentialScope,
            crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
        ].join('\n');
        const signingKey = this.getSignatureKey(config.secretAccessKey, shortDate, config.region, 's3');
        const signature = crypto
            .createHmac('sha256', signingKey)
            .update(stringToSign)
            .digest('hex');
        const authorization = `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
        headers['Authorization'] = authorization;
        return new Promise((resolve, reject) => {
            const requestModule = protocol === 'https:' ? https : http;
            const port = parsedEndpoint.port
                ? parseInt(parsedEndpoint.port, 10)
                : protocol === 'https:'
                    ? 443
                    : 80;
            const req = requestModule.request({
                hostname: host,
                port,
                path: pathname,
                method: 'DELETE',
                headers,
            }, (res) => {
                let responseBody = '';
                res.on('data', (chunk) => (responseBody += chunk));
                res.on('end', () => {
                    if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
                        resolve();
                    }
                    else {
                        reject(new Error(`S3 DELETE failed with status ${res.statusCode}: ${responseBody}`));
                    }
                });
            });
            req.on('error', (err) => reject(new Error(`S3 DELETE request error: ${err.message}`)));
            req.end();
        });
    }
    parseListObjectsResponse(xml) {
        const keys = [];
        const keyRegex = /<Key>(.*?)<\/Key>/g;
        let match;
        while ((match = keyRegex.exec(xml)) !== null) {
            keys.push(match[1]);
        }
        return keys;
    }
    getSignatureKey(secretKey, dateStamp, region, service) {
        const kDate = crypto
            .createHmac('sha256', `AWS4${secretKey}`)
            .update(dateStamp)
            .digest();
        const kRegion = crypto.createHmac('sha256', kDate).update(region).digest();
        const kService = crypto.createHmac('sha256', kRegion).update(service).digest();
        const kSigning = crypto.createHmac('sha256', kService).update('aws4_request').digest();
        return kSigning;
    }
    buildObjectUrl(config, key) {
        const parsedEndpoint = new URL(config.endpoint);
        return `${parsedEndpoint.protocol}//${config.bucket}.${parsedEndpoint.hostname}/${key}`;
    }
    getStorageConfig() {
        return {
            endpoint: this.configService.get('BACKUP_S3_ENDPOINT') || '',
            bucket: this.configService.get('BACKUP_S3_BUCKET') || '',
            accessKeyId: this.configService.get('BACKUP_S3_ACCESS_KEY_ID') || '',
            secretAccessKey: this.configService.get('BACKUP_S3_SECRET_ACCESS_KEY') || '',
            region: this.configService.get('BACKUP_S3_REGION') || 'us-east-1',
            prefix: this.configService.get('BACKUP_S3_PREFIX') || 'backups/',
        };
    }
};
exports.BackupStorageService = BackupStorageService;
exports.BackupStorageService = BackupStorageService = BackupStorageService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService])
], BackupStorageService);
//# sourceMappingURL=backup-storage.service.js.map