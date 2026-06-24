import { Process, Processor } from '@nestjs/bull';
import { Job } from 'bull';
import { Logger } from '@nestjs/common';
import { AnalyticsService, TrackEventDto } from './analytics.service';

/**
 * BullMQ processor for the analytics-events queue.
 * Persists analytics events to MongoDB in the background.
 * Requirements: 9.3
 */
@Processor('analytics-events')
export class AnalyticsEventsProcessor {
  private readonly logger = new Logger(AnalyticsEventsProcessor.name);

  constructor(private readonly analyticsService: AnalyticsService) {}

  @Process('track')
  async handleTrack(job: Job<TrackEventDto>): Promise<void> {
    try {
      await this.analyticsService.persistEvent(job.data);
      this.logger.debug(`Persisted ${job.data.type} event for user ${job.data.userId}`);
    } catch (error) {
      this.logger.error(`Failed to persist analytics event`, error);
      throw error; // BullMQ will retry
    }
  }
}
