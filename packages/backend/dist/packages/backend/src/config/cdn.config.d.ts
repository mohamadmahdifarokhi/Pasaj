declare const _default: (() => {
    arvancloud: {
        apiKey: string;
        endpoint: string;
        bucketName: string;
        region: string;
        publicUrl: string;
        signedUrlExpiry: number;
        cacheTTL: number;
        maxFileSize: number;
    };
    bunnynet: {
        apiKey: string;
        storageZoneName: string;
        region: string;
        publicUrl: string;
        pullZoneId: string;
    };
    defaultProvider: string;
}) & import("@nestjs/config").ConfigFactoryKeyHost<{
    arvancloud: {
        apiKey: string;
        endpoint: string;
        bucketName: string;
        region: string;
        publicUrl: string;
        signedUrlExpiry: number;
        cacheTTL: number;
        maxFileSize: number;
    };
    bunnynet: {
        apiKey: string;
        storageZoneName: string;
        region: string;
        publicUrl: string;
        pullZoneId: string;
    };
    defaultProvider: string;
}>;
export default _default;
//# sourceMappingURL=cdn.config.d.ts.map