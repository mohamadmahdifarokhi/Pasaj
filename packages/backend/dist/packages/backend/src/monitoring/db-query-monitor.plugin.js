"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createDbQueryMonitorPlugin = createDbQueryMonitorPlugin;
const common_1 = require("@nestjs/common");
const logger = new common_1.Logger('DbQueryMonitor');
const SLOW_QUERY_THRESHOLD_SECONDS = 1;
function createDbQueryMonitorPlugin(metricsService) {
    return function dbQueryMonitorPlugin(schema) {
        schema.pre('find', function () {
            this._startTime = process.hrtime.bigint();
        });
        schema.post('find', function () {
            recordQueryDuration(this, 'find', metricsService);
        });
        schema.pre('findOne', function () {
            this._startTime = process.hrtime.bigint();
        });
        schema.post('findOne', function () {
            recordQueryDuration(this, 'findOne', metricsService);
        });
        schema.pre('findOneAndUpdate', function () {
            this._startTime = process.hrtime.bigint();
        });
        schema.post('findOneAndUpdate', function () {
            recordQueryDuration(this, 'findOneAndUpdate', metricsService);
        });
        schema.pre('findOneAndDelete', function () {
            this._startTime = process.hrtime.bigint();
        });
        schema.post('findOneAndDelete', function () {
            recordQueryDuration(this, 'findOneAndDelete', metricsService);
        });
        schema.pre('save', function () {
            this._startTime = process.hrtime.bigint();
        });
        schema.post('save', function () {
            recordDocDuration(this, 'save', metricsService);
        });
        schema.pre('aggregate', function () {
            this._startTime = process.hrtime.bigint();
        });
        schema.post('aggregate', function () {
            recordQueryDuration(this, 'aggregate', metricsService);
        });
        schema.pre('countDocuments', function () {
            this._startTime = process.hrtime.bigint();
        });
        schema.post('countDocuments', function () {
            recordQueryDuration(this, 'countDocuments', metricsService);
        });
        schema.pre('updateOne', function () {
            this._startTime = process.hrtime.bigint();
        });
        schema.post('updateOne', function () {
            recordQueryDuration(this, 'updateOne', metricsService);
        });
        schema.pre('updateMany', function () {
            this._startTime = process.hrtime.bigint();
        });
        schema.post('updateMany', function () {
            recordQueryDuration(this, 'updateMany', metricsService);
        });
        schema.pre('deleteOne', function () {
            this._startTime = process.hrtime.bigint();
        });
        schema.post('deleteOne', function () {
            recordQueryDuration(this, 'deleteOne', metricsService);
        });
        schema.pre('deleteMany', function () {
            this._startTime = process.hrtime.bigint();
        });
        schema.post('deleteMany', function () {
            recordQueryDuration(this, 'deleteMany', metricsService);
        });
    };
}
function recordQueryDuration(query, operation, metricsService) {
    if (!query._startTime)
        return;
    const durationNs = Number(process.hrtime.bigint() - query._startTime);
    const durationSeconds = durationNs / 1e9;
    const collection = query.mongooseCollection?.name || query.model?.collection?.name || 'unknown';
    metricsService.recordDbQuery(operation, collection, durationSeconds);
    if (durationSeconds >= SLOW_QUERY_THRESHOLD_SECONDS) {
        logger.warn(`[SLOW QUERY] ${operation} on ${collection} took ${(durationSeconds * 1000).toFixed(1)}ms`);
    }
}
function recordDocDuration(doc, operation, metricsService) {
    if (!doc._startTime)
        return;
    const durationNs = Number(process.hrtime.bigint() - doc._startTime);
    const durationSeconds = durationNs / 1e9;
    const collection = doc.constructor?.collection?.name || 'unknown';
    metricsService.recordDbQuery(operation, collection, durationSeconds);
    if (durationSeconds >= SLOW_QUERY_THRESHOLD_SECONDS) {
        logger.warn(`[SLOW QUERY] ${operation} on ${collection} took ${(durationSeconds * 1000).toFixed(1)}ms`);
    }
}
//# sourceMappingURL=db-query-monitor.plugin.js.map