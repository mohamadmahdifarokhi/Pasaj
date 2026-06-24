import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import * as crypto from 'crypto';
import { ApiKeysService } from './api-keys.service';
import { ApiKey } from '../schemas/api-key.schema';

/**
 * Unit tests for ApiKeysService
 * Requirements: 20.1, 20.3
 */
describe('ApiKeysService', () => {
  let service: ApiKeysService;

  const mockUserId = '507f1f77bcf86cd799439011';
  const mockKeyId = '507f1f77bcf86cd799439012';

  // Minimal mock model factory
  const buildMockModel = (overrides: Partial<any> = {}) => ({
    create: jest.fn(),
    find: jest.fn(),
    findById: jest.fn(),
    findOne: jest.fn(),
    updateOne: jest.fn(),
    ...overrides,
  });

  let mockModel: ReturnType<typeof buildMockModel>;

  beforeEach(async () => {
    mockModel = buildMockModel();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ApiKeysService,
        { provide: getModelToken(ApiKey.name), useValue: mockModel },
      ],
    }).compile();

    service = module.get<ApiKeysService>(ApiKeysService);
  });

  // ─── createApiKey ────────────────────────────────────────────────────────────

  describe('createApiKey', () => {
    it('should return the full raw key only at creation time', async () => {
      const name = 'My Integration Key';

      mockModel.create.mockResolvedValue({
        _id: { toString: () => mockKeyId },
        name,
        keyPrefix: 'abcdef12',
        createdAt: new Date(),
      });

      const result = await service.createApiKey(mockUserId, name);

      expect(result.key).toBeDefined();
      expect(typeof result.key).toBe('string');
      expect(result.key.length).toBe(64); // 32 bytes → 64 hex chars
    });

    it('should store a SHA-256 hash, not the raw key', async () => {
      let capturedHash: string | undefined;

      mockModel.create.mockImplementation(async (doc: any) => {
        capturedHash = doc.keyHash;
        return {
          _id: { toString: () => mockKeyId },
          name: doc.name,
          keyPrefix: doc.keyPrefix,
          createdAt: new Date(),
        };
      });

      const result = await service.createApiKey(mockUserId, 'Test Key');

      // The stored hash must equal SHA-256 of the returned raw key
      const expectedHash = crypto.createHash('sha256').update(result.key).digest('hex');
      expect(capturedHash).toBe(expectedHash);
    });

    it('should set keyPrefix to the first 8 characters of the raw key', async () => {
      let capturedPrefix: string | undefined;

      mockModel.create.mockImplementation(async (doc: any) => {
        capturedPrefix = doc.keyPrefix;
        return {
          _id: { toString: () => mockKeyId },
          name: doc.name,
          keyPrefix: doc.keyPrefix,
          createdAt: new Date(),
        };
      });

      const result = await service.createApiKey(mockUserId, 'Prefix Test');

      expect(capturedPrefix).toBe(result.key.substring(0, 8));
    });

    it('should persist the provided name', async () => {
      const name = 'Production Key';

      mockModel.create.mockResolvedValue({
        _id: { toString: () => mockKeyId },
        name,
        keyPrefix: 'xxxxxxxx',
        createdAt: new Date(),
      });

      const result = await service.createApiKey(mockUserId, name);
      expect(result.name).toBe(name);
    });
  });

  // ─── listApiKeys ─────────────────────────────────────────────────────────────

  describe('listApiKeys', () => {
    it('should return only non-revoked keys', async () => {
      const now = new Date();
      const mockKeys = [
        { _id: { toString: () => '1' }, keyPrefix: 'aaaaaaaa', name: 'Key 1', createdAt: now, lastUsedAt: null },
        { _id: { toString: () => '2' }, keyPrefix: 'bbbbbbbb', name: 'Key 2', createdAt: now, lastUsedAt: now },
      ];

      mockModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue(mockKeys),
        }),
      });

      const result = await service.listApiKeys(mockUserId);

      expect(result).toHaveLength(2);
      // Full key must NOT be present
      result.forEach((k) => expect((k as any).key).toBeUndefined());
      result.forEach((k) => expect((k as any).keyHash).toBeUndefined());
    });

    it('should include keyPrefix and name in each entry', async () => {
      const now = new Date();
      mockModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([
            { _id: { toString: () => '1' }, keyPrefix: 'abcd1234', name: 'My Key', createdAt: now, lastUsedAt: null },
          ]),
        }),
      });

      const [key] = await service.listApiKeys(mockUserId);
      expect(key.keyPrefix).toBe('abcd1234');
      expect(key.name).toBe('My Key');
    });
  });

  // ─── revokeApiKey ────────────────────────────────────────────────────────────

  describe('revokeApiKey', () => {
    it('should set revokedAt on a valid key owned by the user', async () => {
      const mockKey = {
        _id: { toString: () => mockKeyId },
        userId: { toString: () => mockUserId },
        revokedAt: null,
        save: jest.fn().mockResolvedValue(undefined),
      };

      mockModel.findById.mockResolvedValue(mockKey);

      await service.revokeApiKey(mockUserId, mockKeyId);

      expect(mockKey.revokedAt).toBeInstanceOf(Date);
      expect(mockKey.save).toHaveBeenCalled();
    });

    it('should throw NotFoundException when key does not exist', async () => {
      mockModel.findById.mockResolvedValue(null);

      await expect(service.revokeApiKey(mockUserId, mockKeyId)).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when key belongs to another user', async () => {
      const otherUserId = '507f1f77bcf86cd799439099';
      mockModel.findById.mockResolvedValue({
        _id: { toString: () => mockKeyId },
        userId: { toString: () => otherUserId },
        revokedAt: null,
        save: jest.fn(),
      });

      await expect(service.revokeApiKey(mockUserId, mockKeyId)).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException when key is already revoked', async () => {
      mockModel.findById.mockResolvedValue({
        _id: { toString: () => mockKeyId },
        userId: { toString: () => mockUserId },
        revokedAt: new Date(),
        save: jest.fn(),
      });

      await expect(service.revokeApiKey(mockUserId, mockKeyId)).rejects.toThrow(ForbiddenException);
    });
  });

  // ─── validateApiKey ──────────────────────────────────────────────────────────

  describe('validateApiKey', () => {
    it('should return userId for a valid, non-revoked key', async () => {
      const rawKey = crypto.randomBytes(32).toString('hex');

      mockModel.findOne.mockResolvedValue({
        _id: { toString: () => mockKeyId },
        userId: { toString: () => mockUserId },
      });

      mockModel.updateOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(undefined) });

      const result = await service.validateApiKey(rawKey);
      expect(result).toBe(mockUserId);
    });

    it('should return null for an unknown or revoked key', async () => {
      mockModel.findOne.mockResolvedValue(null);

      const result = await service.validateApiKey('nonexistentkey');
      expect(result).toBeNull();
    });

    it('should look up by SHA-256 hash of the provided key', async () => {
      const rawKey = crypto.randomBytes(32).toString('hex');
      const expectedHash = crypto.createHash('sha256').update(rawKey).digest('hex');

      mockModel.findOne.mockResolvedValue({
        _id: { toString: () => mockKeyId },
        userId: { toString: () => mockUserId },
      });
      mockModel.updateOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(undefined) });

      await service.validateApiKey(rawKey);

      expect(mockModel.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ keyHash: expectedHash }),
      );
    });
  });
});
