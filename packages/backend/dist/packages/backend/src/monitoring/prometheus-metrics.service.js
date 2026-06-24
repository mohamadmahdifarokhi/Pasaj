"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PrometheusMetricsService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const safe_require_1 = require("../utils/safe-require");
let PrometheusMetricsService = class PrometheusMetricsService {
    registry;
    httpRequestDuration;
    dbQueryDuration;
    httpRequestsTotal;
    httpErrorsTotal;
    activeConnections;
    slowQueriesTotal;
    constructor() {
        this.registry = new safe_require_1.promClient.Registry();
        this.registry.setDefaultLabels({
            app: 'pasaj-backend',
        });
        this.httpRequestDuration = new safe_require_1.promClient.Histogram({
            name: 'http_request_duration_seconds',
            help: 'Duration of HTTP requests in seconds',
            labelNames: ['method', 'route', 'status_code'],
            buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10],
            registers: [this.registry],
        });
        this.dbQueryDuration = new safe_require_1.promClient.Histogram({
            name: 'db_query_duration_seconds',
            help: 'Duration of database queries in seconds',
            labelNames: ['operation', 'collection'],
            buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
            registers: [this.registry],
        });
        this.httpRequestsTotal = new safe_require_1.promClient.Counter({
            name: 'http_requests_total',
            help: 'Total number of HTTP requests',
            labelNames: ['method', 'route', 'status_code'],
            registers: [this.registry],
        });
        this.httpErrorsTotal = new safe_require_1.promClient.Counter({
            name: 'http_errors_total',
            help: 'Total number of HTTP 5xx errors',
            labelNames: ['method', 'route', 'status_code'],
            registers: [this.registry],
        });
        this.activeConnections = new safe_require_1.promClient.Gauge({
            name: 'http_active_connections',
            help: 'Number of active HTTP connections',
            registers: [this.registry],
        });
        this.slowQueriesTotal = new safe_require_1.promClient.Counter({
            name: 'db_slow_queries_total',
            help: 'Total number of database queries exceeding 1 second',
            labelNames: ['operation', 'collection'],
            registers: [this.registry],
        });
    }
    onModuleInit() {
        safe_require_1.promClient.collectDefaultMetrics({ register: this.registry });
    }
    recordHttpRequest(method, route, statusCode, durationSeconds) {
        const labels = {
            method: method.toUpperCase(),
            route: this.normalizeRoute(route),
            status_code: String(statusCode),
        };
        this.httpRequestDuration.observe(labels, durationSeconds);
        this.httpRequestsTotal.inc(labels);
        if (statusCode >= 500) {
            this.httpErrorsTotal.inc(labels);
        }
    }
    recordDbQuery(operation, collection, durationSeconds) {
        const labels = { operation, collection };
        this.dbQueryDuration.observe(labels, durationSeconds);
        if (durationSeconds >= 1) {
            this.slowQueriesTotal.inc(labels);
        }
    }
    async getMetrics() {
        return this.registry.metrics();
    }
    getContentType() {
        return this.registry.contentType;
    }
    resetMetrics() {
        this.registry.resetMetrics();
    }
    normalizeRoute(path) {
        return path
            .replace(/\/[0-9a-f]{24}/gi, '/:id')
            .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:id')
            .replace(/\/\d+/g, '/:id');
    }
};
exports.PrometheusMetricsService = PrometheusMetricsService;
exports.PrometheusMetricsService = PrometheusMetricsService = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [])
], PrometheusMetricsService);
//# sourceMappingURL=prometheus-metrics.service.js.map