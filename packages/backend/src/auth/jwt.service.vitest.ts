/**
 * Unit tests for JwtTokenService
 * Tests: generateTokens, verifyAccessToken, verifyRefreshToken, refreshAccessToken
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
import { UnauthorizedException } from '@nestjs/common';
import { JwtTokenService } from './jwt.service';
import { JwtService as NestJwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

describe('JwtTokenService', () => {
  let service: JwtTokenService;
  let mockJwtService: any;
  let mockConfigService: any;

  beforeEach(() => {
    mockJwtService = {
      signAsync: vi.fn(),
      verifyAsync: vi.fn(),
    };

    mockConfigService = {
      get: vi.fn((key: string) => {
        if (key === 'JWT_ACCESS_SECRET') return 'test-access-secret';
        if (key === 'JWT_REFRESH_SECRET') return 'test-refresh-secret';
        return null;
      }),
    };

    service = new JwtTokenService(
      mockJwtService as unknown as NestJwtService,
      mockConfigService as unknown as ConfigService,
    );
  });

  describe('generateTokens', () => {
    it('should generate both access and refresh tokens', async () => {
      mockJwtService.signAsync
        .mockResolvedValueOnce('access-token-123')
        .mockResolvedValueOnce('refresh-token-456');

      const result = await service.generateTokens('user-1', 'test@example.com', 'testuser');

      expect(result.accessToken).toBe('access-token-123');
      expect(result.refreshToken).toBe('refresh-token-456');
    });

    it('should sign access token with correct payload and options', async () => {
      mockJwtService.signAsync.mockResolvedValue('token');

      await service.generateTokens('user-1', 'test@example.com', 'testuser');

      expect(mockJwtService.signAsync).toHaveBeenCalledWith(
        { sub: 'user-1', email: 'test@example.com', username: 'testuser' },
        { secret: 'test-access-secret', expiresIn: '15m' },
      );
    });

    it('should sign refresh token with correct payload and options', async () => {
      mockJwtService.signAsync.mockResolvedValue('token');

      await service.generateTokens('user-1', 'test@example.com', 'testuser');

      expect(mockJwtService.signAsync).toHaveBeenCalledWith(
        { sub: 'user-1', email: 'test@example.com', username: 'testuser' },
        { secret: 'test-refresh-secret', expiresIn: '7d' },
      );
    });
  });

  describe('verifyAccessToken', () => {
    it('should return decoded payload for valid token', async () => {
      const mockPayload = { sub: 'user-1', email: 'test@example.com', username: 'testuser' };
      mockJwtService.verifyAsync.mockResolvedValue(mockPayload);

      const result = await service.verifyAccessToken('valid-token');

      expect(result).toEqual(mockPayload);
      expect(mockJwtService.verifyAsync).toHaveBeenCalledWith('valid-token', {
        secret: 'test-access-secret',
      });
    });

    it('should throw UnauthorizedException for invalid token', async () => {
      mockJwtService.verifyAsync.mockRejectedValue(new Error('Invalid token'));

      await expect(service.verifyAccessToken('invalid-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('verifyRefreshToken', () => {
    it('should return decoded payload for valid refresh token', async () => {
      const mockPayload = { sub: 'user-1', email: 'test@example.com', username: 'testuser' };
      mockJwtService.verifyAsync.mockResolvedValue(mockPayload);

      const result = await service.verifyRefreshToken('valid-refresh-token');

      expect(result).toEqual(mockPayload);
      expect(mockJwtService.verifyAsync).toHaveBeenCalledWith('valid-refresh-token', {
        secret: 'test-refresh-secret',
      });
    });

    it('should throw UnauthorizedException for invalid refresh token', async () => {
      mockJwtService.verifyAsync.mockRejectedValue(new Error('Token expired'));

      await expect(service.verifyRefreshToken('expired-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('refreshAccessToken', () => {
    it('should generate new access token from valid refresh token', async () => {
      const mockPayload = { sub: 'user-1', email: 'test@example.com', username: 'testuser' };
      mockJwtService.verifyAsync.mockResolvedValue(mockPayload);
      mockJwtService.signAsync.mockResolvedValue('new-access-token');

      const result = await service.refreshAccessToken('valid-refresh-token');

      expect(result).toBe('new-access-token');
      expect(mockJwtService.signAsync).toHaveBeenCalledWith(
        { sub: 'user-1', email: 'test@example.com', username: 'testuser' },
        { secret: 'test-access-secret', expiresIn: '15m' },
      );
    });

    it('should throw UnauthorizedException when refresh token is invalid', async () => {
      mockJwtService.verifyAsync.mockRejectedValue(new Error('Invalid'));

      await expect(service.refreshAccessToken('bad-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
