import { Response } from 'express';
import { PrometheusMetricsService } from './prometheus-metrics.service';
export declare class MetricsController {
    private readonly prometheusMetrics;
    constructor(prometheusMetrics: PrometheusMetricsService);
    getMetrics(res: Response): Promise<void>;
}
//# sourceMappingURL=metrics.controller.d.ts.map