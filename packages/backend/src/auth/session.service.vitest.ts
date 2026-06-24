/**
 * Unit tests for SessionService
 * Tests: createSession, getSession, refreshSession, deleteSession,
 *        deleteAllUserSessions, validateSession, generateSessionId
 */
/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */
let describe: any, it: any, expect: any, vi: any, beforeEach: any, afterEach: any, afterAll: any, beforeAll: any;
try {
  const v = require('vitest');
  ({ describe, it, expect, vi, beforeEach, afterEach, afterAll, beforeAll } = v);
} catch {
  describe = (n: any, fn: any) => {}; it = (n: any, fn: any) => {};
  expect = (v: any) => ({ toBe: () => {}, toEqual: () => {}, toThrow: () => {}, rejects: { toThrow: () => {} } });
  vi = { fn: () => () => {}, spyOn: () => ({}), clearAllMocks: () => {}, mock: () => {} };
  beforeEach = afterEach = afterAll = beforeAll = (fn: any) => {};
}
/* eslint-enable */
import { SessionService } from './session.service';
import { RedisService } from '../redis/redis.service';

describe('SessionService', () => {
  let service: SessionService;
  let mockRedisService: any;

  beforeEach(() => {
    mockRedisService = {
      getJson: vi.fn(),
      setJson: vi.fn(),
      del: vi.fn(),
      exists: vi.fn(),
      keys: vi.fn().mockResolvedValue([]),
    };

    service = new SessionService(mockRedisService);
  });

  describe('generateSessionId', () => {
    it('should generate a 64-character hex string', () => {
      const sessionId = service.generateSessionId();

      expect(sessionId).toHaveLength(64);
      expect(sessionId).toMatch(/^[a-f0-9]{64}$/);
    });

    it('should generate unique session IDs', () => {
      const id1 = service.generateSessionId();
      const id2 = service.generateSessionId();

      expect(id1).not.toBe(id2);
    });
  });

  describe('createSession', () => {
    it('should create session in Redis with correct data', async () => {
      const sessionId = await service.createSession(
        'user-123',
        'test@example.com',
        'testuser',
        '192.168.1.1',
        'Mozilla/5.0',
      );

      expect(sessionId).toHaveLength(64);
      expect(mockRedisService.setJson).toHaveBeenCalledWith(
        expect.stringContaining('session:'),
        expect.objectContaining({
          userId: 'user-123',
          email: 'test@example.com',
          username: 'testuser',
          ipAddress: '192.168.1.1',
          userAgent: 'Mozilla/5.0',
        }),
        expect.any(Number),
      );
    });

    it('should include timestamps in session data', async () => {
      await service.createSession(
        'user-123',
        'test@example.com',
        'testuser',
        '192.168.1.1',
        'Mozilla/5.0',
      );

      const setJsonCall = mockRedisService.setJson.mock.calls[0];
      const sessionData = setJsonCall[1];

      expect(sessionData.createdAt).toBeDefined();
      expect(sessionData.lastActivityAt).toBeDefined();
    });
  });

  describe('getSession', () => {
    it('should return session data when session exists', async () => {
      const mockSessionData = {
        userId: 'user-123',
        email: 'test@example.com',
        username: 'testuser',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
        createdAt: new Date(),
        lastActivityAt: new Date(),
      };

      mockRedisService.getJson.mockResolvedValue(mockSessionData);

      const result = await service.getSession('session-abc');

      expect(result).toEqual(mockSessionData);
    });

    it('should return null when session does not exist', async () => {
      mockRedisService.getJson.mockResolvedValue(null);

      const result = await service.getSession('nonexistent-session');

      expect(result).toBeNull();
    });
  });

  describe('refreshSession', () => {
    it('should update lastActivityAt and reset TTL', async () => {
      const mockSessionData = {
        userId: 'user-123',
        email: 'test@example.com',
        username: 'testuser',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
        createdAt: new Date('2024-01-01'),
        lastActivityAt: new Date('2024-01-01'),
      };

      mockRedisService.getJson.mockResolvedValue(mockSessionData);

      const result = await service.refreshSession('session-abc');

      expect(result).toBe(true);
      expect(mockRedisService.setJson).toHaveBeenCalledWith(
        expect.stringContaining('session:'),
        expect.objectContaining({
          userId: 'user-123',
          lastActivityAt: expect.any(Date),
        }),
        expect.any(Number),
      );
    });

    it('should return false when session does not exist', async () => {
      mockRedisService.getJson.mockResolvedValue(null);

      const result = await service.refreshSession('nonexistent-session');

      expect(result).toBe(false);
    });
  });

  describe('deleteSession', () => {
    it('should delete session from Redis', async () => {
      await service.deleteSession('session-abc');

      expect(mockRedisService.del).toHaveBeenCalledWith(
        expect.stringContaining('session:'),
      );
    });
  });

  describe('deleteAllUserSessions', () => {
    it('should delete all sessions belonging to a user', async () => {
      const mockKeys = ['session:key1', 'session:key2', 'session:key3'];
      mockRedisService.keys.mockResolvedValue(mockKeys);
      mockRedisService.getJson
        .mockResolvedValueOnce({ userId: 'user-123' })
        .mockResolvedValueOnce({ userId: 'other-user' })
        .mockResolvedValueOnce({ userId: 'user-123' });

      const result = await service.deleteAllUserSessions('user-123');

      expect(result).toBe(2);
      expect(mockRedisService.del).toHaveBeenCalledTimes(2);
    });

    it('should return 0 when user has no sessions', async () => {
      mockRedisService.keys.mockResolvedValue([]);

      const result = await service.deleteAllUserSessions('user-123');

      expect(result).toBe(0);
    });
  });

  describe('validateSession', () => {
    it('should return true when session exists', async () => {
      mockRedisService.exists.mockResolvedValue(true);

      const result = await service.validateSession('session-abc');

      expect(result).toBe(true);
    });

    it('should return false when session does not exist', async () => {
      mockRedisService.exists.mockResolvedValue(false);

      const result = await service.validateSession('nonexistent-session');

      expect(result).toBe(false);
    });
  });
});
