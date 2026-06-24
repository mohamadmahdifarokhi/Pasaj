import { Job } from 'bull';
import { AnalyticsService, TrackEventDto } from './analytics.service';
export declare class AnalyticsEventsProcessor {
    private readonly analyticsService;
    private readonly logger;
    constructor(analyticsService: AnalyticsService);
    handleTrack(job: Job<TrackEventDto>): Promise<void>;
}
//# sourceMappingURL=analytics-events.processor.d.ts.map