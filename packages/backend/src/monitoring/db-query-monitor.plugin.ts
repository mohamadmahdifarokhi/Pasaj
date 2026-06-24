import { Logger } from '@nestjs/common';
import { PrometheusMetricsService } from './prometheus-metrics.service';

const logger = new Logger('DbQueryMonitor');

/** Threshold in seconds for logging slow queries */
const SLOW_QUERY_THRESHOLD_SECONDS = 1;

/**
 * Creates a Mongoose plugin that monitors query performance.
 * Records query durations as Prometheus histogram observations and
 * logs slow queries exceeding 1 second.
 *
 * Requirement 23.2: Monitor database query performance and log slow queries exceeding 1 second.
 */
export function createDbQueryMonitorPlugin(metricsService: PrometheusMetricsService) {
  return function dbQueryMonitorPlugin(schema: any): void {
    // Monitor find queries
    schema.pre('find', function (this: any) {
      this._startTime = process.hrtime.bigint();
    });
    schema.post('find', function (this: any) {
      recordQueryDuration(this, 'find', metricsService);
    });

    // Monitor findOne queries
    schema.pre('findOne', function (this: any) {
      this._startTime = process.hrtime.bigint();
    });
    schema.post('findOne', function (this: any) {
      recordQueryDuration(this, 'findOne', metricsService);
    });

    // Monitor findOneAndUpdate queries
    schema.pre('findOneAndUpdate', function (this: any) {
      this._startTime = process.hrtime.bigint();
    });
    schema.post('findOneAndUpdate', function (this: any) {
      recordQueryDuration(this, 'findOneAndUpdate', metricsService);
    });

    // Monitor findOneAndDelete queries
    schema.pre('findOneAndDelete', function (this: any) {
      this._startTime = process.hrtime.bigint();
    });
    schema.post('findOneAndDelete', function (this: any) {
      recordQueryDuration(this, 'findOneAndDelete', metricsService);
    });

    // Monitor save operations
    schema.pre('save', function (this: any) {
      this._startTime = process.hrtime.bigint();
    });
    schema.post('save', function (this: any) {
      recordDocDuration(this, 'save', metricsService);
    });

    // Monitor aggregate queries
    schema.pre('aggregate', function (this: any) {
      this._startTime = process.hrtime.bigint();
    });
    schema.post('aggregate', function (this: any) {
      recordQueryDuration(this, 'aggregate', metricsService);
    });

    // Monitor countDocuments
    schema.pre('countDocuments', function (this: any) {
      this._startTime = process.hrtime.bigint();
    });
    schema.post('countDocuments', function (this: any) {
      recordQueryDuration(this, 'countDocuments', metricsService);
    });

    // Monitor updateOne
    schema.pre('updateOne', function (this: any) {
      this._startTime = process.hrtime.bigint();
    });
    schema.post('updateOne', function (this: any) {
      recordQueryDuration(this, 'updateOne', metricsService);
    });

    // Monitor updateMany
    schema.pre('updateMany', function (this: any) {
      this._startTime = process.hrtime.bigint();
    });
    schema.post('updateMany', function (this: any) {
      recordQueryDuration(this, 'updateMany', metricsService);
    });

    // Monitor deleteOne
    schema.pre('deleteOne', function (this: any) {
      this._startTime = process.hrtime.bigint();
    });
    schema.post('deleteOne', function (this: any) {
      recordQueryDuration(this, 'deleteOne', metricsService);
    });

    // Monitor deleteMany
    schema.pre('deleteMany', function (this: any) {
      this._startTime = process.hrtime.bigint();
    });
    schema.post('deleteMany', function (this: any) {
      recordQueryDuration(this, 'deleteMany', metricsService);
    });
  };
}

/**
 * Record query duration for Mongoose Query middleware (find, findOne, etc.)
 */
function recordQueryDuration(
  query: any,
  operation: string,
  metricsService: PrometheusMetricsService,
): void {
  if (!query._startTime) return;

  const durationNs = Number(process.hrtime.bigint() - query._startTime);
  const durationSeconds = durationNs / 1e9;
  const collection = query.mongooseCollection?.name || query.model?.collection?.name || 'unknown';

  metricsService.recordDbQuery(operation, collection, durationSeconds);

  if (durationSeconds >= SLOW_QUERY_THRESHOLD_SECONDS) {
    logger.warn(
      `[SLOW QUERY] ${operation} on ${collection} took ${(durationSeconds * 1000).toFixed(1)}ms`,
    );
  }
}

/**
 * Record duration for Mongoose Document middleware (save)
 */
function recordDocDuration(
  doc: any,
  operation: string,
  metricsService: PrometheusMetricsService,
): void {
  if (!doc._startTime) return;

  const durationNs = Number(process.hrtime.bigint() - doc._startTime);
  const durationSeconds = durationNs / 1e9;
  const collection = doc.constructor?.collection?.name || 'unknown';

  metricsService.recordDbQuery(operation, collection, durationSeconds);

  if (durationSeconds >= SLOW_QUERY_THRESHOLD_SECONDS) {
    logger.warn(
      `[SLOW QUERY] ${operation} on ${collection} took ${(durationSeconds * 1000).toFixed(1)}ms`,
    );
  }
}
