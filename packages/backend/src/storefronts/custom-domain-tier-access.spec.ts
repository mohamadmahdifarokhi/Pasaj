/**
 * Task 15.6 – Enforce Tier-Based Domain Access
 *
 * Tests: Custom domains restricted to Growth and Enterprise tiers,
 *        one domain per account.
 * Requirements: 17.1, 17.9
 */

import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ForbiddenException, ConflictException } from '@nestjs/common';
import { Types } from 'mongoose';
import { StorefrontsService } from './storefronts.service';
import { Storefront } from '../schemas/storefront.schema';
import { SubscriptionService } from '../subscription/subscription.service';

const MOCK_USER_ID = new Types.ObjectId().toString();
const OTHER_USER_ID = new Types.ObjectId().toString();

function makeStorefront(overrides: any = {}) {
  return {
    _id: new Types.ObjectId(),
    userId: new Types.ObjectId(MOCK_USER_ID),
    slug: 'mystore',
    theme: { primaryColor: '#000', secondaryColor: '#fff', backgroundColor: '#fff', textColor: '#000', fontFamily: 'Vazir', layout: 'grid', gridColumns: 3 },
    branding: { showPoweredBy: true },
    seo: { title: 'Test', description: 'Test', keywords: [] },
    socialLinks: {},
    settings: { showProductPrices: true, showViewCounts: true, enableSearch: true, enableFilters: true, contactInfo: {} },
    analytics: { totalViews: 0, uniqueVisitors: 0, averageSessionDuration: 0 },
    customDomain: undefined as any,
    save: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('Custom Domain Tier Access (15.6)', () => {
  let service: StorefrontsService;
  let mockModel: any;
  let mockSubscriptionService: any;

  beforeEach(async () => {
    mockModel = {
      findOne: jest.fn(),
      create: jest.fn(),
    };
    mockSubscriptionService = {
      checkFeatureAccess: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StorefrontsService,
        { provide: getModelToken(Storefront.name), useValue: mockModel },
        { provide: SubscriptionService, useValue: mockSubscriptionService },
      ],
    }).compile();

    service = module.get<StorefrontsService>(StorefrontsService);
  });

  describe('Tier restriction', () => {
    it('should DENY custom domain for Free tier users', async () => {
      mockSubscriptionService.checkFeatureAccess.mockResolvedValue(false);

      await expect(
        service.setCustomDomain(MOCK_USER_ID, 'shop.example.com'),
      ).rejects.toThrow(ForbiddenException);

      expect(mockSubscriptionService.checkFeatureAccess).toHaveBeenCalledWith(
        MOCK_USER_ID,
        'customDomain',
      );
    });

    it('should DENY custom domain for Starter tier users', async () => {
      mockSubscriptionService.checkFeatureAccess.mockResolvedValue(false);

      await expect(
        service.setCustomDomain(MOCK_USER_ID, 'store.test.com'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should ALLOW custom domain for Growth tier users', async () => {
      mockSubscriptionService.checkFeatureAccess.mockResolvedValue(true);

      const storefront = makeStorefront();
      storefront.save = jest.fn().mockResolvedValue(storefront);
      // First findOne: no domain conflict
      mockModel.findOne
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(null) })
        // Second findOne: return storefront
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(storefront) });

      const result = await service.setCustomDomain(MOCK_USER_ID, 'shop.example.com');

      expect(result.customDomain?.domain).toBe('shop.example.com');
      expect(result.customDomain?.verified).toBe(false);
    });

    it('should ALLOW custom domain for Enterprise tier users', async () => {
      mockSubscriptionService.checkFeatureAccess.mockResolvedValue(true);

      const storefront = makeStorefront();
      storefront.save = jest.fn().mockResolvedValue(storefront);
      mockModel.findOne
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(null) })
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(storefront) });

      const result = await service.setCustomDomain(MOCK_USER_ID, 'enterprise.example.com');

      expect(result.customDomain?.domain).toBe('enterprise.example.com');
    });
  });

  describe('One domain per account (17.9)', () => {
    it('should allow updating the domain when setting a new one', async () => {
      mockSubscriptionService.checkFeatureAccess.mockResolvedValue(true);

      const storefront = makeStorefront({
        customDomain: {
          domain: 'old.example.com',
          verified: true,
          sslEnabled: true,
          verificationToken: 'pasaj-verify=old',
        },
      });
      storefront.save = jest.fn().mockResolvedValue(storefront);

      mockModel.findOne
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(null) }) // no conflict
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(storefront) }); // storefront found

      const result = await service.setCustomDomain(MOCK_USER_ID, 'new.example.com');

      // Domain should be updated (old overwritten)
      expect(result.customDomain?.domain).toBe('new.example.com');
      // Should be unverified again (new domain must re-verify)
      expect(result.customDomain?.verified).toBe(false);
    });

    it('should REJECT domain already used by another store', async () => {
      mockSubscriptionService.checkFeatureAccess.mockResolvedValue(true);

      // Conflict: another storefront already has this domain
      mockModel.findOne
        .mockReturnValueOnce({
          exec: jest.fn().mockResolvedValue({
            userId: new Types.ObjectId(OTHER_USER_ID), // different user
            customDomain: { domain: 'taken.example.com', verified: true },
          }),
        });

      await expect(
        service.setCustomDomain(MOCK_USER_ID, 'taken.example.com'),
      ).rejects.toThrow(ConflictException);
    });

    it('should allow the same user to re-set their own domain (no conflict)', async () => {
      mockSubscriptionService.checkFeatureAccess.mockResolvedValue(true);

      const storefront = makeStorefront({
        customDomain: {
          domain: 'same.example.com',
          verified: true,
          sslEnabled: true,
          verificationToken: 'token',
        },
      });
      storefront.save = jest.fn().mockResolvedValue(storefront);

      // No conflict with a different user
      mockModel.findOne
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(null) }) // no other user conflict
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(storefront) });

      const result = await service.setCustomDomain(MOCK_USER_ID, 'same.example.com');
      expect(result.customDomain?.domain).toBe('same.example.com');
    });
  });

  describe('DNS instructions tier check', () => {
    it('should return DNS instructions for verified domain regardless of tier', async () => {
      const storefront = makeStorefront({
        customDomain: {
          domain: 'shop.example.com',
          verified: false,
          sslEnabled: false,
          verificationToken: 'pasaj-verify=xyz',
        },
      });
      mockModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(storefront) });

      const instructions = await service.getDnsInstructions(MOCK_USER_ID);

      expect(instructions.domain).toBe('shop.example.com');
      expect(instructions.records.length).toBeGreaterThan(0);
    });
  });

  describe('resolveCustomDomain (17.5)', () => {
    it('should resolve a verified domain to its slug', async () => {
      mockModel.findOne.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue({ slug: 'mystore' }),
      });

      const result = await service.resolveCustomDomain('shop.example.com');
      expect(result).toEqual({ slug: 'mystore' });
    });

    it('should return null for an unverified or unknown domain', async () => {
      mockModel.findOne.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(null),
      });

      const result = await service.resolveCustomDomain('unknown.example.com');
      expect(result).toBeNull();
    });

    it('should normalize domain to lowercase before lookup', async () => {
      mockModel.findOne.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue({ slug: 'mystore' }),
      });

      await service.resolveCustomDomain('Shop.EXAMPLE.COM');

      expect(mockModel.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          'customDomain.domain': 'shop.example.com',
        }),
      );
    });
  });
});
