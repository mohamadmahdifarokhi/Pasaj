/**
 * Task 16.4 – Notification Preferences
 * Tests: updateNotificationPreferences / getNotificationPreferences
 * Requirements: 24.9
 */

import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { AuthService } from './auth.service';
import { User } from '../schemas/user.schema';
import { EmailService } from './email.service';
import { JwtTokenService } from './jwt.service';
import { SessionService } from './session.service';
import { StorefrontsService } from '../storefronts/storefronts.service';

const MOCK_USER_ID = new Types.ObjectId().toString();

function makeUser(notifOverrides: any = {}) {
  return {
    _id: new Types.ObjectId(MOCK_USER_ID),
    email: 'user@example.com',
    username: 'testuser',
    settings: {
      language: 'fa',
      timezone: 'Asia/Tehran',
      notifications: {
        email: true,
        push: true,
        sms: false,
        ...notifOverrides,
      },
    },
    save: jest.fn().mockResolvedValue(undefined),
  };
}

describe('Notification Preferences (16.4 / Req 24.9)', () => {
  let service: AuthService;
  let userModel: any;

  beforeEach(async () => {
    userModel = {
      findOne: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getModelToken(User.name), useValue: userModel },
        { provide: EmailService, useValue: { sendConfirmationEmail: jest.fn(), sendPasswordResetEmail: jest.fn() } },
        { provide: JwtTokenService, useValue: { generateTokens: jest.fn(), refreshAccessToken: jest.fn() } },
        { provide: SessionService, useValue: { createSession: jest.fn(), deleteSession: jest.fn(), deleteAllUserSessions: jest.fn() } },
        { provide: StorefrontsService, useValue: { createDefaultStorefront: jest.fn() } },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('getNotificationPreferences', () => {
    it('should return current notification preferences', async () => {
      userModel.findById.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(makeUser()),
      });

      const prefs = await service.getNotificationPreferences(MOCK_USER_ID);

      expect(prefs.email).toBe(true);
      expect(prefs.push).toBe(true);
      expect(prefs.sms).toBe(false);
    });

    it('should throw NotFoundException when user not found', async () => {
      userModel.findById.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(null),
      });

      await expect(service.getNotificationPreferences(MOCK_USER_ID)).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateNotificationPreferences', () => {
    it('should update email preference to false', async () => {
      const user = makeUser({ email: true });
      userModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(user) });

      const result = await service.updateNotificationPreferences(MOCK_USER_ID, { email: false });

      expect(result.email).toBe(false);
      expect(result.push).toBe(true); // unchanged
      expect(result.sms).toBe(false);  // unchanged
      expect(user.save).toHaveBeenCalled();
    });

    it('should enable SMS notifications', async () => {
      const user = makeUser({ sms: false });
      userModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(user) });

      const result = await service.updateNotificationPreferences(MOCK_USER_ID, { sms: true });

      expect(result.sms).toBe(true);
      expect(result.email).toBe(true); // unchanged
    });

    it('should update all preferences at once', async () => {
      const user = makeUser();
      userModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(user) });

      const result = await service.updateNotificationPreferences(MOCK_USER_ID, {
        email: false,
        push: false,
        sms: true,
      });

      expect(result.email).toBe(false);
      expect(result.push).toBe(false);
      expect(result.sms).toBe(true);
    });

    it('should not change unspecified preferences', async () => {
      const user = makeUser({ email: true, push: false, sms: true });
      userModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(user) });

      const result = await service.updateNotificationPreferences(MOCK_USER_ID, { email: false });

      expect(result.email).toBe(false);
      expect(result.push).toBe(false); // was already false, unchanged
      expect(result.sms).toBe(true);   // was already true, unchanged
    });

    it('should throw NotFoundException when user not found', async () => {
      userModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });

      await expect(
        service.updateNotificationPreferences(MOCK_USER_ID, { email: false }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
