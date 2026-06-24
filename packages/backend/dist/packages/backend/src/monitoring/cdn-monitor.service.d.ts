import { OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../redis';
type Gauge<T extends string> = any;
type Counter<T extends string> = any;
type Histogram<T extends string> = any;
export declare const CDN_MONITORING_KEYS: {
    readonly CDN_STATS: (provider: string, minuteBucket: string) => string;
    readonly CDN_BANDWIDTH: (provider: string, hourBucket: string) => string;
    readonly CDN_CACHE_HIT_RATE: (provider: string) => string;
    readonly CDN_ACTIVE_PROVIDERS: "metrics:cdn:active_providers";
};
export type CdnProvider = 'arvancloud' | 'bunnynet';
export interface CdnMetricsSnapshot {
    provider: CdnProvider;
    timestamp: string;
    cacheHitRate: number;
    cacheMissRate: number;
    requestsTotal: number;
    requestsHit: number;
    requestsMiss: number;
    bandwidthBytes: number;
}
export declare class CdnMonitorService implements OnModuleInit {
    private readonly configService;
    private readonly redisService;
    private readonly logger;
    private readonly registry;
    readonly cdnCacheHitRate: Gauge<string>;
    readonly cdnRequestsTotal: Counter<string>;
    readonly cdnBandwidthBytesTotal: Counter<string>;
    readonly cdnBandwidthRate: Gauge<string>;
    readonly cdnResponseTime: Histogram<string>;
    private readonly arvancloudConfig;
    private readonly bunnynetConfig;
    constructor(configService: ConfigService, redisService: RedisService);
    onModuleInit(): void;
    collectCdnMetrics(): Promise<void>;
    fetchProviderStats(provider: CdnProvider): Promise<CdnMetricsSnapshot>;
    private fetchArvanCloudStats;
    private fetchBunnyNetStats;
    private callArvanCloudAnalytics;
    private callBunnyNetStatistics;
    recordCdnMetrics(snapshot: CdnMetricsSnapshot): Promise<void>;
    private storeCdnMetricsInRedis;
    recordCdnRequest(provider: CdnProvider, cacheStatus: 'hit' | 'miss', responseTimeMs: number, bytesTransferred: number): Promise<void>;
    getCdnStats(provider?: CdnProvider): Promise<CdnMetricsSnapshot[]>;
    getCdnHistory(provider: CdnProvider, fromMinutes?: number): Promise<Array<{
        minuteBucket: string;
        cacheHitRate: number;
        requestsTotal: number;
        bandwidthBytes: number;
    }>>;
    getBandwidthSummary(provider: CdnProvider, fromHours?: number): Promise<{
        totalBytes: number;
        averageBytesPerHour: number;
        hourlyBreakdown: Array<{
            hourBucket: string;
            bytes: number;
        }>;
    }>;
    getMetrics(): Promise<string>;
    getContentType(): string;
    resetMetrics(): void;
    getMinuteBucket(timestamp?: Date): string;
    getHourBucket(timestamp?: Date): string;
    private httpGet;
}
export {};
//# sourceMappingURL=cdn-monitor.service.d.ts.map