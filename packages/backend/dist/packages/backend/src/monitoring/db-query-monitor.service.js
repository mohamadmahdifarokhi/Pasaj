"use strict";
var DbQueryMonitorService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.DbQueryMonitorService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const prometheus_metrics_service_1 = require("./prometheus-metrics.service");
const SLOW_QUERY_THRESHOLD_SECONDS = 1;
let DbQueryMonitorService = DbQueryMonitorService_1 = class DbQueryMonitorService {
    connection;
    metricsService;
    logger = new common_1.Logger(DbQueryMonitorService_1.name);
    constructor(connection, metricsService) {
        this.connection = connection;
        this.metricsService = metricsService;
    }
    onModuleInit() {
        this.setupQueryMonitoring();
    }
    setupQueryMonitoring() {
        const db = this.connection.getClient().db();
        if (!db) {
            this.logger.warn('MongoDB connection not available for query monitoring');
            return;
        }
        const commandTimings = new Map();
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
                const durationSeconds = event.duration / 1000;
                this.metricsService.recordDbQuery(timing.operation, timing.collection, durationSeconds);
                if (durationSeconds >= SLOW_QUERY_THRESHOLD_SECONDS) {
                    this.logger.warn(`[SLOW QUERY] ${timing.operation} on ${timing.collection} took ${event.duration}ms`);
                }
            }
        });
        client.on('commandFailed', (event) => {
            const timing = commandTimings.get(event.requestId);
            if (timing) {
                commandTimings.delete(event.requestId);
                const durationSeconds = event.duration / 1000;
                this.metricsService.recordDbQuery(timing.operation, timing.collection, durationSeconds);
                if (durationSeconds >= SLOW_QUERY_THRESHOLD_SECONDS) {
                    this.logger.warn(`[SLOW QUERY - FAILED] ${timing.operation} on ${timing.collection} took ${event.duration}ms`);
                }
            }
        });
        this.logger.log('Database query monitoring enabled');
    }
};
exports.DbQueryMonitorService = DbQueryMonitorService;
exports.DbQueryMonitorService = DbQueryMonitorService = DbQueryMonitorService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectConnection)()),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Connection,
        prometheus_metrics_service_1.PrometheusMetricsService])
], DbQueryMonitorService);
//# sourceMappingURL=db-query-monitor.service.js.map