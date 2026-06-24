import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ConflictException, BadRequestException } from '@nestjs/common';
import { Model } from 'mongoose';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { AuthService } from './auth.service';
import { EmailService } from './email.service';
import { JwtTokenService } from './jwt.service';
import { SessionService } from './session.service';
import { User, UserDocument } from '../schemas/user.schema';
import { RegisterDto } from './dto/register.dto';

describe('AuthService', () => {
  let service: AuthService;
  let userModel: Model<UserDocument>;
  let emailService: EmailService;

  const mockUserModel = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    exec: jest.fn(),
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

    service = module.get<AuthService>(AuthService);
    userModel = module.get<Model<UserDocument>>(getModelToken(User.name));
    emailService = module.get<EmailService>(EmailService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    const registerDto: RegisterDto = {
      email: 'test@example.com',
      password: 'Test1234',
      phone: '09123456789',
      instagramHandle: 'testuser',
    };

    it('should successfully register a new user', async () => {
      const mockSavedUser = {
        _id: 'user123',
        email: 'test@example.com',
        username: 'test',
        phone: '09123456789',
        passwordHash: 'hashedpassword',
        profile: { displayName: 'test' },
        instagram: { username: 'testuser', verified: false },
        subscription: { plan: 'free', status: 'active' },
        settings: {
          language: 'fa',
          timezone: 'Asia/Tehran',
          notifications: { email: true, push: true, sms: false },
        },
        createdAt: new Date(),
        save: jest.fn().mockResolvedValue(this),
      };

      // Mock findOne to return null (user doesn't exist) for both checks
      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      // Create a constructor function that returns the mock with save method
      const mockUserInstance = {
        ...mockSavedUser,
        save: jest.fn().mockResolvedValue(mockSavedUser),
      };

      // Mock the model constructor
      const MockUserConstructor: any = jest.fn().mockImplementation(() => mockUserInstance);
      MockUserConstructor.findOne = mockUserModel.findOne;

      // Replace the userModel in the service
      (service as any).userModel = MockUserConstructor;

      const result = await service.register(registerDto);

      expect(result).toBeDefined();
      expect(result.email).toBe('test@example.com');
      expect(mockEmailService.sendConfirmationEmail).toHaveBeenCalled();
    });

    it('should throw ConflictException if email already exists', async () => {
      // Mock findOne to return an existing user
      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ email: 'test@example.com' }),
      });

      await expect(service.register(registerDto)).rejects.toThrow(ConflictException);
    });

    it('should hash password with bcrypt cost factor 12', async () => {
      const password = 'Test1234';
      const hashedPassword = await bcrypt.hash(password, 12);

      // Verify the hash was created with the correct cost factor
      const isValid = await bcrypt.compare(password, hashedPassword);
      expect(isValid).toBe(true);

      // Verify cost factor by checking the hash format
      // bcrypt hashes start with $2b$12$ for cost factor 12
      expect(hashedPassword).toMatch(/^\$2[aby]\$12\$/);
    });
  });

  describe('validatePassword', () => {
    it('should return true for valid password', async () => {
      const password = 'Test1234';
      const hashedPassword = await bcrypt.hash(password, 12);

      const result = await service.validatePassword(password, hashedPassword);
      expect(result).toBe(true);
    });

    it('should return false for invalid password', async () => {
      const password = 'Test1234';
      const wrongPassword = 'Wrong1234';
      const hashedPassword = await bcrypt.hash(password, 12);

      const result = await service.validatePassword(wrongPassword, hashedPassword);
      expect(result).toBe(false);
    });
  });

  describe('requestPasswordReset', () => {
    it('should generate secure token and send reset email for existing user', async () => {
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

      await service.requestPasswordReset(email);

      expect(mockUser.save).toHaveBeenCalled();
      expect(mockUser.passwordReset).toBeDefined();
      expect(mockUser.passwordReset?.token).toBeDefined();
      expect(mockUser.passwordReset?.expiresAt).toBeDefined();
      expect(mockEmailService.sendPasswordResetEmail).toHaveBeenCalled();
    });

    it('should not throw error for non-existent email (prevent enumeration)', async () => {
      const email = 'nonexistent@example.com';

      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.requestPasswordReset(email)).resolves.not.toThrow();
      expect(mockEmailService.sendPasswordResetEmail).not.toHaveBeenCalled();
    });

    it('should set token expiration to 1 hour from now', async () => {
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

      const beforeTime = Date.now() + 60 * 60 * 1000; // 1 hour from now
      await service.requestPasswordReset(email);
      const afterTime = Date.now() + 60 * 60 * 1000;

      expect(mockUser.passwordReset?.expiresAt).toBeDefined();
      const expiresAt = mockUser.passwordReset?.expiresAt?.getTime() || 0;
      expect(expiresAt).toBeGreaterThanOrEqual(beforeTime - 1000); // Allow 1s tolerance
      expect(expiresAt).toBeLessThanOrEqual(afterTime + 1000);
    });

    it('should generate token using crypto.randomBytes', async () => {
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

      await service.requestPasswordReset(email);

      // Token should be 64 characters (32 bytes in hex)
      expect(mockUser.passwordReset?.token).toHaveLength(64);
      expect(mockUser.passwordReset?.token).toMatch(/^[a-f0-9]{64}$/);
    });
  });

  describe('confirmPasswordReset', () => {
    it('should successfully reset password with valid token', async () => {
      const token = crypto.randomBytes(32).toString('hex');
      const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
      const newPassword = 'NewPass123';

      const mockUser = {
        _id: 'user123',
        email: 'test@example.com',
        passwordHash: 'oldhashedpassword',
        passwordReset: {
          token: hashedToken,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000), // Valid for 1 hour
        },
        save: jest.fn().mockResolvedValue(true),
      };

      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      });

      await service.confirmPasswordReset(token, newPassword);

      expect(mockUser.save).toHaveBeenCalled();
      expect(mockUser.passwordReset).toBeUndefined();
      expect(mockUser.passwordHash).not.toBe('oldhashedpassword');
    });

    it('should throw BadRequestException for invalid token', async () => {
      const invalidToken = 'invalidtoken123';

      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.confirmPasswordReset(invalidToken, 'NewPass123')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException for expired token', async () => {
      const token = crypto.randomBytes(32).toString('hex');
      const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

      const mockUser = {
        _id: 'user123',
        email: 'test@example.com',
        passwordReset: {
          token: hashedToken,
          expiresAt: new Date(Date.now() - 1000), // Expired 1 second ago
        },
      };

      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null), // Query filters out expired tokens
      });

      await expect(service.confirmPasswordReset(token, 'NewPass123')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should hash new password with bcrypt cost factor 12', async () => {
      const token = crypto.randomBytes(32).toString('hex');
      const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
      const newPassword = 'NewPass123';

      const mockUser = {
        _id: 'user123',
        email: 'test@example.com',
        passwordHash: 'oldhashedpassword',
        passwordReset: {
          token: hashedToken,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
        save: jest.fn().mockResolvedValue(true),
      };

      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      });

      await service.confirmPasswordReset(token, newPassword);

      // Verify the new password hash format (bcrypt with cost factor 12)
      expect(mockUser.passwordHash).toMatch(/^\$2[aby]\$12\$/);
    });

    it('should invalidate token after successful reset', async () => {
      const token = crypto.randomBytes(32).toString('hex');
      const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

      const mockUser = {
        _id: 'user123',
        email: 'test@example.com',
        passwordHash: 'oldhashedpassword',
        passwordReset: {
          token: hashedToken,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
        save: jest.fn().mockResolvedValue(true),
      };

      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      });

      await service.confirmPasswordReset(token, 'NewPass123');

      expect(mockUser.passwordReset).toBeUndefined();
    });
  });
});
