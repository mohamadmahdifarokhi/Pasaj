import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { PrometheusMetricsService } from './prometheus-metrics.service';

/** Threshold in seconds for logging slow queries */
const SLOW_QUERY_THRESHOLD_SECONDS = 1;

/**
 * Service that monitors Mongoose database query performance using
 * Mongoose's built-in profiling capabilities.
 *
 * Requirement 23.2: Monitor database query performance and log slow queries exceeding 1 second.
 */
@Injectable()
export class DbQueryMonitorService implements OnModuleInit {
  private readonly logger = new Logger(DbQueryMonitorService.name);

  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly metricsService: PrometheusMetricsService,
  ) {}

  onModuleInit(): void {
    this.setupQueryMonitoring();
  }

  /**
   * Enable Mongoose debug mode to intercept all queries and measure their duration.
   * Uses the connection's 'commandStarted' and 'commandSucceeded' events from the MongoDB driver.
   */
  private setupQueryMonitoring(): void {
    const db = this.connection.getClient().db();
    if (!db) {
      this.logger.warn('MongoDB connection not available for query monitoring');
      return;
    }

    // Track in-flight commands by requestId
    const commandTimings = new Map<number, { operation: string; collection: string; startTime: bigint }>();

    // Listen to MongoDB driver command monitoring events
    const client = this.connection.getClient();

    client.on('commandStarted', (event) => {
      const collection = event.command[event.commandName] || 'unknown';
      commandTimings.set(event.requestId, {
        operation: event.commandName,
        collection: typeof collection === 'string' ? collection : 'unknown',
        startTime: process.hrtime.bigint(),
      });
    });

    client.on('commandSucceeded', (event) => {
      const timing = commandTimings.get(event.requestId);
      if (timing) {
        commandTimings.delete(event.requestId);
        const durationSeconds = event.duration / 1000; // event.duration is in ms

        this.metricsService.recordDbQuery(
          timing.operation,
          timing.collection,
          durationSeconds,
        );

        if (durationSeconds >= SLOW_QUERY_THRESHOLD_SECONDS) {
          this.logger.warn(
            `[SLOW QUERY] ${timing.operation} on ${timing.collection} took ${event.duration}ms`,
          );
        }
      }
    });

    client.on('commandFailed', (event) => {
      const timing = commandTimings.get(event.requestId);
      if (timing) {
        commandTimings.delete(event.requestId);
        const durationSeconds = event.duration / 1000;

        this.metricsService.recordDbQuery(
          timing.operation,
          timing.collection,
          durationSeconds,
        );

        if (durationSeconds >= SLOW_QUERY_THRESHOLD_SECONDS) {
          this.logger.warn(
            `[SLOW QUERY - FAILED] ${timing.operation} on ${timing.collection} took ${event.duration}ms`,
          );
        }
      }
    });

    this.logger.log('Database query monitoring enabled');
  }
}
