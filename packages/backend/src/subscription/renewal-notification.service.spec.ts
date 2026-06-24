/**
 * Task 16.3 – Subscription Renewal Email Notifications
 * Tests: RenewalNotificationService
 * Requirements: 24.6
 */

import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { RenewalNotificationService } from './renewal-notification.service';
import { Subscription } from '../schemas/subscription.schema';
import { User } from '../schemas/user.schema';
import { EmailService } from '../email/email.service';
import { RedisService } from '../redis/redis.service';

const PLAN_PRICES: Record<string, number> = {
  starter: 5_000_000,
  growth: 12_000_000,
  enterprise: 30_000_000,
};

function makeSubscription(daysUntilRenewal: number, plan = 'starter', overrides: any = {}) {
  const renewalDate = new Date(Date.now() + daysUntilRenewal * 24 * 60 * 60 * 1000);
  return {
    _id: new Types.ObjectId(),
    userId: new Types.ObjectId(),
    plan,
    status: 'active',
    autoRenew: true,
    currentPeriodEnd: renewalDate,
    ...overrides,
  };
}

describe('RenewalNotificationService (16.3 / Req 24.6)', () => {
  let service: RenewalNotificationService;
  let subscriptionModel: any;
  let userModel: any;
  let emailService: any;
  let redisService: any;

  beforeEach(async () => {
    subscriptionModel = {
      find: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue([]),
      }),
    };
    userModel = { findById: jest.fn() };
    emailService = { sendSubscriptionRenewalEmail: jest.fn().mockResolvedValue({ accepted: true }) };
    redisService = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue('OK'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RenewalNotificationService,
        { provide: getModelToken(Subscription.name), useValue: subscriptionModel },
        { provide: getModelToken(User.name), useValue: userModel },
        { provide: EmailService, useValue: emailService },
        { provide: RedisService, useValue: redisService },
      ],
    }).compile();

    service = module.get<RenewalNotificationService>(RenewalNotificationService);
  });

  describe('notifyUpcomingRenewals', () => {
    it('should send renewal emails for subscriptions renewing within 7 days', async () => {
      const sub = makeSubscription(5); // 5 days from now
      subscriptionModel.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([sub]) });
      userModel.findById.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue({ email: 'user@example.com', settings: { notifications: { email: true } } }),
      });

      const result = await service.notifyUpcomingRenewals();

      expect(result.notified).toBe(1);
      expect(emailService.sendSubscriptionRenewalEmail).toHaveBeenCalledWith(
        'user@example.com',
        expect.any(String), // planName
        expect.any(String), // renewalDate
        PLAN_PRICES['starter'],
      );
    });

    it('should skip users with email notifications disabled', async () => {
      const sub = makeSubscription(3);
      subscriptionModel.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([sub]) });
      userModel.findById.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue({
          email: 'user@example.com',
          settings: { notifications: { email: false } },
        }),
      });

      const result = await service.notifyUpcomingRenewals();

      expect(result.skipped).toBe(1);
      expect(emailService.sendSubscriptionRenewalEmail).not.toHaveBeenCalled();
    });

    it('should skip already-notified users (Redis cache hit)', async () => {
      const sub = makeSubscription(3);
      subscriptionModel.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([sub]) });
      redisService.get.mockResolvedValue('1'); // already notified

      const result = await service.notifyUpcomingRenewals();

      expect(result.skipped).toBe(1);
      expect(emailService.sendSubscriptionRenewalEmail).not.toHaveBeenCalled();
    });

    it('should handle email send failures without throwing', async () => {
      const sub = makeSubscription(3);
      subscriptionModel.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([sub]) });
      userModel.findById.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue({ email: 'user@example.com', settings: {} }),
      });
      emailService.sendSubscriptionRenewalEmail.mockRejectedValue(new Error('SMTP down'));

      const result = await service.notifyUpcomingRenewals();

      expect(result.errors).toBe(1);
    });

    it('should cache notification to avoid duplicate sends', async () => {
      const sub = makeSubscription(3);
      subscriptionModel.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([sub]) });
      userModel.findById.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue({ email: 'user@example.com', settings: {} }),
      });

      await service.notifyUpcomingRenewals();

      expect(redisService.set).toHaveBeenCalledWith(
        expect.stringContaining('renewal_notif:'),
        '1',
        24 * 60 * 60,
      );
    });

    it('should return stats: checked=N, notified=M', async () => {
      subscriptionModel.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([makeSubscription(2), makeSubscription(5)]) });
      userModel.findById.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue({ email: 'user@example.com', settings: {} }),
      });

      const result = await service.notifyUpcomingRenewals();

      expect(result.checked).toBe(2);
      expect(result.notified).toBe(2);
      expect(result.errors).toBe(0);
    });

    it('should send correct plan price for each tier', async () => {
      for (const [plan, price] of Object.entries(PLAN_PRICES)) {
        const sub = makeSubscription(4, plan);
        subscriptionModel.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([sub]) });
        userModel.findById.mockReturnValue({
          select: jest.fn().mockReturnThis(),
          lean: jest.fn().mockResolvedValue({ email: 'u@test.com', settings: {} }),
        });
        emailService.sendSubscriptionRenewalEmail.mockClear();

        await service.notifyUpcomingRenewals();

        expect(emailService.sendSubscriptionRenewalEmail).toHaveBeenCalledWith(
          'u@test.com',
          expect.any(String),
          expect.any(String),
          price,
        );
      }
    });
  });
});
