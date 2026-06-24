/**
 * Task 13.9 – Build search analytics
 * Tests: track search queries and clicks, popular terms, zero-result queries.
 * Requirements: 7.2
 */

import { SearchAnalyticsService } from './search-analytics.service';

describe('SearchAnalyticsService', () => {
  let service: SearchAnalyticsService;

  beforeEach(() => {
    service = new SearchAnalyticsService();
  });

  describe('recordSearch', () => {
    it('should record a search event without throwing', async () => {
      await expect(
        service.recordSearch({ query: 'کتاب', type: 'all', totalHits: 5, processingTimeMs: 30 }),
      ).resolves.not.toThrow();
    });
  });

  describe('recordClick', () => {
    it('should record a click event without throwing', async () => {
      await expect(
        service.recordClick({ query: 'کتاب', resultId: 'r-1', resultType: 'content', position: 0 }),
      ).resolves.not.toThrow();
    });
  });

  describe('getAnalytics', () => {
    it('should return empty analytics when there are no events', async () => {
      const analytics = await service.getAnalytics(7);
      expect(analytics.totalSearches).toBe(0);
      expect(analytics.topQueries).toHaveLength(0);
      expect(analytics.zeroResultQueries).toHaveLength(0);
      expect(analytics.clickThroughRate).toBe(0);
    });

    it('should count searches for each query', async () => {
      await service.recordSearch({ query: 'محصول', type: 'all', totalHits: 3, processingTimeMs: 25 });
      await service.recordSearch({ query: 'محصول', type: 'all', totalHits: 4, processingTimeMs: 20 });
      await service.recordSearch({ query: 'کتاب', type: 'content', totalHits: 1, processingTimeMs: 15 });

      const analytics = await service.getAnalytics(7);
      expect(analytics.totalSearches).toBe(3);

      const topQuery = analytics.topQueries.find((q) => q.query === 'محصول');
      expect(topQuery).toBeDefined();
      expect(topQuery?.count).toBe(2);
    });

    it('should identify zero-result queries', async () => {
      await service.recordSearch({ query: 'چیزنامعلوم', type: 'all', totalHits: 0, processingTimeMs: 10 });
      await service.recordSearch({ query: 'چیزنامعلوم', type: 'all', totalHits: 0, processingTimeMs: 12 });
      await service.recordSearch({ query: 'کتاب', type: 'all', totalHits: 5, processingTimeMs: 18 });

      const analytics = await service.getAnalytics(7);
      const zeroQuery = analytics.zeroResultQueries.find((q) => q.query === 'چیزنامعلوم');
      expect(zeroQuery).toBeDefined();
      expect(zeroQuery?.count).toBe(2);
      expect(analytics.zeroResultQueries.find((q) => q.query === 'کتاب')).toBeUndefined();
    });

    it('should calculate click-through rate correctly', async () => {
      await service.recordSearch({ query: 'کتاب', type: 'all', totalHits: 3, processingTimeMs: 10 });
      await service.recordSearch({ query: 'محصول', type: 'all', totalHits: 2, processingTimeMs: 10 });
      // Only click for 'کتاب'
      await service.recordClick({ query: 'کتاب', resultId: 'r-1', resultType: 'content', position: 0 });

      const analytics = await service.getAnalytics(7);
      // 1 out of 2 distinct queries had a click → CTR = 0.5
      expect(analytics.clickThroughRate).toBe(0.5);
    });

    it('should track top clicked results', async () => {
      await service.recordClick({ query: 'کتاب', resultId: 'r-1', resultType: 'content', position: 0 });
      await service.recordClick({ query: 'کتاب', resultId: 'r-1', resultType: 'content', position: 0 });
      await service.recordClick({ query: 'کتاب', resultId: 'r-2', resultType: 'product', position: 1 });

      const analytics = await service.getAnalytics(7);
      const top = analytics.topClickedResults[0];
      expect(top.resultId).toBe('r-1');
      expect(top.count).toBe(2);
    });

    it('should calculate average processing time', async () => {
      await service.recordSearch({ query: 'a', type: 'all', totalHits: 1, processingTimeMs: 100 });
      await service.recordSearch({ query: 'b', type: 'all', totalHits: 1, processingTimeMs: 200 });

      const analytics = await service.getAnalytics(7);
      expect(analytics.avgProcessingTimeMs).toBe(150);
    });

    it('should include period metadata in response', async () => {
      const analytics = await service.getAnalytics(30);
      expect(analytics.period.days).toBe(30);
      expect(analytics.period.from).toBeInstanceOf(Date);
      expect(analytics.period.to).toBeInstanceOf(Date);
    });

    it('should only include events within the requested time window', async () => {
      // Record a search now – will be within any window
      await service.recordSearch({ query: 'recent', type: 'all', totalHits: 2, processingTimeMs: 10 });

      // Manually inject an old event to simulate an out-of-window search
      const service_ = service as any;
      service_.searchEvents.push({
        query: 'ancient',
        type: 'all',
        totalHits: 5,
        processingTimeMs: 20,
        // 100 days ago
        timestamp: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000),
      });

      const analytics = await service.getAnalytics(7);
      expect(analytics.topQueries.find((q) => q.query === 'ancient')).toBeUndefined();
      expect(analytics.topQueries.find((q) => q.query === 'recent')).toBeDefined();
    });
  });
});
