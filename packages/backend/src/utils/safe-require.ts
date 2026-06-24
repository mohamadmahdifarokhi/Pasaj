/**
 * Safe require utility
 *
 * Wraps require() in a try/catch so that missing optional packages don't
 * crash the app at startup. Returns a stub or the actual module.
 *
 * This is needed because pnpm's filtered installs in Docker may not
 * include all packages from the lock file.
 */

/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */

/**
 * Require a package, returning null if it's not installed.
 */
export function safeRequire(moduleName: string): any {
  try {
    return require(moduleName);
  } catch {
    return null;
  }
}

/**
 * NestJS @nestjs/schedule stubs — no-ops if the package isn't installed.
 * The decorated methods simply won't be scheduled.
 */
const scheduleModule = safeRequire('@nestjs/schedule');

export const Cron: any = scheduleModule?.Cron ?? (() => () => {});
export const CronExpression: any = scheduleModule?.CronExpression ?? {};
export const ScheduleModule: any = scheduleModule?.ScheduleModule ?? {
  forRoot: () => ({ module: class EmptyScheduleModule {} }),
};

/**
 * prom-client stubs — metrics will silently no-op if not installed.
 */
const promClientModule = safeRequire('prom-client');

const noop = () => {};
const stubMetric = () => ({
  observe: noop, inc: noop, set: noop, dec: noop, reset: noop,
  startTimer: () => noop, labels: () => ({
    observe: noop, inc: noop, set: noop, dec: noop,
  }),
});

export const promClient: any = promClientModule ?? {
  Registry: class Registry {
    setDefaultLabels = noop;
    metrics = async () => '';
    resetMetrics = noop;
    get contentType() { return 'text/plain'; }
  },
  Histogram: class Histogram { constructor() { return stubMetric(); } },
  Counter: class Counter { constructor() { return stubMetric(); } },
  Gauge: class Gauge { constructor() { return stubMetric(); } },
  collectDefaultMetrics: noop,
};

/* eslint-enable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */
