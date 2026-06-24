"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("@nestjs/config");
exports.default = (0, config_1.registerAs)('cdn', () => ({
    arvancloud: {
        apiKey: process.env.ARVANCLOUD_API_KEY || '',
        endpoint: process.env.ARVANCLOUD_ENDPOINT || 'https://napi.arvancloud.ir/ecc/v1',
        bucketName: process.env.ARVANCLOUD_BUCKET_NAME || 'pasaj-content',
        region: process.env.ARVANCLOUD_REGION || 'ir-thr-at1',
        publicUrl: process.env.ARVANCLOUD_PUBLIC_URL || '',
        signedUrlExpiry: parseInt(process.env.CDN_SIGNED_URL_EXPIRY || '3600', 10),
        cacheTTL: parseInt(process.env.CDN_CACHE_TTL || '604800', 10),
        maxFileSize: parseInt(process.env.CDN_MAX_FILE_SIZE || '524288000', 10),
    },
    bunnynet: {
        apiKey: process.env.BUNNYNET_API_KEY || '',
        storageZoneName: process.env.BUNNYNET_STORAGE_ZONE || 'pasaj-international',
        region: process.env.BUNNYNET_REGION || 'de',
        publicUrl: process.env.BUNNYNET_PUBLIC_URL || '',
        pullZoneId: process.env.BUNNYNET_PULL_ZONE_ID || '',
    },
    defaultProvider: process.env.CDN_DEFAULT_PROVIDER || 'arvancloud',
}));
//# sourceMappingURL=cdn.config.js.map