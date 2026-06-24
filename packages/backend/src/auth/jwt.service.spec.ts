import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { JwtTokenService } from './jwt.service';

describe('JwtTokenService', () => {
  let service: JwtTokenService;
  let jwtService: JwtService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtTokenService,
        {
          provide: JwtService,
          useValue: {
            signAsync: jest.fn(),
            verifyAsync: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'JWT_ACCESS_SECRET') return 'test-access-secret';
              if (key === 'JWT_REFRESH_SECRET') return 'test-refresh-secret';
              return null;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<JwtTokenService>(JwtTokenService);
    jwtService = module.get<JwtService>(JwtService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('generateTokens', () => {
    it('should generate both access and refresh tokens', async () => {
      const userId = 'user123';
      const email = 'test@example.com';
      const username = 'testuser';

      jest.spyOn(jwtService, 'signAsync').mockResolvedValueOnce('access-token');
      jest.spyOn(jwtService, 'signAsync').mockResolvedValueOnce('refresh-token');

      const tokens = await service.generateTokens(userId, email, username);

      expect(tokens).toEqual({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      });
      expect(jwtService.signAsync).toHaveBeenCalledTimes(2);
    });

    it('should include correct payload in tokens', async () => {
      const userId = 'user123';
      const email = 'test@example.com';
      const username = 'testuser';

      jest.spyOn(jwtService, 'signAsync').mockResolvedValue('token');

 await service.generateTokens(userId, email, username);

      expect(jwtService.signAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          sub: userId,
          email,
          username,
        }),
        expect.any(Object),
      );
    });
  });

  describe('verifyAccessToken', () => {
    it('should verify and return payload for valid token', async () => {
      const payload = {
        sub: 'user123',
        email: 'test@example.com',
        username: 'testuser',
      };

      jest.spyOn(jwtService, 'verifyAsync').mockResolvedValue(payload);

      const result = await service.verifyAccessToken('valid-token');

      expect(result).toEqual(payload);
      expect(jwtService.verifyAsync).toHaveBeenCalledWith('valid-token', {
        secret: 'test-access-secret',
      });
    });

    it('should throw UnauthorizedException for invalid token', async () => {
      jest.spyOn(jwtService, 'verifyAsync').mockRejectedValue(new Error('Invalid token'));

      await expect(service.verifyAccessToken('invalid-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('verifyRefreshToken', () => {
    it('should verify and return payload for valid refresh token', async () => {
      const payload = {
        sub: 'user123',
        email: 'test@example.com',
        username: 'testuser',
      };

      jest.spyOn(jwtService, 'verifyAsync').mockResolvedValue(payload);

      const result = await service.verifyRefreshToken('valid-refresh-token');

      expect(result).toEqual(payload);
      expect(jwtService.verifyAsync).toHaveBeenCalledWith('valid-refresh-token', {
        secret: 'test-refresh-secret',
      });
    });

    it('should throw UnauthorizedException for invalid refresh token', async () => {
      jest.spyOn(jwtService, 'verifyAsync').mockRejectedValue(new Error('Invalid token'));

      await expect(service.verifyRefreshToken('invalid-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('refreshAccessToken', () => {
    it('should generate new access token from valid refresh token', async () => {
      const payload = {
        sub: 'user123',
        email: 'test@example.com',
        username: 'testuser',
      };

      jest.spyOn(jwtService, 'verifyAsync').mockResolvedValue(payload);
      jest.spyOn(jwtService, 'signAsync').mockResolvedValue('new-access-token');

      const result = await service.refreshAccessToken('valid-refresh-token');

      expect(result).toBe('new-access-token');
      expect(jwtService.verifyAsync).toHaveBeenCalledWith('valid-refresh-token', {
        secret: 'test-refresh-secret',
      });
      expect(jwtService.signAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          sub: payload.sub,
          email: payload.email,
          username: payload.username,
        }),
        expect.objectContaining({
          secret: 'test-access-secret',
          expiresIn: '15m',
        }),
      );
    });

    it('should throw UnauthorizedException for invalid refresh token', async () => {
      jest.spyOn(jwtService, 'verifyAsync').mockRejectedValue(new Error('Invalid token'));

      await expect(service.refreshAccessToken('invalid-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
