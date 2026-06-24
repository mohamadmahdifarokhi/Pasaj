export declare const SUPPORTED_IMAGE_FORMATS: readonly ["image/jpeg", "image/png", "image/webp"];
export declare const SUPPORTED_VIDEO_FORMATS: readonly ["video/mp4", "video/quicktime", "video/x-msvideo"];
export declare const MAX_FILE_SIZE: {
    readonly FREE: number;
    readonly STARTER: number;
    readonly GROWTH: number;
    readonly ENTERPRISE: number;
};
export declare const STORAGE_QUOTA_GB: {
    readonly FREE: 10;
    readonly STARTER: 50;
    readonly GROWTH: 150;
    readonly ENTERPRISE: -1;
};
export declare const PLAN_TO_QUOTA_TIER: {
    readonly free: "FREE";
    readonly pro: "GROWTH";
    readonly enterprise: "ENTERPRISE";
};
export declare const CHUNK_SIZE: number;
export declare const UPLOAD_SESSION_TTL: number;
export declare const JWT_ACCESS_TOKEN_EXPIRY = "15m";
export declare const JWT_REFRESH_TOKEN_EXPIRY = "7d";
export declare const RATE_LIMITS: {
    readonly LOGIN_ATTEMPTS: 5;
    readonly LOGIN_WINDOW_MINUTES: 15;
    readonly API_REQUESTS_PER_HOUR: 1000;
};
export declare const PERSIAN_FONTS: readonly ["Vazir", "IRANSans", "Shabnam", "Samim"];
export declare const DEFAULT_PAGINATION: {
    readonly PAGE: 1;
    readonly LIMIT: 20;
    readonly MAX_LIMIT: 100;
};
//# sourceMappingURL=index.d.ts.map