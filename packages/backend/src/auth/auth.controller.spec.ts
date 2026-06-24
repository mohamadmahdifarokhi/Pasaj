import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { VerificationService } from './verification.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { PasswordResetRequestDto } from './dto/password-reset-request.dto';
import { PasswordResetConfirmDto } from './dto/password-reset-confirm.dto';
import { UserDocument } from '../schemas/user.schema';
import { Response } from 'express';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: AuthService;

  const mockAuthService = {
    register: jest.fn(),
    login: jest.fn(),
    logout: jest.fn(),
    refreshToken: jest.fn(),
    requestPasswordReset: jest.fn(),
    confirmPasswordReset: jest.fn(),
  };

  const mockVerificationService = {
    initiateVerification: jest.fn(),
    checkVerificationCode: jest.fn(),
    uploadVerificationScreenshot: jest.fn(),
    getVerificationRequest: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: mockAuthService,
        },
        {
          provide: VerificationService,
          useValue: mockVerificationService,
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    authService = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('should register a new user and return user data without password', async () => {
      const registerDto: RegisterDto = {
        email: 'test@example.com',
        password: 'Test1234',
        phone: '09123456789',
        instagramHandle: 'testuser',
      };

      const mockUser = {
        _id: 'user123',
        email: 'test@example.com',
        username: 'test',
        phone: '09123456789',
        passwordHash: 'hashedpassword',
        profile: { displayName: 'test' },
        instagram: { username: 'testuser', verified: false },
        subscription: {
          plan: 'free' as const,
          status: 'active' as const,
          currentPeriodEnd: new Date(),
        },
        settings: {
          language: 'fa' as const,
          timezone: 'Asia/Tehran',
          notifications: { email: true, push: true, sms: false },
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockAuthService.register.mockResolvedValue(mockUser);

      const result = await controller.register(registerDto);

      expect(authService.register).toHaveBeenCalledWith(registerDto);
      expect(result).toBeDefined();
      expect(result.email).toBe('test@example.com');
      expect(result.username).toBe('test');
      expect(result).not.toHaveProperty('passwordHash');
    });
  });

  describe('login', () => {
    it('should login user and set cookies', async () => {
      const loginDto: LoginDto = {
        email: 'test@example.com',
        password: 'Test1234',
      };

      const mockUser = {
        _id: 'user123',
        email: 'test@example.com',
        username: 'test',
        profile: { displayName: 'test' },
        subscription: { plan: 'free', status: 'active' },
      } as UserDocument;

      const mockResult = {
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        sessionId: 'session-id',
      };

      mockAuthService.login.mockResolvedValue(mockResult);

      const mockResponse = {
        cookie: jest.fn(),
      } as unknown as Response;

      const mockRequest = {
        user: mockUser,
        ip: '127.0.0.1',
        socket: { remoteAddress: '127.0.0.1' },
        headers: { 'user-agent': 'test-agent' },
      } as any;

      const result = await controller.login(mockRequest, mockResponse, loginDto);

      expect(authService.login).toHaveBeenCalledWith(mockUser, '127.0.0.1', 'test-agent');
      expect(mockResponse.cookie).toHaveBeenCalledTimes(4); // access_token, refresh_token, session_id, csrf_token
      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('csrfToken');
      expect(result.user.email).toBe('test@example.com');
    });
  });

  describe('logout', () => {
    it('should clear cookies on logout', async () => {
      const mockResponse = {
        clearCookie: jest.fn(),
      } as unknown as Response;

      const mockRequest = {
        cookies: {
          session_id: 'test-session-id',
        },
      } as any;

      const result = await controller.logout(mockRequest, mockResponse);

      expect(authService.logout).toHaveBeenCalledWith('test-session-id');
      expect(mockResponse.clearCookie).toHaveBeenCalledWith('access_token');
      expect(mockResponse.clearCookie).toHaveBeenCalledWith('refresh_token');
      expect(mockResponse.clearCookie).toHaveBeenCalledWith('session_id');
      expect(mockResponse.clearCookie).toHaveBeenCalledWith('csrf_token');
      expect(result).toHaveProperty('message');
    });
  });

  describe('refresh', () => {
    it('should refresh access token', async () => {
      const mockRequest = {
        cookies: {
          refresh_token: 'valid-refresh-token',
        },
      } as any;

      const mockResponse = {
        cookie: jest.fn(),
      } as unknown as Response;

      mockAuthService.refreshToken.mockResolvedValue({ accessToken: 'new-access-token' });

      const result = await controller.refresh(mockRequest, mockResponse);

      expect(authService.refreshToken).toHaveBeenCalledWith('valid-refresh-token');
      expect(mockResponse.cookie).toHaveBeenCalledWith(
        'access_token',
        'new-access-token',
        expect.any(Object),
      );
      expect(result).toHaveProperty('message');
    });
  });

  describe('requestPasswordReset', () => {
    it('should request password reset and return success message', async () => {
      const passwordResetRequestDto: PasswordResetRequestDto = {
        email: 'test@example.com',
      };

      mockAuthService.requestPasswordReset.mockResolvedValue(undefined);

      const result = await controller.requestPasswordReset(passwordResetRequestDto);

      expect(authService.requestPasswordReset).toHaveBeenCalledWith('test@example.com');
      expect(result).toHaveProperty('message');
      expect(result.message).toContain('ایمیل');
    });

    it('should return same message for non-existent email (prevent enumeration)', async () => {
      const passwordResetRequestDto: PasswordResetRequestDto = {
        email: 'nonexistent@example.com',
      };

      mockAuthService.requestPasswordReset.mockResolvedValue(undefined);

      const result = await controller.requestPasswordReset(passwordResetRequestDto);

      expect(authService.requestPasswordReset).toHaveBeenCalledWith('nonexistent@example.com');
      expect(result).toHaveProperty('message');
      expect(result.message).toContain('ایمیل');
    });
  });

  describe('confirmPasswordReset', () => {
    it('should confirm password reset and return success message', async () => {
      const passwordResetConfirmDto: PasswordResetConfirmDto = {
        token: 'valid-reset-token',
        newPassword: 'NewPass123',
      };

      mockAuthService.confirmPasswordReset.mockResolvedValue(undefined);

      const result = await controller.confirmPasswordReset(passwordResetConfirmDto);

      expect(authService.confirmPasswordReset).toHaveBeenCalledWith(
        'valid-reset-token',
        'NewPass123',
      );
      expect(result).toHaveProperty('message');
      expect(result.message).toContain('رمز عبور');
    });
  });
});
