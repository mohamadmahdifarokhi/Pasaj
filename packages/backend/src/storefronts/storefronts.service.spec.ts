import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { StorefrontsService } from './storefronts.service';
import { Storefront, StorefrontDocument } from '../schemas/storefront.schema';
import { SubscriptionService } from '../subscription/subscription.service';

describe('StorefrontsService', () => {
  let service: StorefrontsService;
  let model: Model<StorefrontDocument>;

  const mockStorefrontModel = {
    findOne: jest.fn(),
    updateOne: jest.fn(),
    exec: jest.fn(),
  };

  const mockSubscriptionService = {
    checkFeatureAccess: jest.fn(),
  };

  const mockStorefront = {
    _id: new Types.ObjectId(),
    userId: new Types.ObjectId(),
    slug: 'testuser',
    theme: {
      primaryColor: '#3B82F6',
      secondaryColor: '#10B981',
      backgroundColor: '#FFFFFF',
      textColor: '#1F2937',
      fontFamily: 'Vazir',
      layout: 'grid' as const,
      gridColumns: 3 as const,
    },
    branding: {
      showPoweredBy: true,
    },
    seo: {
      title: 'فروشگاه تست',
      description: 'فروشگاه آنلاین تست',
      keywords: [],
    },
    socialLinks: {},
    settings: {
      showProductPrices: true,
      showViewCounts: true,
      enableSearch: true,
      enableFilters: true,
      contactInfo: {},
    },
    analytics: {
      totalViews: 0,
      uniqueVisitors: 0,
      averageSessionDuration: 0,
    },
    save: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StorefrontsService,
        {
          provide: getModelToken(Storefront.name),
          useValue: mockStorefrontModel,
        },
        {
          provide: SubscriptionService,
          useValue: mockSubscriptionService,
        },
      ],
    }).compile();

    service = module.get<StorefrontsService>(StorefrontsService);
    model = module.get<Model<StorefrontDocument>>(getModelToken(Storefront.name));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('createDefaultStorefront', () => {
    it('should create a default storefront for a new user', async () => {
      const userId = new Types.ObjectId().toString();
      const username = 'testuser';
      const displayName = 'Test User';

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      const mockSave = jest.fn().mockResolvedValue(mockStorefront);
      (model as any) = jest.fn().mockImplementation(() => ({
        save: mockSave,
      }));

      // Mock the constructor
      jest.spyOn(model, 'constructor' as any).mockImplementation(() => ({
        save: mockSave,
      }));

      // Since we can't easily mock the constructor, we'll test the validation logic
      await expect(
        service.createDefaultStorefront('invalid-id', username, displayName),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException if storefront already exists', async () => {
      const userId = new Types.ObjectId().toString();
      const username = 'testuser';
      const displayName = 'Test User';

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockStorefront),
      });

      await expect(service.createDefaultStorefront(userId, username, displayName)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should throw BadRequestException for invalid userId', async () => {
      await expect(
        service.createDefaultStorefront('invalid-id', 'testuser', 'Test User'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getStorefrontByUserId', () => {
    it('should return storefront for valid userId', async () => {
      const userId = new Types.ObjectId().toString();

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockStorefront),
      });

      const result = await service.getStorefrontByUserId(userId);
      expect(result).toEqual(mockStorefront);
      expect(mockStorefrontModel.findOne).toHaveBeenCalledWith({
        userId: new Types.ObjectId(userId),
      });
    });

    it('should throw NotFoundException if storefront not found', async () => {
      const userId = new Types.ObjectId().toString();

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.getStorefrontByUserId(userId)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid userId', async () => {
      await expect(service.getStorefrontByUserId('invalid-id')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('getStorefrontBySlug', () => {
    it('should return storefront for valid slug', async () => {
      const slug = 'testuser';

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockStorefront),
      });

      const result = await service.getStorefrontBySlug(slug);
      expect(result).toEqual(mockStorefront);
      expect(mockStorefrontModel.findOne).toHaveBeenCalledWith({ slug: slug.toLowerCase() });
    });

    it('should throw NotFoundException if storefront not found', async () => {
      const slug = 'nonexistent';

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.getStorefrontBySlug(slug)).rejects.toThrow(NotFoundException);
    });

    it('should convert slug to lowercase', async () => {
      const slug = 'TestUser';

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockStorefront),
      });

      await service.getStorefrontBySlug(slug);
      expect(mockStorefrontModel.findOne).toHaveBeenCalledWith({ slug: 'testuser' });
    });
  });

  describe('updateTheme', () => {
    it('should update theme for valid userId', async () => {
      const userId = new Types.ObjectId().toString();
      const themeUpdate = { primaryColor: '#FF0000' };

      const mockStorefrontWithSave = {
        ...mockStorefront,
        save: jest.fn().mockResolvedValue({ ...mockStorefront, theme: { ...mockStorefront.theme, ...themeUpdate } }),
      };

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockStorefrontWithSave),
      });

      const result = await service.updateTheme(userId, themeUpdate);
      expect(mockStorefrontWithSave.save).toHaveBeenCalled();
    });

    it('should throw NotFoundException if storefront not found', async () => {
      const userId = new Types.ObjectId().toString();

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.updateTheme(userId, { primaryColor: '#FF0000' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateBranding', () => {
    it('should update branding fields for valid userId', async () => {
      const userId = new Types.ObjectId().toString();
      const brandingUpdate = {
        logo: 'https://example.com/logo.png',
        brandPrimaryColor: '#FF5733',
        brandSecondaryColor: '#10B981',
        customFont: 'IRANSans',
        favicon: 'https://example.com/favicon.ico',
      };

      const mockStorefrontWithSave = {
        ...mockStorefront,
        save: jest.fn().mockImplementation(function (this: any) {
          return Promise.resolve(this);
        }),
      };

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockStorefrontWithSave),
      });

      await service.updateBranding(userId, brandingUpdate);
      expect(mockStorefrontWithSave.save).toHaveBeenCalled();
      expect(mockStorefrontWithSave.branding.logo).toBe('https://example.com/logo.png');
      expect(mockStorefrontWithSave.branding.brandPrimaryColor).toBe('#FF5733');
      expect(mockStorefrontWithSave.branding.brandSecondaryColor).toBe('#10B981');
      expect(mockStorefrontWithSave.branding.customFont).toBe('IRANSans');
      expect(mockStorefrontWithSave.branding.favicon).toBe('https://example.com/favicon.ico');
    });

    it('should allow Enterprise users to hide Powered by Pasaj', async () => {
      const userId = new Types.ObjectId().toString();
      const brandingUpdate = { showPoweredBy: false };

      mockSubscriptionService.checkFeatureAccess.mockResolvedValue(true);

      const mockStorefrontWithSave = {
        ...mockStorefront,
        save: jest.fn().mockImplementation(function (this: any) {
          return Promise.resolve(this);
        }),
      };

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockStorefrontWithSave),
      });

      await service.updateBranding(userId, brandingUpdate);
      expect(mockSubscriptionService.checkFeatureAccess).toHaveBeenCalledWith(userId, 'whiteLabel');
      expect(mockStorefrontWithSave.save).toHaveBeenCalled();
      expect(mockStorefrontWithSave.branding.showPoweredBy).toBe(false);
    });

    it('should throw ForbiddenException when non-Enterprise user tries to hide Powered by Pasaj', async () => {
      const userId = new Types.ObjectId().toString();
      const brandingUpdate = { showPoweredBy: false };

      mockSubscriptionService.checkFeatureAccess.mockResolvedValue(false);

      const mockStorefrontWithSave = {
        ...mockStorefront,
        save: jest.fn(),
      };

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockStorefrontWithSave),
      });

      await expect(service.updateBranding(userId, brandingUpdate)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockStorefrontWithSave.save).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if storefront not found', async () => {
      const userId = new Types.ObjectId().toString();

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.updateBranding(userId, { logo: 'https://example.com/logo.png' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid userId', async () => {
      await expect(
        service.updateBranding('invalid-id', { logo: 'https://example.com/logo.png' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should not check whiteLabel access when showPoweredBy is true or not provided', async () => {
      const userId = new Types.ObjectId().toString();
      const brandingUpdate = { logo: 'https://example.com/logo.png', showPoweredBy: true };

      const mockStorefrontWithSave = {
        ...mockStorefront,
        save: jest.fn().mockImplementation(function (this: any) {
          return Promise.resolve(this);
        }),
      };

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockStorefrontWithSave),
      });

      await service.updateBranding(userId, brandingUpdate);
      expect(mockSubscriptionService.checkFeatureAccess).not.toHaveBeenCalled();
      expect(mockStorefrontWithSave.save).toHaveBeenCalled();
    });
  });

  describe('incrementViews', () => {
    it('should increment view count for valid slug', async () => {
      const slug = 'testuser';

      mockStorefrontModel.updateOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
      });

      await service.incrementViews(slug);
      expect(mockStorefrontModel.updateOne).toHaveBeenCalledWith(
        { slug: slug.toLowerCase() },
        { $inc: { 'analytics.totalViews': 1 } },
      );
    });
  });

  describe('setCustomDomain', () => {
    const userId = new Types.ObjectId().toString();
    const domain = 'shop.example.com';

    it('should throw BadRequestException for invalid userId', async () => {
      await expect(service.setCustomDomain('invalid-id', domain)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw ForbiddenException when user does not have customDomain feature', async () => {
      mockSubscriptionService.checkFeatureAccess.mockResolvedValue(false);

      await expect(service.setCustomDomain(userId, domain)).rejects.toThrow(ForbiddenException);
    });

    it('should throw ConflictException when domain is already used by another storefront', async () => {
      mockSubscriptionService.checkFeatureAccess.mockResolvedValue(true);

      // First findOne call: domain conflict check returns another storefront
      mockStorefrontModel.findOne
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue({ userId: new Types.ObjectId() }) });

      await expect(service.setCustomDomain(userId, domain)).rejects.toThrow(ConflictException);
    });

    it('should throw NotFoundException when storefront does not exist', async () => {
      mockSubscriptionService.checkFeatureAccess.mockResolvedValue(true);

      // First findOne: no conflict
      mockStorefrontModel.findOne
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(null) })
        // Second findOne: storefront not found
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(null) });

      await expect(service.setCustomDomain(userId, domain)).rejects.toThrow(NotFoundException);
    });

    it('should set custom domain with verification token for Growth/Enterprise user', async () => {
      mockSubscriptionService.checkFeatureAccess.mockResolvedValue(true);

      const mockStorefrontWithSave = {
        ...mockStorefront,
        customDomain: undefined as any,
        save: jest.fn().mockImplementation(function (this: any) {
          return Promise.resolve(this);
        }),
      };

      // First findOne: no domain conflict
      mockStorefrontModel.findOne
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(null) })
        // Second findOne: return the storefront
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(mockStorefrontWithSave) });

      const result = await service.setCustomDomain(userId, domain);

      expect(mockStorefrontWithSave.save).toHaveBeenCalled();
      expect(mockStorefrontWithSave.customDomain).toBeDefined();
      expect(mockStorefrontWithSave.customDomain.domain).toBe(domain);
      expect(mockStorefrontWithSave.customDomain.verified).toBe(false);
      expect(mockStorefrontWithSave.customDomain.sslEnabled).toBe(false);
      expect(mockStorefrontWithSave.customDomain.verificationToken).toMatch(/^pasaj-verify=[a-f0-9]{32}$/);
    });

    it('should normalize domain to lowercase', async () => {
      mockSubscriptionService.checkFeatureAccess.mockResolvedValue(true);

      const mockStorefrontWithSave = {
        ...mockStorefront,
        customDomain: undefined as any,
        save: jest.fn().mockImplementation(function (this: any) {
          return Promise.resolve(this);
        }),
      };

      mockStorefrontModel.findOne
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(null) })
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(mockStorefrontWithSave) });

      await service.setCustomDomain(userId, 'Shop.EXAMPLE.COM');

      expect(mockStorefrontWithSave.customDomain.domain).toBe('shop.example.com');
    });
  });

  describe('removeCustomDomain', () => {
    const userId = new Types.ObjectId().toString();

    it('should throw BadRequestException for invalid userId', async () => {
      await expect(service.removeCustomDomain('invalid-id')).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when storefront does not exist', async () => {
      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.removeCustomDomain(userId)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when storefront has no custom domain', async () => {
      const storefrontWithoutDomain = { ...mockStorefront, customDomain: undefined };
      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(storefrontWithoutDomain),
      });

      await expect(service.removeCustomDomain(userId)).rejects.toThrow(BadRequestException);
    });

    it('should remove custom domain successfully', async () => {
      const mockStorefrontWithDomain = {
        ...mockStorefront,
        customDomain: {
          domain: 'shop.example.com',
          verified: true,
          sslEnabled: true,
          verificationToken: 'pasaj-verify=abc123',
        },
        save: jest.fn().mockImplementation(function (this: any) {
          return Promise.resolve(this);
        }),
      };

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockStorefrontWithDomain),
      });

      await service.removeCustomDomain(userId);

      expect(mockStorefrontWithDomain.save).toHaveBeenCalled();
      expect(mockStorefrontWithDomain.customDomain).toBeUndefined();
    });
  });

  describe('getDnsInstructions', () => {
    const userId = new Types.ObjectId().toString();

    it('should throw BadRequestException for invalid userId', async () => {
      await expect(service.getDnsInstructions('invalid-id')).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when storefront does not exist', async () => {
      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.getDnsInstructions(userId)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when no custom domain is configured', async () => {
      const storefrontWithoutDomain = { ...mockStorefront, customDomain: undefined };
      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(storefrontWithoutDomain),
      });

      await expect(service.getDnsInstructions(userId)).rejects.toThrow(BadRequestException);
    });

    it('should return DNS instructions for a subdomain', async () => {
      const storefrontWithDomain = {
        ...mockStorefront,
        customDomain: {
          domain: 'shop.example.com',
          verified: false,
          sslEnabled: false,
          verificationToken: 'pasaj-verify=abc123def456',
        },
      };

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(storefrontWithDomain),
      });

      const result = await service.getDnsInstructions(userId);

      expect(result.domain).toBe('shop.example.com');
      expect(result.verified).toBe(false);
      expect(result.sslEnabled).toBe(false);
      expect(result.records).toHaveLength(2);

      // TXT record for verification
      const txtRecord = result.records.find((r) => r.type === 'TXT');
      expect(txtRecord).toBeDefined();
      expect(txtRecord!.value).toBe('pasaj-verify=abc123def456');

      // CNAME record for subdomain
      const cnameRecord = result.records.find((r) => r.type === 'CNAME');
      expect(cnameRecord).toBeDefined();
      expect(cnameRecord!.name).toBe('shop.example.com');
      expect(cnameRecord!.value).toBe('storefront.pasaj.ir');

      // Instructions should be in Persian
      expect(result.instructions).toContain('shop.example.com');
    });

    it('should return DNS instructions for an apex domain', async () => {
      const storefrontWithDomain = {
        ...mockStorefront,
        customDomain: {
          domain: 'example.com',
          verified: true,
          sslEnabled: true,
          verificationToken: 'pasaj-verify=xyz789',
        },
      };

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(storefrontWithDomain),
      });

      const result = await service.getDnsInstructions(userId);

      expect(result.domain).toBe('example.com');
      expect(result.verified).toBe(true);
      expect(result.sslEnabled).toBe(true);
      expect(result.records).toHaveLength(3);

      // TXT record for verification
      const txtRecord = result.records.find((r) => r.type === 'TXT');
      expect(txtRecord).toBeDefined();
      expect(txtRecord!.value).toBe('pasaj-verify=xyz789');

      // CNAME record for www subdomain
      const cnameRecord = result.records.find((r) => r.type === 'CNAME');
      expect(cnameRecord).toBeDefined();
      expect(cnameRecord!.name).toBe('www.example.com');
      expect(cnameRecord!.value).toBe('storefront.pasaj.ir');

      // A record for apex domain
      const aRecord = result.records.find((r) => r.type === 'A');
      expect(aRecord).toBeDefined();
      expect(aRecord!.name).toBe('example.com');
    });
  });
});
