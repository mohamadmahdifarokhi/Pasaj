"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.promClient = exports.ScheduleModule = exports.CronExpression = exports.Cron = void 0;
exports.safeRequire = safeRequire;
function safeRequire(moduleName) {
    try {
        return require(moduleName);
    }
    catch {
        return null;
    }
}
const scheduleModule = safeRequire('@nestjs/schedule');
exports.Cron = scheduleModule?.Cron ?? (() => () => { });
exports.CronExpression = scheduleModule?.CronExpression ?? {};
exports.ScheduleModule = scheduleModule?.ScheduleModule ?? {
    forRoot: () => ({ module: class EmptyScheduleModule {
        } }),
};
const promClientModule = safeRequire('prom-client');
const noop = () => { };
const stubMetric = () => ({
    observe: noop, inc: noop, set: noop, dec: noop, reset: noop,
    startTimer: () => noop, labels: () => ({
        observe: noop, inc: noop, set: noop, dec: noop,
    }),
});
exports.promClient = promClientModule ?? {
    Registry: class Registry {
        setDefaultLabels = noop;
        metrics = async () => '';
        resetMetrics = noop;
        get contentType() { return 'text/plain'; }
    },
    Histogram: class Histogram {
        constructor() { return stubMetric(); }
    },
    Counter: class Counter {
        constructor() { return stubMetric(); }
    },
    Gauge: class Gauge {
        constructor() { return stubMetric(); }
    },
    collectDefaultMetrics: noop,
};
//# sourceMappingURL=safe-require.js.map