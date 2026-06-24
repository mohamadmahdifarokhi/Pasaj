import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ShortLinkService } from './short-link.service';
import { ShortLink } from '../schemas/short-link.schema';

describe('ShortLinkService', () => {
  let service: ShortLinkService;
  let mockModel: any;

  beforeEach(async () => {
    mockModel = {
      findOne: jest.fn(),
      findOneAndUpdate: jest.fn(),
      find: jest.fn(),
      create: jest.fn(),
      updateOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ShortLinkService,
        {
          provide: getModelToken(ShortLink.name),
          useValue: mockModel,
        },
      ],
    }).compile();

    service = module.get<ShortLinkService>(ShortLinkService);
  });

  describe('generateCode', () => {
    it('should generate a 5-character code', () => {
      const code = service.generateCode();
      expect(code).toHaveLength(5);
    });

    it('should only contain alphanumeric characters', () => {
      const code = service.generateCode();
      expect(code).toMatch(/^[A-Za-z0-9]{5}$/);
    });

    it('should generate different codes on subsequent calls', () => {
      const codes = new Set<string>();
      for (let i = 0; i < 100; i++) {
        codes.add(service.generateCode());
      }
      // With 62^5 possible codes, 100 codes should all be unique
      expect(codes.size).toBe(100);
    });
  });

  describe('createShortLink', () => {
    it('should create a short link with a unique code', async () => {
      mockModel.findOne.mockReturnValue({ lean: () => null });
      mockModel.create.mockResolvedValue({
        code: 'Ab1Cd',
        targetUrl: 'https://pasaj.ir/mystore',
        userId: '507f1f77bcf86cd799439011',
        createdAt: new Date(),
      });

      const result = await service.createShortLink({
        targetUrl: 'https://pasaj.ir/mystore',
        userId: '507f1f77bcf86cd799439011',
      });

      expect(result.code).toHaveLength(5);
      expect(result.shortUrl).toMatch(/^https:\/\/pasaj\.ir\/[A-Za-z0-9]{5}$/);
      expect(result.targetUrl).toBe('https://pasaj.ir/mystore');
    });

    it('should throw BadRequestException for empty URL', async () => {
      await expect(
        service.createShortLink({ targetUrl: '', userId: '507f1f77bcf86cd799439011' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for empty userId', async () => {
      await expect(
        service.createShortLink({ targetUrl: 'https://example.com', userId: '' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should retry on code collision', async () => {
      // First call returns existing, second returns null (no collision)
      mockModel.findOne
        .mockReturnValueOnce({ lean: () => ({ code: 'exist' }) })
        .mockReturnValueOnce({ lean: () => null });

      mockModel.create.mockResolvedValue({
        code: 'NewCd',
        targetUrl: 'https://pasaj.ir/store',
        userId: '507f1f77bcf86cd799439011',
        createdAt: new Date(),
      });

      const result = await service.createShortLink({
        targetUrl: 'https://pasaj.ir/store',
        userId: '507f1f77bcf86cd799439011',
      });

      expect(result.code).toBeDefined();
      expect(mockModel.findOne).toHaveBeenCalledTimes(2);
    });

    it('should throw ConflictException after max retries', async () => {
      // All attempts return existing codes
      mockModel.findOne.mockReturnValue({ lean: () => ({ code: 'exist' }) });

      await expect(
        service.createShortLink({
          targetUrl: 'https://pasaj.ir/store',
          userId: '507f1f77bcf86cd799439011',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('resolve', () => {
    it('should resolve a short link code to target URL', async () => {
      mockModel.findOneAndUpdate.mockReturnValue({
        lean: () => ({
          code: 'Ab1Cd',
          targetUrl: 'https://pasaj.ir/mystore',
          isActive: true,
        }),
      });

      const targetUrl = await service.resolve('Ab1Cd');
      expect(targetUrl).toBe('https://pasaj.ir/mystore');
    });

    it('should resolve a custom alias to target URL', async () => {
      mockModel.findOneAndUpdate.mockReturnValue({
        lean: () => ({
          code: 'Ab1Cd',
          alias: 'my-store',
          targetUrl: 'https://pasaj.ir/mystore',
          isActive: true,
        }),
      });

      const targetUrl = await service.resolve('my-store');
      expect(targetUrl).toBe('https://pasaj.ir/mystore');
    });

    it('should throw NotFoundException for non-existent code', async () => {
      mockModel.findOneAndUpdate.mockReturnValue({ lean: () => null });

      await expect(service.resolve('xxxxx')).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for empty code', async () => {
      await expect(service.resolve('')).rejects.toThrow(BadRequestException);
    });

    it('should increment click count on resolve', async () => {
      mockModel.findOneAndUpdate.mockReturnValue({
        lean: () => ({
          code: 'Ab1Cd',
          targetUrl: 'https://pasaj.ir/mystore',
          clickCount: 1,
        }),
      });

      await service.resolve('Ab1Cd');

      expect(mockModel.findOneAndUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          $or: [{ code: 'Ab1Cd' }, { alias: 'ab1cd' }],
          isActive: true,
        }),
        { $inc: { clickCount: 1 } },
        { new: true },
      );
    });
  });

  describe('deactivate', () => {
    it('should deactivate a short link', async () => {
      mockModel.updateOne.mockResolvedValue({ matchedCount: 1 });

      await expect(
        service.deactivate('Ab1Cd', '507f1f77bcf86cd799439011'),
      ).resolves.not.toThrow();
    });

    it('should throw NotFoundException if link not found', async () => {
      mockModel.updateOne.mockResolvedValue({ matchedCount: 0 });

      await expect(
        service.deactivate('xxxxx', '507f1f77bcf86cd799439011'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('codeExists', () => {
    it('should return true if code exists', async () => {
      mockModel.findOne.mockReturnValue({ lean: () => ({ code: 'Ab1Cd' }) });

      const exists = await service.codeExists('Ab1Cd');
      expect(exists).toBe(true);
    });

    it('should return false if code does not exist', async () => {
      mockModel.findOne.mockReturnValue({ lean: () => null });

      const exists = await service.codeExists('xxxxx');
      expect(exists).toBe(false);
    });
  });
});
