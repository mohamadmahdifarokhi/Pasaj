/**
 * Unit tests for AnalyticsService – tasks 14.1, 14.2, 14.4, 14.7, 14.8
 * Requirements: 9.1–9.7, 9.9
 */

import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { getQueueToken } from '@nestjs/bull';
import { AnalyticsService } from './analytics.service';
import { AnalyticsEvent } from '../schemas/analytics-event.schema';

const MOCK_USER_ID = '507f1f77bcf86cd799439011';
const MOCK_CONTENT_ID = '507f1f77bcf86cd799439012';

const baseMetadata = {
  ipAddress: '1.2.3.4',
  userAgent: 'Mozilla/5.0',
  device: 'desktop' as const,
};

describe('AnalyticsService', () => {
  let service: AnalyticsService;
  let mockModel: any;
  let mockQueue: any;

  beforeEach(async () => {
    mockModel = {
      create: jest.fn().mockResolvedValue({}),
      find: jest.fn().mockReturnValue({ sort: () => ({ limit: () => ({ lean: () => Promise.resolve([]) }) }) }),
      aggregate: jest.fn().mockResolvedValue([]),
    };
    mockQueue = {
      add: jest.fn().mockResolvedValue({ id: 'job-1' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsService,
        { provide: getModelToken(AnalyticsEvent.name), useValue: mockModel },
        { provide: getQueueToken('analytics-events'), useValue: mockQueue },
      ],
    }).compile();

    service = module.get<AnalyticsService>(AnalyticsService);
  });

  // ── Task 14.1: Event tracking ──────────────────────────────────────────────

  describe('track (14.1)', () => {
    it('should enqueue a view event', async () => {
      await service.track({
        type: 'view',
        userId: MOCK_USER_ID,
        contentId: MOCK_CONTENT_ID,
        sessionId: 'sess-1',
        metadata: baseMetadata,
      });

      expect(mockQueue.add).toHaveBeenCalledWith(
        'track',
        expect.objectContaining({ type: 'view', userId: MOCK_USER_ID }),
        expect.any(Object),
      );
    });

    it('should enqueue product_click event', async () => {
      await service.track({
        type: 'product_click',
        userId: MOCK_USER_ID,
        productId: '507f1f77bcf86cd799439013',
        sessionId: 'sess-2',
        metadata: baseMetadata,
      });

      expect(mockQueue.add).toHaveBeenCalledWith(
        'track',
        expect.objectContaining({ type: 'product_click' }),
        expect.any(Object),
      );
    });

    it('should enqueue share event', async () => {
      await service.track({
        type: 'share',
        userId: MOCK_USER_ID,
        sessionId: 'sess-3',
        metadata: baseMetadata,
      });

      expect(mockQueue.add).toHaveBeenCalledWith('track', expect.objectContaining({ type: 'share' }), expect.any(Object));
    });

    it('should enqueue save event', async () => {
      await service.track({
        type: 'save',
        userId: MOCK_USER_ID,
        sessionId: 'sess-4',
        metadata: baseMetadata,
      });

      expect(mockQueue.add).toHaveBeenCalledWith('track', expect.objectContaining({ type: 'save' }), expect.any(Object));
    });
  });

  describe('persistEvent (14.1)', () => {
    it('should create an event document in MongoDB', async () => {
      await service.persistEvent({
        type: 'view',
        userId: MOCK_USER_ID,
        contentId: MOCK_CONTENT_ID,
        sessionId: 'sess-5',
        metadata: baseMetadata,
      });

      expect(mockModel.create).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'view', sessionId: 'sess-5' }),
      );
    });
  });

  // ── Task 14.2: View tracking with metadata extraction ─────────────────────

  describe('extractMetadata (14.2)', () => {
    const makeReq = (overrides: any = {}) => ({
      headers: {
        'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X)',
        'referer': 'https://instagram.com/stories',
        ...overrides.headers,
      },
      socket: { remoteAddress: '10.0.0.1' },
      ...overrides,
    });

    it('should detect mobile device from user agent', () => {
      const meta = service.extractMetadata(makeReq() as any);
      expect(meta.device).toBe('mobile');
    });

    it('should detect desktop device', () => {
      const meta = service.extractMetadata(makeReq({
        headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      }) as any);
      expect(meta.device).toBe('desktop');
    });

    it('should detect tablet device', () => {
      const meta = service.extractMetadata(makeReq({
        headers: { 'user-agent': 'Mozilla/5.0 (iPad; CPU OS 15_0 like Mac OS X)' },
      }) as any);
      expect(meta.device).toBe('tablet');
    });

    it('should extract referrer', () => {
      const meta = service.extractMetadata(makeReq() as any);
      expect(meta.referrer).toBe('https://instagram.com/stories');
    });

    it('should extract IP from x-forwarded-for header', () => {
      const meta = service.extractMetadata(makeReq({
        headers: { 'x-forwarded-for': '5.6.7.8, 1.2.3.4', 'user-agent': 'Mozilla/5.0' },
      }) as any);
      expect(meta.ipAddress).toBe('5.6.7.8');
    });

    it('should detect Chrome browser', () => {
      const meta = service.extractMetadata(makeReq({
        headers: { 'user-agent': 'Mozilla/5.0 Chrome/100.0' },
      }) as any);
      expect(meta.browser).toBe('Chrome');
    });

    it('should detect Firefox browser', () => {
      const meta = service.extractMetadata(makeReq({
        headers: { 'user-agent': 'Mozilla/5.0 Firefox/100.0' },
      }) as any);
      expect(meta.browser).toBe('Firefox');
    });
  });

  // ── Task 14.4: Aggregation pipeline ───────────────────────────────────────

  describe('getSummary (14.4)', () => {
    it('should return zero metrics when no events', async () => {
      mockModel.aggregate.mockResolvedValue([]);
      const summary = await service.getSummary(MOCK_USER_ID);
      expect(summary.totalViews).toBe(0);
      expect(summary.uniqueViews).toBe(0);
      expect(summary.engagementRate).toBe(0);
    });

    it('should compute engagement rate correctly', async () => {
      mockModel.aggregate.mockResolvedValue([
        { _id: 'view', count: 100, uniqueSessions: Array.from({ length: 60 }, (_, i) => `s${i}`) },
        { _id: 'product_click', count: 20, uniqueSessions: Array.from({ length: 20 }, (_, i) => `s${i}`) },
        { _id: 'share', count: 5, uniqueSessions: ['s1', 's2', 's3', 's4', 's5'] },
      ]);

      const summary = await service.getSummary(MOCK_USER_ID);
      expect(summary.totalViews).toBe(100);
      expect(summary.productClicks).toBe(20);
      expect(summary.totalShares).toBe(5);
      // engagementRate = (20 + 5) / 100 = 0.25
      expect(summary.engagementRate).toBe(0.25);
    });
  });

  describe('getDailyStats (14.4)', () => {
    it('should return empty array when no events', async () => {
      mockModel.aggregate.mockResolvedValue([]);
      const stats = await service.getDailyStats(MOCK_USER_ID);
      expect(stats).toEqual([]);
    });

    it('should aggregate events by day', async () => {
      mockModel.aggregate.mockResolvedValue([
        { _id: { date: '2026-05-01', type: 'view' }, count: 50, uniqueSessions: Array.from({ length: 30 }, (_, i) => `s${i}`) },
        { _id: { date: '2026-05-01', type: 'click' }, count: 10, uniqueSessions: [] },
        { _id: { date: '2026-05-02', type: 'view' }, count: 70, uniqueSessions: Array.from({ length: 45 }, (_, i) => `s${i}`) },
      ]);

      const stats = await service.getDailyStats(MOCK_USER_ID);
      expect(stats).toHaveLength(2);
      expect(stats[0].date).toBe('2026-05-01');
      expect(stats[0].views).toBe(50);
      expect(stats[0].engagements).toBe(10);
      expect(stats[1].views).toBe(70);
    });
  });

  // ── Task 14.6: Content performance metrics ────────────────────────────────

  describe('getTopContent (14.6)', () => {
    it('should return empty array when no content events', async () => {
      mockModel.aggregate.mockResolvedValue([]);
      const top = await service.getTopContent(MOCK_USER_ID);
      expect(top).toEqual([]);
    });

    it('should calculate CTR correctly', async () => {
      mockModel.aggregate.mockResolvedValue([
        {
          _id: 'content-1',
          metrics: [
            { type: 'view', count: 200, uniqueCount: 120 },
            { type: 'product_click', count: 40, uniqueCount: 30 },
            { type: 'share', count: 5, uniqueCount: 5 },
          ],
        },
      ]);

      const top = await service.getTopContent(MOCK_USER_ID);
      expect(top[0].views).toBe(200);
      expect(top[0].productClicks).toBe(40);
      expect(top[0].ctr).toBe(0.2); // 40/200 = 0.2
    });
  });

  // ── Task 14.7: Traffic source analysis ────────────────────────────────────

  describe('getTrafficSources (14.7)', () => {
    it('should return empty array when no view events', async () => {
      mockModel.aggregate.mockResolvedValue([]);
      const sources = await service.getTrafficSources(MOCK_USER_ID);
      expect(sources).toEqual([]);
    });

    it('should return traffic sources with percentages', async () => {
      mockModel.aggregate.mockResolvedValue([
        { _id: 'instagram', count: 60 },
        { _id: 'direct', count: 30 },
        { _id: 'telegram', count: 10 },
      ]);

      const sources = await service.getTrafficSources(MOCK_USER_ID);
      const instagram = sources.find((s) => s.source === 'instagram');
      expect(instagram?.count).toBe(60);
      expect(instagram?.percentage).toBe(60); // 60/100 = 60%
    });
  });

  // ── Task 14.8: Geographic analytics ──────────────────────────────────────

  describe('getGeoDistribution (14.8)', () => {
    it('should return empty array when no geo data', async () => {
      mockModel.aggregate.mockResolvedValue([]);
      const geo = await service.getGeoDistribution(MOCK_USER_ID);
      expect(geo).toEqual([]);
    });

    it('should return country and city distribution', async () => {
      mockModel.aggregate.mockResolvedValue([
        { _id: { country: 'IR', city: 'Tehran' }, count: 500 },
        { _id: { country: 'IR', city: 'Isfahan' }, count: 100 },
        { _id: { country: 'DE', city: 'Berlin' }, count: 50 },
      ]);

      const geo = await service.getGeoDistribution(MOCK_USER_ID);
      expect(geo[0].country).toBe('IR');
      expect(geo[0].city).toBe('Tehran');
      expect(geo[0].count).toBe(500);
    });
  });

  // ── Task 13.10: CSV export ─────────────────────────────────────────────────

  describe('exportCsv (13.10)', () => {
    it('should return CSV with headers', async () => {
      mockModel.find.mockReturnValue({
        sort: () => ({
          limit: () => ({
            lean: () => Promise.resolve([]),
          }),
        }),
      });

      const csv = await service.exportCsv(MOCK_USER_ID, new Date('2026-01-01'), new Date('2026-05-31'));
      expect(csv).toContain('timestamp,type,contentId,productId,device,country,city,referrer');
    });

    it('should include event rows in CSV', async () => {
      const mockEvent = {
        timestamp: new Date('2026-05-01T10:00:00Z'),
        type: 'view',
        contentId: { toString: () => MOCK_CONTENT_ID },
        productId: null,
        metadata: { device: 'mobile', country: 'IR', city: 'Tehran', referrer: '' },
      };

      mockModel.find.mockReturnValue({
        sort: () => ({
          limit: () => ({
            lean: () => Promise.resolve([mockEvent]),
          }),
        }),
      });

      const csv = await service.exportCsv(MOCK_USER_ID, new Date('2026-01-01'), new Date('2026-05-31'));
      expect(csv).toContain('view');
      expect(csv).toContain('mobile');
      expect(csv).toContain('IR');
    });
  });
});
