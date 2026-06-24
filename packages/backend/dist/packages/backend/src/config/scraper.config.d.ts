declare const _default: (() => {
    serverRole: string;
    serverRegion: string;
    foreignServerPort: number;
    iranServer: {
        url: string;
        apiKey: string;
    };
    foreignServer: {
        url: string;
        apiKey: string;
    };
    internalApiKey: string;
    bunnyNet: {
        apiKey: string;
        storageZoneName: string;
        storageZonePassword: string;
        region: string;
        publicUrl: string;
        pullZoneId: string;
    };
    scraping: {
        maxRequestsPerHour: number;
        requestTimeoutMs: number;
        downloadTimeoutMs: number;
        retryAttempts: number;
        retryDelayMs: number;
    };
    healthCheck: {
        intervalMs: number;
        timeoutMs: number;
    };
    replication: {
        maxRetryDurationMs: number;
        queueAlertThreshold: number;
        syncTimeoutMs: number;
    };
}) & import("@nestjs/config").ConfigFactoryKeyHost<{
    serverRole: string;
    serverRegion: string;
    foreignServerPort: number;
    iranServer: {
        url: string;
        apiKey: string;
    };
    foreignServer: {
        url: string;
        apiKey: string;
    };
    internalApiKey: string;
    bunnyNet: {
        apiKey: string;
        storageZoneName: string;
        storageZonePassword: string;
        region: string;
        publicUrl: string;
        pullZoneId: string;
    };
    scraping: {
        maxRequestsPerHour: number;
        requestTimeoutMs: number;
        downloadTimeoutMs: number;
        retryAttempts: number;
        retryDelayMs: number;
    };
    healthCheck: {
        intervalMs: number;
        timeoutMs: number;
    };
    replication: {
        maxRetryDurationMs: number;
        queueAlertThreshold: number;
        syncTimeoutMs: number;
    };
}>;
export default _default;
//# sourceMappingURL=scraper.config.d.ts.map