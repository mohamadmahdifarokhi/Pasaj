/**
 * Task 19.6 – Compliance Monitoring
 * Tests: ComplianceMonitorService metrics and SLA tracking
 * Requirements: 21.8, 21.10
 */

import { Test } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ComplianceMonitorService } from './compliance-monitor.service';
import { ModerationRecord } from '../schemas/moderation.schema';

function buildModerationModel(countValues: number[], reviewedItems: any[]) {
  let i = 0;
  return {
    countDocuments: jest.fn().mockImplementation(() => ({
      exec: jest.fn().mockResolvedValue(countValues[i++] ?? 0),
    })),
    find: jest.fn().mockReturnValue({
      select: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue(reviewedItems),
    }),
  };
}

async function createService(countValues: number[], reviewedItems: any[]) {
  const model = buildModerationModel(countValues, reviewedItems);
  const module = await Test.createTestingModule({
    providers: [
      ComplianceMonitorService,
      { provide: getModelToken(ModerationRecord.name), useValue: model },
    ],
  }).compile();
  return { service: module.get<ComplianceMonitorService>(ComplianceMonitorService), model };
}

describe('ComplianceMonitorService (19.6)', () => {
  const now = Date.now();
  const within24h = { createdAt: new Date(now - 2 * 3600_000), moderatedAt: new Date(now - 1000) };
  const outside24h = { createdAt: new Date(now - 30 * 3600_000), moderatedAt: new Date(now - 1000) };

  describe('getMetrics', () => {
    it('should return all required metric fields', async () => {
      const { service } = await createService([50, 15, 5, 20, 10, 2], [within24h, outside24h]);
      const metrics = await service.getMetrics();
      expect(metrics).toHaveProperty('totalFlagged');
      expect(metrics).toHaveProperty('pendingReview');
      expect(metrics).toHaveProperty('autoHidden');
      expect(metrics).toHaveProperty('removed');
      expect(metrics).toHaveProperty('approved');
      expect(metrics).toHaveProperty('appealed');
      expect(metrics).toHaveProperty('sla24hComplianceRate');
      expect(metrics).toHaveProperty('avgReviewTimeHours');
      expect(metrics).toHaveProperty('generatedAt');
    });

    it('should calculate SLA compliance rate (1 of 2 within 24h = 50%)', async () => {
      const { service } = await createService([50, 15, 5, 20, 10, 2], [within24h, outside24h]);
      const metrics = await service.getMetrics();
      expect(metrics.reviewedWithin24h).toBe(1);
      expect(metrics.sla24hComplianceRate).toBe(50);
    });

    it('should calculate average review time', async () => {
      const { service } = await createService([0, 0, 0, 0, 0, 0], [within24h, outside24h]);
      const metrics = await service.getMetrics();
      expect(metrics.avgReviewTimeHours).toBeGreaterThan(0);
    });

    it('should return 100% SLA rate when no reviewed items', async () => {
      const { service } = await createService([0, 0, 0, 0, 0, 0], []);
      const metrics = await service.getMetrics();
      expect(metrics.sla24hComplianceRate).toBe(100);
    });

    it('should include generatedAt timestamp', async () => {
      const { service } = await createService([0, 0, 0, 0, 0, 0], []);
      const metrics = await service.getMetrics();
      expect(metrics.generatedAt).toBeInstanceOf(Date);
    });
  });

  describe('getOverdueItems', () => {
    it('should return IDs of overdue items', async () => {
      const model = {
        countDocuments: jest.fn(),
        find: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnThis(),
          lean: jest.fn().mockResolvedValue([
            { _id: '507f1f77bcf86cd799439011' },
            { _id: '507f1f77bcf86cd799439012' },
          ]),
        }),
      };
      const module = await Test.createTestingModule({
        providers: [ComplianceMonitorService, { provide: getModelToken(ModerationRecord.name), useValue: model }],
      }).compile();
      const service = module.get<ComplianceMonitorService>(ComplianceMonitorService);
      const overdue = await service.getOverdueItems();
      expect(overdue).toHaveLength(2);
    });

    it('should return empty array when no overdue items', async () => {
      const model = {
        countDocuments: jest.fn(),
        find: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnThis(),
          lean: jest.fn().mockResolvedValue([]),
        }),
      };
      const module = await Test.createTestingModule({
        providers: [ComplianceMonitorService, { provide: getModelToken(ModerationRecord.name), useValue: model }],
      }).compile();
      const service = module.get<ComplianceMonitorService>(ComplianceMonitorService);
      const overdue = await service.getOverdueItems();
      expect(overdue).toHaveLength(0);
    });
  });

  describe('getComplianceSummary', () => {
    it('should return required fields', async () => {
      const { service } = await createService([0, 0, 0, 0, 0, 0], []);
      const summary = await service.getComplianceSummary();
      expect(summary).toHaveProperty('isCompliant');
      expect(summary).toHaveProperty('overdueCount');
      expect(summary).toHaveProperty('slaRate');
      expect(summary).toHaveProperty('message');
    });
  });

  describe('constants', () => {
    it('REVIEW_SLA_HOURS should be 24 (Requirement 21.8)', () => {
      expect(ComplianceMonitorService.REVIEW_SLA_HOURS).toBe(24);
    });
  });
});
