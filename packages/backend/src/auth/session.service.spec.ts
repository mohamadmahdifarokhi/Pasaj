import { Test, TestingModule } from '@nestjs/testing';
import { SessionService } from './session.service';
import { RedisService, REDIS_KEY_PATTERNS, REDIS_TTL } from '../redis/redis.service';

describe('SessionService', () => {
  let service: SessionService;
  let redisService: jest.Mocked<RedisService>;

  beforeEach(async () => {
    const mockRedisService = {
      setJson: jest.fn(),
      getJson: jest.fn(),
      del: jest.fn(),
      exists: jest.fn(),
      keys: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SessionService,
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
      ],
    }).compile();

    service = module.get<SessionService>(SessionService);
    redisService = module.get(RedisService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('generateSessionId', () => {
    it('should generate a unique session ID', () => {
      const sessionId1 = service.generateSessionId();
      const sessionId2 = service.generateSessionId();

      expect(sessionId1).toBeDefined();
      expect(sessionId2).toBeDefined();
      expect(sessionId1).not.toBe(sessionId2);
      expect(sessionId1).toHaveLength(64); // 32 bytes = 64 hex characters
    });
  });

  describe('createSession', () => {
    it('should create a session with 7-day TTL', async () => {
      const userId = 'user123';
      const email = 'test@example.com';
      const username = 'testuser';
      const ipAddress = '127.0.0.1';
      const userAgent = 'Mozilla/5.0';

      const sessionId = await service.createSession(userId, email, username, ipAddress, userAgent);

      expect(sessionId).toBeDefined();
      expect(sessionId).toHaveLength(64);
      expect(redisService.setJson).toHaveBeenCalledWith(
        REDIS_KEY_PATTERNS.SESSION(sessionId),
        expect.objectContaining({
          userId,
          email,
          username,
          ipAddress,
          userAgent,
          createdAt: expect.any(Date),
          lastActivityAt: expect.any(Date),
        }),
        REDIS_TTL.SESSION,
      );
    });
  });

  describe('getSession', () => {
    it('should retrieve session data', async () => {
      const sessionId = 'test-session-id';
      const sessionData = {
        userId: 'user123',
        email: 'test@example.com',
        username: 'testuser',
        ipAddress: '127.0.0.1',
        userAgent: 'Mozilla/5.0',
        createdAt: new Date(),
        lastActivityAt: new Date(),
      };

      redisService.getJson.mockResolvedValue(sessionData);

      const result = await service.getSession(sessionId);

      expect(result).toEqual(sessionData);
      expect(redisService.getJson).toHaveBeenCalledWith(REDIS_KEY_PATTERNS.SESSION(sessionId));
    });

    it('should return null for non-existent session', async () => {
      const sessionId = 'non-existent-session';
      redisService.getJson.mockResolvedValue(null);

      const result = await service.getSession(sessionId);

      expect(result).toBeNull();
    });
  });

  describe('refreshSession', () => {
    it('should refresh session TTL and update last activity', async () => {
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

      redisService.getJson.mockResolvedValue(sessionData);

      const result = await service.refreshSession(sessionId);

      expect(result).toBe(true);
      expect(redisService.setJson).toHaveBeenCalledWith(
        REDIS_KEY_PATTERNS.SESSION(sessionId),
        expect.objectContaining({
          ...sessionData,
          lastActivityAt: expect.any(Date),
        }),
        REDIS_TTL.SESSION,
      );
    });

    it('should return false for non-existent session', async () => {
      const sessionId = 'non-existent-session';
      redisService.getJson.mockResolvedValue(null);

      const result = await service.refreshSession(sessionId);

      expect(result).toBe(false);
      expect(redisService.setJson).not.toHaveBeenCalled();
    });
  });

  describe('deleteSession', () => {
    it('should delete session from Redis', async () => {
      const sessionId = 'test-session-id';

      await service.deleteSession(sessionId);

      expect(redisService.del).toHaveBeenCalledWith(REDIS_KEY_PATTERNS.SESSION(sessionId));
    });
  });

  describe('deleteAllUserSessions', () => {
    it('should delete all sessions for a user', async () => {
      const userId = 'user123';
      const sessionKeys = [
        REDIS_KEY_PATTERNS.SESSION('session1'),
        REDIS_KEY_PATTERNS.SESSION('session2'),
        REDIS_KEY_PATTERNS.SESSION('session3'),
      ];

      redisService.keys.mockResolvedValue(sessionKeys);
      redisService.getJson
        .mockResolvedValueOnce({ userId: 'user123', email: 'test@example.com' })
        .mockResolvedValueOnce({ userId: 'user456', email: 'other@example.com' })
        .mockResolvedValueOnce({ userId: 'user123', email: 'test2@example.com' });

      const deletedCount = await service.deleteAllUserSessions(userId);

      expect(deletedCount).toBe(2);
      expect(redisService.del).toHaveBeenCalledTimes(2);
    });
  });

  describe('getUserSessions', () => {
    it('should retrieve all active sessions for a user', async () => {
      const userId = 'user123';
      const sessionKeys = [
        REDIS_KEY_PATTERNS.SESSION('session1'),
        REDIS_KEY_PATTERNS.SESSION('session2'),
      ];

      const session1 = { userId: 'user123', email: 'test@example.com' };
      const session2 = { userId: 'user123', email: 'test2@example.com' };

      redisService.keys.mockResolvedValue(sessionKeys);
      redisService.getJson.mockResolvedValueOnce(session1).mockResolvedValueOnce(session2);

      const sessions = await service.getUserSessions(userId);

      expect(sessions).toHaveLength(2);
      expect(sessions).toContainEqual(session1);
      expect(sessions).toContainEqual(session2);
    });
  });

  describe('validateSession', () => {
    it('should return true for valid session', async () => {
      const sessionId = 'test-session-id';
      redisService.exists.mockResolvedValue(true);

      const result = await service.validateSession(sessionId);

      expect(result).toBe(true);
      expect(redisService.exists).toHaveBeenCalledWith(REDIS_KEY_PATTERNS.SESSION(sessionId));
    });

    it('should return false for invalid session', async () => {
      const sessionId = 'invalid-session-id';
      redisService.exists.mockResolvedValue(false);

      const result = await service.validateSession(sessionId);

      expect(result).toBe(false);
    });
  });
});

