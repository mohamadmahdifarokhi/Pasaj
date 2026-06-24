"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_PAGINATION = exports.PERSIAN_FONTS = exports.RATE_LIMITS = exports.JWT_REFRESH_TOKEN_EXPIRY = exports.JWT_ACCESS_TOKEN_EXPIRY = exports.UPLOAD_SESSION_TTL = exports.CHUNK_SIZE = exports.PLAN_TO_QUOTA_TIER = exports.STORAGE_QUOTA_GB = exports.MAX_FILE_SIZE = exports.SUPPORTED_VIDEO_FORMATS = exports.SUPPORTED_IMAGE_FORMATS = void 0;
exports.SUPPORTED_IMAGE_FORMATS = ['image/jpeg', 'image/png', 'image/webp'];
exports.SUPPORTED_VIDEO_FORMATS = ['video/mp4', 'video/quicktime', 'video/x-msvideo'];
exports.MAX_FILE_SIZE = {
    FREE: 500 * 1024 * 1024,
    STARTER: 1024 * 1024 * 1024,
    GROWTH: 2 * 1024 * 1024 * 1024,
    ENTERPRISE: 5 * 1024 * 1024 * 1024,
};
exports.STORAGE_QUOTA_GB = {
    FREE: 10,
    STARTER: 50,
    GROWTH: 150,
    ENTERPRISE: -1,
};
exports.PLAN_TO_QUOTA_TIER = {
    free: 'FREE',
    pro: 'GROWTH',
    enterprise: 'ENTERPRISE',
};
exports.CHUNK_SIZE = 5 * 1024 * 1024;
exports.UPLOAD_SESSION_TTL = 24 * 60 * 60;
exports.JWT_ACCESS_TOKEN_EXPIRY = '15m';
exports.JWT_REFRESH_TOKEN_EXPIRY = '7d';
exports.RATE_LIMITS = {
    LOGIN_ATTEMPTS: 5,
    LOGIN_WINDOW_MINUTES: 15,
    API_REQUESTS_PER_HOUR: 1000,
};
exports.PERSIAN_FONTS = ['Vazir', 'IRANSans', 'Shabnam', 'Samim'];
exports.DEFAULT_PAGINATION = {
    PAGE: 1,
    LIMIT: 20,
    MAX_LIMIT: 100,
};
//# sourceMappingURL=index.js.map