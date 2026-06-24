import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AuthService } from './auth.service';
import { SessionService } from './session.service';
import { EmailService } from './email.service';
import { JwtTokenService } from './jwt.service';
import { RedisService } from '../redis/redis.service';
import { User, UserDocument } from '../schemas/user.schema';

/**
 * Integration test for session management functionality
 * Tests the complete flow: login -> session creation -> refresh -> logout
 *
 * Requirements tested:
 * - 19.7: Session management with 7 day expiration
 * - Session refresh on activity
 * - Logout with session cleanup
 */
describe('Session Management Integration', () => {
  let authService: AuthService;
  let sessionService: SessionService;
  let redisService: RedisService;
  let userModel: Model<UserDocument>;

  const mockUserModel = {
    findOne: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
  };

  const mockEmailService = {
    sendConfirmationEmail: jest.fn().mockResolvedValue(undefined),
    sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
  };

  const mockJwtTokenService = {
    generateTokens: jest.fn().mockResolvedValue({
      accessToken: 'mock-access-token',
      refreshToken: 'mock-refresh-token',
    }),
    verifyAccessToken: jest.fn(),
    verifyRefreshToken: jest.fn(),
    refreshAccessToken: jest.fn(),
  };

  const mockRedisService = {
    setJson: jest.fn().mockResolvedValue(undefined),
    getJson: jest.fn(),
    del: jest.fn().mockResolvedValue(1),
    exists: jest.fn(),
    keys: jest.fn().mockResolvedValue([]),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        SessionService,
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
          provide: RedisService,
          useValue: mockRedisService,
        },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
    sessionService = module.get<SessionService>(SessionService);
    redisService = module.get<RedisService>(RedisService);
    userModel = module.get<Model<UserDocument>>(getModelToken(User.name));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Complete session management flow', () => {
    it('should create session on login with 7-day TTL', async () => {
      const mockUser = {
        _id: 'user123',
        email: 'test@example.com',
        username: 'testuser',
        passwordHash: 'hashed-password',
      } as UserDocument;

      const ipAddress = '127.0.0.1';
      const userAgent = 'Mozilla/5.0';

      const result = await authService.login(mockUser, ipAddress, userAgent);

      // Verify session was created
      expect(result.sessionId).toBeDefined();
      expect(result.sessionId).toHaveLength(64); // 32 bytes = 64 hex chars
      expect(result.accessToken).toBe('mock-access-token');
      expect(result.refreshToken).toBe('mock-refresh-token');

      // Verify Redis was called with correct TTL (7 days = 604800 seconds)
      expect(mockRedisService.setJson).toHaveBeenCalledWith(
        expect.stringContaining('session:'),
        expect.objectContaining({
          userId: 'user123',
          email: 'test@example.com',
          username: 'testuser',
          ipAddress,
          userAgent,
          createdAt: expect.any(Date),
          lastActivityAt: expect.any(Date),
        }),
        604800, // 7 days in seconds
      );
    });

    it('should refresh session on activity', async () => {
      const sessionId = 'test-session-id';
      const sessionData = {
        userId: 'user123',
        email: 'test@example.com',
        username: 'testuser',
        ipAddress: '127.0.0.1',
        userAgent: 'Mozilla/5.0',
        createdAt: new Date('2024-01-01'),
        lastActivityAt: new Date('2024-01-01'),
      };

      mockRedisService.getJson.mockResolvedValue(sessionData);

      const result = await sessionService.refreshSession(sessionId);

      expect(result).toBe(true);
      expect(mockRedisService.setJson).toHaveBeenCalledWith(
        expect.stringContaining('session:'),
        expect.objectContaining({
          ...sessionData,
          lastActivityAt: expect.any(Date),
        }),
        604800, // 7 days TTL
      );

      // Verify lastActivityAt was updated (should be more recent than 2024-01-01)
      const updatedSession = mockRedisService.setJson.mock.calls[0][1];
      expect(updatedSession.lastActivityAt.getTime()).toBeGreaterThanOrEqual(
        sessionData.lastActivityAt.getTime(),
      );
    });

    it('should delete session on logout', async () => {
      const sessionId = 'test-session-id';

      await authService.logout(sessionId);

      expect(mockRedisService.del).toHaveBeenCalledWith(expect.stringContaining('session:'));
    });

    it('should delete all user sessions on logout-all', async () => {
      const userId = 'user123';
      const sessionKeys = [
        'session:session1',
        'session:session2',
        'session:session3',
      ];

      mockRedisService.keys.mockResolvedValue(sessionKeys);
      mockRedisService.getJson
        .mockResolvedValueOnce({ userId: 'user123', email: 'test@example.com' })
        .mockResolvedValueOnce({ userId: 'user456', email: 'other@example.com' })
        .mockResolvedValueOnce({ userId: 'user123', email: 'test2@example.com' });

      const deletedCount = await authService.logoutAllSessions(userId);

      expect(deletedCount).toBe(2);
      expect(mockRedisService.del).toHaveBeenCalledTimes(2);
    });

    it('should validate active session', async () => {
      const sessionId = 'valid-session-id';
      mockRedisService.exists.mockResolvedValue(true);

      const isValid = await sessionService.validateSession(sessionId);

      expect(isValid).toBe(true);
      expect(mockRedisService.exists).toHaveBeenCalledWith(
        expect.stringContaining('session:'),
      );
    });

    it('should reject invalid session', async () => {
      const sessionId = 'invalid-session-id';
      mockRedisService.exists.mockResolvedValue(false);

      const isValid = await sessionService.validateSession(sessionId);

      expect(isValid).toBe(false);
    });

    it('should get all user sessions', async () => {
      const userId = 'user123';
      const sessionKeys = ['session:session1', 'session:session2'];

      const session1 = {
        userId: 'user123',
        email: 'test@example.com',
        username: 'testuser',
        ipAddress: '127.0.0.1',
        userAgent: 'Mozilla/5.0',
        createdAt: new Date(),
        lastActivityAt: new Date(),
      };

      const session2 = {
        userId: 'user123',
        email: 'test@example.com',
        username: 'testuser',
        ipAddress: '192.168.1.1',
        userAgent: 'Chrome/90.0',
        createdAt: new Date(),
        lastActivityAt: new Date(),
      };

      mockRedisService.keys.mockResolvedValue(sessionKeys);
      mockRedisService.getJson
        .mockResolvedValueOnce(session1)
        .mockResolvedValueOnce(session2);

      const sessions = await sessionService.getUserSessions(userId);

      expect(sessions).toHaveLength(2);
      expect(sessions).toContainEqual(session1);
      expect(sessions).toContainEqual(session2);
    });

    it('should enforce 7-day session expiration (Requirement 19.7)', async () => {
      const mockUser = {
        _id: 'user123',
        email: 'test@example.com',
        username: 'testuser',
      } as UserDocument;

      const ipAddress = '127.0.0.1';
      const userAgent = 'Mozilla/5.0';

      await authService.login(mockUser, ipAddress, userAgent);

      // Verify TTL is exactly 7 days (604800 seconds)
      const setJsonCall = mockRedisService.setJson.mock.calls[0];
      const ttl = setJsonCall[2];

      expect(ttl).toBe(604800); // 7 days in seconds
      expect(ttl).toBe(7 * 24 * 60 * 60);
    });
  });

  describe('Session data integrity', () => {
    it('should store complete session data', async () => {
      const mockUser = {
        _id: 'user123',
        email: 'test@example.com',
        username: 'testuser',
      } as UserDocument;

      const ipAddress = '192.168.1.100';
      const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)';

      await authService.login(mockUser, ipAddress, userAgent);

      const sessionData = mockRedisService.setJson.mock.calls[0][1];

      expect(sessionData).toMatchObject({
        userId: 'user123',
        email: 'test@example.com',
        username: 'testuser',
        ipAddress: '192.168.1.100',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      });

      expect(sessionData.createdAt).toBeInstanceOf(Date);
      expect(sessionData.lastActivityAt).toBeInstanceOf(Date);
    });

    it('should track session activity timestamps', async () => {
      const sessionId = 'test-session-id';
      const oldTimestamp = new Date('2024-01-01T00:00:00Z');

      const sessionData = {
        userId: 'user123',
        email: 'test@example.com',
        username: 'testuser',
        ipAddress: '127.0.0.1',
        userAgent: 'Mozilla/5.0',
        createdAt: oldTimestamp,
        lastActivityAt: oldTimestamp,
      };

      mockRedisService.getJson.mockResolvedValue(sessionData);

      // Wait a bit to ensure timestamp difference
      await new Promise((resolve) => setTimeout(resolve, 10));

      await sessionService.refreshSession(sessionId);

      const updatedSession = mockRedisService.setJson.mock.calls[0][1];

      // createdAt should remain unchanged
      expect(updatedSession.createdAt).toEqual(oldTimestamp);

      // lastActivityAt should be updated
      expect(updatedSession.lastActivityAt.getTime()).toBeGreaterThan(
        oldTimestamp.getTime(),
      );
    });
  });
});

