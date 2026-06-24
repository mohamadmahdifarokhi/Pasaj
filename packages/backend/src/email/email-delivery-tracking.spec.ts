/**
 * Task 16.5 – Email Delivery Tracking
 * Tests: delivery log records, failed delivery tracking, retry stats.
 * Requirements: 24.1
 */

import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { EmailService } from './email.service';

describe('Email Delivery Tracking (16.5)', () => {
  let service: EmailService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              EMAIL_PROVIDER: 'smtp',
              SMTP_HOST: 'localhost',
              SMTP_PORT: '25',
              EMAIL_FROM: 'test@pasaj.ir',
            }),
          ],
        }),
      ],
      providers: [EmailService],
    }).compile();

    service = module.get<EmailService>(EmailService);
  });

  describe('getDeliveryLog', () => {
    it('should return an array', () => {
      const log = service.getDeliveryLog();
      expect(Array.isArray(log)).toBe(true);
    });

    it('should record failed deliveries when SMTP is unreachable', async () => {
      await service.sendEmail({
        to: 'user@example.com',
        subject: 'Test',
        text: 'Hello',
      });

      const log = service.getDeliveryLog();
      expect(log.length).toBeGreaterThan(0);
    }, 30_000);
  });

  describe('getFailedDeliveries', () => {
    it('should return failed records when SMTP is unreachable', async () => {
      await service.sendEmail({
        to: 'user@example.com',
        subject: 'Fail Test',
        text: 'Hello',
      });

      const failed = service.getFailedDeliveries();
      expect(failed.length).toBeGreaterThan(0);
      expect(failed[0].accepted).toBe(false);
    }, 30_000);

    it('should include the recipient in failed records', async () => {
      await service.sendEmail({
        to: 'recipient@example.com',
        subject: 'Recipient Test',
        text: 'Hi',
      });

      const failed = service.getFailedDeliveries();
      expect(failed.some((r) => r.to === 'recipient@example.com')).toBe(true);
    }, 30_000);
  });

  describe('getDeliveryStats', () => {
    it('should return stats with correct shape', () => {
      const stats = service.getDeliveryStats();
      expect(stats).toHaveProperty('total');
      expect(stats).toHaveProperty('accepted');
      expect(stats).toHaveProperty('failed');
      expect(stats).toHaveProperty('successRate');
    });

    it('should start with total=0 before any sends', () => {
      const stats = service.getDeliveryStats();
      expect(stats.total).toBe(0);
      expect(stats.successRate).toBe(100);
    });

    it('should track failure counts after failed sends', async () => {
      await service.sendEmail({ to: 'a@test.com', subject: 'Stats Test', text: 'Hi' });
      const stats = service.getDeliveryStats();
      expect(stats.total).toBeGreaterThan(0);
      expect(stats.failed).toBeGreaterThan(0);
      expect(stats.failed).toBe(stats.total - stats.accepted);
    }, 30_000);

    it('successRate should be between 0 and 100', () => {
      const stats = service.getDeliveryStats();
      expect(stats.successRate).toBeGreaterThanOrEqual(0);
      expect(stats.successRate).toBeLessThanOrEqual(100);
    });
  });

  describe('delivery record structure', () => {
    it('each record should have required fields', async () => {
      await service.sendEmail({ to: 'x@test.com', subject: 'Record Test', text: 'Hi' });
      const log = service.getDeliveryLog();
      if (log.length > 0) {
        const record = log[0];
        expect(record).toHaveProperty('id');
        expect(record).toHaveProperty('to');
        expect(record).toHaveProperty('subject');
        expect(record).toHaveProperty('provider');
        expect(record).toHaveProperty('accepted');
        expect(record).toHaveProperty('attempts');
        expect(record).toHaveProperty('sentAt');
        expect(record.sentAt).toBeInstanceOf(Date);
      }
    }, 30_000);
  });
});
