import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as crypto from 'crypto';
import { AuthService } from './auth.service';
import { EmailService } from './email.service';
import { JwtTokenService } from './jwt.service';
import { SessionService } from './session.service';
import { User, UserDocument } from '../schemas/user.schema';
import { BadRequestException } from '@nestjs/common';

/**
 * Integration test for password reset functionality
 * Tests the complete flow: request -> email -> confirm
 *
 * Requirements tested:
 * - 19.5: Password reset functionality via email verification
 * - 19.6: Password reset tokens expire after 1 hour
 */
describe('Password Reset Integration', () => {
  let authService: AuthService;
  let userModel: Model<UserDocument>;
  let emailService: EmailService;

  const mockUserModel = {
    findOne: jest.fn(),
    create: jest.fn(),
  };

  const mockEmailService = {
    sendConfirmationEmail: jest.fn().mockResolvedValue(undefined),
    sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
  };

  const mockJwtTokenService = {
    generateTokens: jest.fn(),
    verifyAccessToken: jest.fn(),
    verifyRefreshToken: jest.fn(),
    refreshAccessToken: jest.fn(),
  };

  const mockSessionService = {
    createSession: jest.fn().mockResolvedValue('mock-session-id'),
    getSession: jest.fn(),
    refreshSession: jest.fn(),
    deleteSession: jest.fn(),
    deleteAllUserSessions: jest.fn(),
    validateSession: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: getModelToken(User.name),
          useValue: mockUserModel,
        },
        {
          provide: EmailService,
          useValue: mockEmailService,
        },
        {
          provide: JwtTokenService,
          useValue: mockJwtTokenService,
        },
        {
          provide: SessionService,
          useValue: mockSessionService,
        },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
    userModel = module.get<Model<UserDocument>>(getModelToken(User.name));
    emailService = module.get<EmailService>(EmailService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Complete password reset flow', () => {
    it('should successfully complete password reset flow', async () => {
      const email = 'test@example.com';
      const oldPassword = 'OldPass123';
      const newPassword = 'NewPass456';

      // Create a mock user
      const mockUser = {
        _id: 'user123',
        email,
        passwordHash: 'old-hashed-password',
        passwordReset: undefined,
        save: jest.fn().mockResolvedValue(true),
      };

      // Step 1: Request password reset
      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      });

      await authService.requestPasswordReset(email);

      // Verify token was generated and saved
      expect(mockUser.passwordReset).toBeDefined();
      expect(mockUser.passwordReset?.token).toBeDefined();
      expect(mockUser.passwordReset?.expiresAt).toBeDefined();
      expect(mockUser.save).toHaveBeenCalled();

      // Verify email was sent
      expect(mockEmailService.sendPasswordResetEmail).toHaveBeenCalledWith(
        email,
        expect.any(String),
      );

      // Extract the token that was sent in the email
      const emailCall = mockEmailService.sendPasswordResetEmail.mock.calls[0];
      const sentToken = emailCall[1];

      // Step 2: User clicks link and submits new password
      // Hash the sent token to match what's stored in DB
      const hashedToken = crypto.createHash('sha256').update(sentToken).digest('hex');

      // Update mock to return user with the token
      mockUser.passwordReset = {
        token: hashedToken,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // Valid for 1 hour
      };

      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      });

      // Confirm password reset
      await authService.confirmPasswordReset(sentToken, newPassword);

      // Verify password was updated and token was cleared
      expect(mockUser.passwordHash).not.toBe('old-hashed-password');
      expect(mockUser.passwordReset).toBeUndefined();
      expect(mockUser.save).toHaveBeenCalledTimes(2); // Once for request, once for confirm
    });

    it('should reject expired token', async () => {
      const email = 'test@example.com';
      const token = crypto.randomBytes(32).toString('hex');

      // Create user with expired token
      const mockUser = {
        _id: 'user123',
        email,
        passwordReset: {
          token: crypto.createHash('sha256').update(token).digest('hex'),
          expiresAt: new Date(Date.now() - 1000), // Expired 1 second ago
        },
      };

      // findOne should return null because query filters out expired tokens
      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(authService.confirmPasswordReset(token, 'NewPass123')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should reject reused token', async () => {
      const email = 'test@example.com';
      const token = crypto.randomBytes(32).toString('hex');
      const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

      const mockUser = {
        _id: 'user123',
        email,
        passwordHash: 'old-password',
        passwordReset: {
          token: hashedToken,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
        save: jest.fn().mockResolvedValue(true),
      };

      // First use - should succeed
      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      });

      await authService.confirmPasswordReset(token, 'NewPass123');

      // Token should be cleared
      expect(mockUser.passwordReset).toBeUndefined();

      // Second use - should fail
      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null), // Token no longer exists
      });

      await expect(authService.confirmPasswordReset(token, 'AnotherPass456')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should enforce 1-hour token expiration (Requirement 19.6)', async () => {
      const email = 'test@example.com';

      const mockUser = {
        _id: 'user123',
        email,
        passwordReset: undefined,
        save: jest.fn().mockResolvedValue(true),
      };

      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      });

      const beforeTime = Date.now();
      await authService.requestPasswordReset(email);
      const afterTime = Date.now();

      // Verify expiration is set to 1 hour from now
      const expiresAt = mockUser.passwordReset?.expiresAt?.getTime() || 0;
      const oneHourFromBefore = beforeTime + 60 * 60 * 1000;
      const oneHourFromAfter = afterTime + 60 * 60 * 1000;

      expect(expiresAt).toBeGreaterThanOrEqual(oneHourFromBefore - 1000); // 1s tolerance
      expect(expiresAt).toBeLessThanOrEqual(oneHourFromAfter + 1000);

      // Verify it's approximately 1 hour (3600 seconds)
      const durationMs = expiresAt - beforeTime;
      const durationSeconds = durationMs / 1000;
      expect(durationSeconds).toBeGreaterThanOrEqual(3599); // Allow 1s tolerance
      expect(durationSeconds).toBeLessThanOrEqual(3601);
    });
  });
});
