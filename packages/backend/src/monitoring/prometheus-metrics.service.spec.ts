import { Test, TestingModule } from '@nestjs/testing';
import { PrometheusMetricsService } from './prometheus-metrics.service';

describe('PrometheusMetricsService', () => {
  let service: PrometheusMetricsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PrometheusMetricsService],
    }).compile();

    service = module.get<PrometheusMetricsService>(PrometheusMetricsService);
    service.onModuleInit();
    service.resetMetrics();
  });

  describe('recordHttpRequest', () => {
    it('should record HTTP request duration', async () => {
      service.recordHttpRequest('GET', '/api/products', 200, 0.15);

      const metrics = await service.getMetrics();
      expect(metrics).toContain('http_request_duration_seconds');
      expect(metrics).toContain('method="GET"');
      expect(metrics).toContain('route="/api/products"');
      expect(metrics).toContain('status_code="200"');
    });

    it('should increment total requests counter', async () => {
      service.recordHttpRequest('POST', '/api/upload', 201, 0.5);

      const metrics = await service.getMetrics();
      expect(metrics).toContain('http_requests_total');
      expect(metrics).toContain('method="POST"');
    });

    it('should increment error counter for 5xx responses', async () => {
      service.recordHttpRequest('GET', '/api/products', 500, 1.2);

      const metrics = await service.getMetrics();
      expect(metrics).toContain('http_errors_total');
    });

    it('should not increment error counter for 4xx responses', async () => {
      service.recordHttpRequest('GET', '/api/products', 404, 0.05);

      const metrics = await service.getMetrics();
      // http_errors_total should not have any observations for 404
      const lines = metrics.split('\n');
      const errorLines = lines.filter(
        (l) => l.startsWith('http_errors_total') && l.includes('status_code="404"'),
      );
      expect(errorLines).toHaveLength(0);
    });

    it('should normalize route paths with ObjectIds', async () => {
      service.recordHttpRequest('GET', '/api/products/507f1f77bcf86cd799439011', 200, 0.1);

      const metrics = await service.getMetrics();
      expect(metrics).toContain('route="/api/products/:id"');
    });

    it('should normalize route paths with numeric IDs', async () => {
      service.recordHttpRequest('GET', '/api/items/123', 200, 0.1);

      const metrics = await service.getMetrics();
      expect(metrics).toContain('route="/api/items/:id"');
    });
  });

  describe('recordDbQuery', () => {
    it('should record database query duration', async () => {
      service.recordDbQuery('find', 'users', 0.05);

      const metrics = await service.getMetrics();
      expect(metrics).toContain('db_query_duration_seconds');
      expect(metrics).toContain('operation="find"');
      expect(metrics).toContain('collection="users"');
    });

    it('should increment slow queries counter for queries exceeding 1 second', async () => {
      service.recordDbQuery('find', 'content', 1.5);

      const metrics = await service.getMetrics();
      expect(metrics).toContain('db_slow_queries_total');
      expect(metrics).toContain('collection="content"');
    });

    it('should not increment slow queries counter for fast queries', async () => {
      service.recordDbQuery('findOne', 'users', 0.05);

      const metrics = await service.getMetrics();
      const lines = metrics.split('\n');
      const slowQueryLines = lines.filter(
        (l) =>
          l.startsWith('db_slow_queries_total') &&
          l.includes('operation="findOne"') &&
          !l.startsWith('#'),
      );
      // Counter should be 0 or not present with a value
      const hasNonZero = slowQueryLines.some((l) => {
        const val = parseFloat(l.split(' ').pop() || '0');
        return val > 0;
      });
      expect(hasNonZero).toBe(false);
    });
  });

  describe('getMetrics', () => {
    it('should return metrics in Prometheus text format', async () => {
      const metrics = await service.getMetrics();
      expect(typeof metrics).toBe('string');
      expect(metrics.length).toBeGreaterThan(0);
    });

    it('should include default Node.js metrics', async () => {
      const metrics = await service.getMetrics();
      expect(metrics).toContain('process_cpu');
      expect(metrics).toContain('nodejs_heap');
    });

    it('should include app label', async () => {
      service.recordHttpRequest('GET', '/api/test', 200, 0.01);
      const metrics = await service.getMetrics();
      expect(metrics).toContain('app="pasaj-backend"');
    });
  });

  describe('getContentType', () => {
    it('should return Prometheus content type', () => {
      const contentType = service.getContentType();
      expect(contentType).toContain('text/plain');
    });
  });

  describe('activeConnections gauge', () => {
    it('should track active connections', async () => {
      service.activeConnections.inc();
      service.activeConnections.inc();
      service.activeConnections.dec();

      const metrics = await service.getMetrics();
      expect(metrics).toContain('http_active_connections');
      // Should be 1 (2 inc - 1 dec)
      const lines = metrics.split('\n');
      const connLine = lines.find(
        (l) => l.startsWith('http_active_connections') && !l.startsWith('#'),
      );
      expect(connLine).toContain('1');
    });
  });

  describe('resetMetrics', () => {
    it('should reset all metrics', async () => {
      service.recordHttpRequest('GET', '/api/test', 200, 0.1);
      service.resetMetrics();

      const metrics = await service.getMetrics();
      // After reset, custom metrics should not have observations
      const lines = metrics.split('\n');
      const requestLines = lines.filter(
        (l) => l.startsWith('http_requests_total{') && !l.startsWith('#'),
      );
      expect(requestLines).toHaveLength(0);
    });
  });

  describe('1-minute granularity (Requirement 23.1)', () => {
    it('should use histogram buckets that allow 1-minute rate calculations', async () => {
      // Record multiple requests to populate histogram
      for (let i = 0; i < 10; i++) {
        service.recordHttpRequest('GET', '/api/products', 200, 0.1 * (i + 1));
      }

      const metrics = await service.getMetrics();
      // Verify histogram has bucket boundaries
      expect(metrics).toContain('http_request_duration_seconds_bucket');
      expect(metrics).toContain('le="0.005"');
      expect(metrics).toContain('le="0.5"');
      expect(metrics).toContain('le="1"');
      expect(metrics).toContain('le="2"');
      expect(metrics).toContain('le="+Inf"');
    });
  });

  describe('slow query threshold (Requirement 23.2)', () => {
    it('should count queries at exactly 1 second as slow', async () => {
      service.recordDbQuery('find', 'products', 1.0);

      const metrics = await service.getMetrics();
      const lines = metrics.split('\n');
      const slowLine = lines.find(
        (l) =>
          l.startsWith('db_slow_queries_total{') &&
          l.includes('operation="find"') &&
          l.includes('collection="products"'),
      );
      expect(slowLine).toBeDefined();
      expect(slowLine).toContain('1');
    });

    it('should not count queries below 1 second as slow', async () => {
      service.recordDbQuery('find', 'products', 0.999);

      const metrics = await service.getMetrics();
      const lines = metrics.split('\n');
      const slowLine = lines.find(
        (l) =>
          l.startsWith('db_slow_queries_total{') &&
          l.includes('operation="find"') &&
          l.includes('collection="products"'),
      );
      // Should either not exist or be 0
      if (slowLine) {
        const val = parseFloat(slowLine.split(' ').pop() || '0');
        expect(val).toBe(0);
      }
    });
  });
});
