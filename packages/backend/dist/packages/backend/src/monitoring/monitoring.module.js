"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MonitoringModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const config_1 = require("@nestjs/config");
const monitoring_service_1 = require("./monitoring.service");
const monitoring_controller_1 = require("./monitoring.controller");
const metrics_controller_1 = require("./metrics.controller");
const cdn_monitor_controller_1 = require("./cdn-monitor.controller");
const response_time_interceptor_1 = require("./response-time.interceptor");
const prometheus_http_interceptor_1 = require("./prometheus-http.interceptor");
const prometheus_metrics_service_1 = require("./prometheus-metrics.service");
const db_query_monitor_service_1 = require("./db-query-monitor.service");
const cdn_monitor_service_1 = require("./cdn-monitor.service");
const slow_request_middleware_1 = require("./slow-request.middleware");
const redis_1 = require("../redis");
const cdn_config_1 = tslib_1.__importDefault(require("../config/cdn.config"));
const safe_require_1 = require("../utils/safe-require");
let MonitoringModule = class MonitoringModule {
    configure(consumer) {
        consumer.apply(slow_request_middleware_1.SlowRequestMiddleware).forRoutes('*');
    }
};
exports.MonitoringModule = MonitoringModule;
exports.MonitoringModule = MonitoringModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [redis_1.RedisModule, config_1.ConfigModule.forFeature(cdn_config_1.default), safe_require_1.ScheduleModule.forRoot()],
        controllers: [monitoring_controller_1.MonitoringController, metrics_controller_1.MetricsController, cdn_monitor_controller_1.CdnMonitorController],
        providers: [
            monitoring_service_1.MonitoringService,
            prometheus_metrics_service_1.PrometheusMetricsService,
            db_query_monitor_service_1.DbQueryMonitorService,
            cdn_monitor_service_1.CdnMonitorService,
            {
                provide: core_1.APP_INTERCEPTOR,
                useClass: response_time_interceptor_1.ResponseTimeInterceptor,
            },
            {
                provide: core_1.APP_INTERCEPTOR,
                useClass: prometheus_http_interceptor_1.PrometheusHttpInterceptor,
            },
        ],
        exports: [monitoring_service_1.MonitoringService, prometheus_metrics_service_1.PrometheusMetricsService, db_query_monitor_service_1.DbQueryMonitorService, cdn_monitor_service_1.CdnMonitorService],
    })
], MonitoringModule);
//# sourceMappingURL=monitoring.module.js.map