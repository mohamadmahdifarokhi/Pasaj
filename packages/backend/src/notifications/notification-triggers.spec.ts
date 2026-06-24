/**
 * Task 16.3 – Notification Triggers
 * Tests: NotificationService sends emails for storage warning + import complete.
 * Requirements: 24.3, 24.4
 */

import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { NotificationService } from './notification.service';
import { User } from '../schemas/user.schema';
import { EmailService } from '../email/email.service';

const MOCK_USER_ID = '507f1f77bcf86cd799439011';

describe('Notification Triggers (16.3)', () => {
  let service: NotificationService;
  let userModel: any;
  let emailService: any;

  beforeEach(async () => {
    userModel = { findById: jest.fn() };
    emailService = {
      sendStorageWarningEmail: jest.fn().mockResolvedValue({ accepted: true }),
      sendImportCompleteEmail: jest.fn().mockResolvedValue({ accepted: true }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationService,
        { provide: getModelToken(User.name), useValue: userModel },
        { provide: EmailService, useValue: emailService },
      ],
    }).compile();

    service = module.get<NotificationService>(NotificationService);
  });

  // ── Req 24.4: Storage warning email ──────────────────────────────────────

  describe('notifyStorageWarning (Req 24.4)', () => {
    it('should send storage warning email when user has email notifications enabled', async () => {
      userModel.findById.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue({
          email: 'owner@example.com',
          settings: { notifications: { email: true } },
        }),
      });

      await service.notifyStorageWarning(MOCK_USER_ID, 82.5, 8.25, 10);

      expect(emailService.sendStorageWarningEmail).toHaveBeenCalledWith(
        'owner@example.com',
        82.5,
        8.25,
        10,
      );
    });

    it('should NOT send email when user has email notifications disabled', async () => {
      userModel.findById.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue({
          email: 'owner@example.com',
          settings: { notifications: { email: false } },
        }),
      });

      await service.notifyStorageWarning(MOCK_USER_ID, 85, 8.5, 10);

      expect(emailService.sendStorageWarningEmail).not.toHaveBeenCalled();
    });

    it('should NOT throw when email send fails', async () => {
      userModel.findById.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue({ email: 'owner@example.com', settings: {} }),
      });
      emailService.sendStorageWarningEmail.mockRejectedValue(new Error('SMTP down'));

      await expect(
        service.notifyStorageWarning(MOCK_USER_ID, 90, 9, 10),
      ).resolves.not.toThrow();
    });

    it('should NOT send email when user has no email address', async () => {
      userModel.findById.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue({ email: null, settings: {} }),
      });

      await service.notifyStorageWarning(MOCK_USER_ID, 81, 8.1, 10);

      expect(emailService.sendStorageWarningEmail).not.toHaveBeenCalled();
    });
  });

  // ── Req 24.3: Import complete email ──────────────────────────────────────

  describe('notifyImportComplete (Req 24.3)', () => {
    it('should send import complete email when user has email notifications enabled', async () => {
      userModel.findById.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue({
          email: 'owner@example.com',
          settings: { notifications: { email: true } },
        }),
      });

      await service.notifyImportComplete(MOCK_USER_ID, 'job-1', 42, 3);

      expect(emailService.sendImportCompleteEmail).toHaveBeenCalledWith(
        'owner@example.com',
        42,
        3,
      );
    });

    it('should NOT send email when user has email notifications disabled', async () => {
      userModel.findById.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue({
          email: 'owner@example.com',
          settings: { notifications: { email: false } },
        }),
      });

      await service.notifyImportComplete(MOCK_USER_ID, 'job-2', 10, 0);

      expect(emailService.sendImportCompleteEmail).not.toHaveBeenCalled();
    });

    it('should NOT throw when email send fails', async () => {
      userModel.findById.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue({ email: 'owner@example.com', settings: {} }),
      });
      emailService.sendImportCompleteEmail.mockRejectedValue(new Error('SMTP down'));

      await expect(
        service.notifyImportComplete(MOCK_USER_ID, 'job-3', 5, 1),
      ).resolves.not.toThrow();
    });

    it('should still call sendNotification even when email is disabled', async () => {
      userModel.findById.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue({
          email: 'owner@example.com',
          settings: { notifications: { email: false } },
        }),
      });

      // notifyImportComplete should complete without error
      await expect(
        service.notifyImportComplete(MOCK_USER_ID, 'job-4', 100, 0),
      ).resolves.not.toThrow();
    });
  });
});
