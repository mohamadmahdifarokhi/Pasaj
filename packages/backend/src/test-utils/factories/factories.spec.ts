/**
 * Factory Tests
 *
 * Verifies that all test data factories produce valid, consistent data.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { UserFactory, resetUserCounter } from './user.factory';
import { ContentFactory, resetContentCounter } from './content.factory';
import { ProductFactory, resetProductCounter } from './product.factory';
import { StorefrontFactory, resetStorefrontCounter } from './storefront.factory';
import { SubscriptionFactory, resetSubscriptionCounter } from './subscription.factory';
import { UploadSessionFactory, resetUploadCounter } from './upload-session.factory';
import { AnalyticsEventFactory, resetAnalyticsCounter } from './analytics-event.factory';

describe('Test Data Factories', () => {
  beforeEach(() => {
    resetUserCounter();
    resetContentCounter();
    resetProductCounter();
    resetStorefrontCounter();
    resetSubscriptionCounter();
    resetUploadCounter();
    resetAnalyticsCounter();
  });

  describe('UserFactory', () => {
    it('should build a user with default values', () => {
      const user = UserFactory.build();

      expect(user.email).toMatch(/^user\d+@test\.pasaj\.ir$/);
      expect(user.passwordHash).toBeDefined();
      expect(user.phone).toMatch(/^\+9891\d{8}$/);
      expect(user.profile.username).toMatch(/^testuser\d+$/);
      expect(user.subscription.plan).toBe('free');
      expect(user.subscription.status).toBe('active');
      expect(user.settings.language).toBe('fa');
    });

    it('should accept overrides', () => {
      const user = UserFactory.build({
        email: 'custom@example.com',
        subscription: { plan: 'growth', status: 'active', currentPeriodEnd: new Date() },
      });

      expect(user.email).toBe('custom@example.com');
      expect(user.subscription.plan).toBe('growth');
    });

    it('should build multiple unique users', () => {
      const users = UserFactory.buildMany(3);

      expect(users).toHaveLength(3);
      const emails = users.map((u) => u.email);
      expect(new Set(emails).size).toBe(3);
    });

    it('should build a verified user', () => {
      const user = UserFactory.buildVerified();

      expect(user.instagram.verified).toBe(true);
      expect(user.instagram.verifiedAt).toBeInstanceOf(Date);
    });

    it('should build a user with specific tier', () => {
      const user = UserFactory.buildWithTier('enterprise');

      expect(user.subscription.plan).toBe('enterprise');
      expect(user.subscription.status).toBe('active');
    });
  });

  describe('ContentFactory', () => {
    it('should build video content with default values', () => {
      const content = ContentFactory.build();

      expect(content.type).toBe('video');
      expect(content.title).toMatch(/^محتوای تست \d+$/);
      expect(content.status).toBe('ready');
      expect(content.visibility).toBe('public');
      expect(content.metadata.format).toBe('mp4');
      expect(content.media.processed).toBeDefined();
      expect(content.media.processed!.length).toBe(3); // 1080p, 720p, 480p
    });

    it('should build image content', () => {
      const content = ContentFactory.buildImage();

      expect(content.type).toBe('image');
      expect(content.metadata.format).toBe('jpeg');
      expect(content.metadata.duration).toBeUndefined();
    });

    it('should build content in processing state', () => {
      const content = ContentFactory.buildProcessing();

      expect(content.status).toBe('processing');
    });

    it('should build content from Instagram', () => {
      const content = ContentFactory.buildFromInstagram();

      expect(content.source).toBe('instagram');
      expect(content.sourceMetadata).toBeDefined();
      expect(content.sourceMetadata!.instagramUrl).toMatch(/instagram\.com/);
    });
  });

  describe('ProductFactory', () => {
    it('should build a product with default values', () => {
      const product = ProductFactory.build();

      expect(product.name).toMatch(/^محصول تست \d+$/);
      expect(product.price).toBeGreaterThan(0);
      expect(product.currency).toBe('IRR');
      expect(product.status).toBe('active');
    });

    it('should build a product with variants', () => {
      const product = ProductFactory.buildWithVariants();

      expect(product.variants.length).toBe(3);
      expect(product.variants[0].options).toHaveProperty('size');
    });

    it('should build a product with inventory', () => {
      const product = ProductFactory.buildWithInventory(100);

      expect(product.inventory.tracked).toBe(true);
      expect(product.inventory.quantity).toBe(100);
    });

    it('should build a discounted product', () => {
      const product = ProductFactory.buildDiscounted({ price: 200000 });

      expect(product.price).toBe(200000);
      expect(product.compareAtPrice).toBeGreaterThan(product.price);
    });
  });

  describe('StorefrontFactory', () => {
    it('should build a storefront with default values', () => {
      const storefront = StorefrontFactory.build();

      expect(storefront.slug).toMatch(/^store\d+$/);
      expect(storefront.theme.fontFamily).toBe('Vazir');
      expect(storefront.theme.layout).toBe('grid');
      expect(storefront.settings.showProductPrices).toBe(true);
    });

    it('should build a storefront with custom domain', () => {
      const storefront = StorefrontFactory.buildWithCustomDomain();

      expect(storefront.customDomain).toBeDefined();
      expect(storefront.customDomain!.verified).toBe(true);
      expect(storefront.customDomain!.sslEnabled).toBe(true);
    });
  });

  describe('SubscriptionFactory', () => {
    it('should build a subscription with correct tier features', () => {
      const sub = SubscriptionFactory.build({ plan: 'growth' });

      expect(sub.plan).toBe('growth');
      expect(sub.features.maxStorageGB).toBe(150);
      expect(sub.features.customDomain).toBe(true);
      expect(sub.features.bulkImport).toBe(true);
    });

    it('should build a subscription near quota', () => {
      const sub = SubscriptionFactory.buildNearQuota({ plan: 'starter' });

      expect(sub.usage.storageUsedGB).toBeGreaterThan(40); // 85% of 50GB
    });

    it('should build a subscription over quota', () => {
      const sub = SubscriptionFactory.buildOverQuota({ plan: 'free' });

      expect(sub.usage.storageUsedGB).toBeGreaterThan(10); // Over 10GB free limit
    });
  });

  describe('UploadSessionFactory', () => {
    it('should build an upload session with correct chunk calculation', () => {
      const session = UploadSessionFactory.build({ fileSize: 25 * 1024 * 1024 });

      expect(session.totalChunks).toBe(5); // 25MB / 5MB chunks
      expect(session.status).toBe('initiated');
      expect(session.completedChunks).toHaveLength(0);
    });

    it('should build a partially completed session', () => {
      const session = UploadSessionFactory.buildPartial(50);

      expect(session.status).toBe('uploading');
      expect(session.completedChunks.length).toBeGreaterThan(0);
      expect(session.completedChunks.length).toBeLessThan(session.totalChunks);
    });

    it('should build a completed session', () => {
      const session = UploadSessionFactory.buildCompleted();

      expect(session.status).toBe('completed');
      expect(session.completedChunks.length).toBe(session.totalChunks);
    });
  });

  describe('AnalyticsEventFactory', () => {
    it('should build an analytics event with default values', () => {
      const event = AnalyticsEventFactory.build();

      expect(event.type).toBe('view');
      expect(event.metadata.country).toBe('IR');
      expect(event.metadata.device).toBeDefined();
      expect(event.sessionId).toBeDefined();
    });

    it('should build a time series of events', () => {
      const events = AnalyticsEventFactory.buildTimeSeries(10, {
        userId: 'user_1',
        contentId: 'content_1',
      });

      expect(events).toHaveLength(10);
      // Events should be in chronological order
      for (let i = 1; i < events.length; i++) {
        expect(events[i].timestamp.getTime()).toBeGreaterThanOrEqual(
          events[i - 1].timestamp.getTime(),
        );
      }
    });

    it('should build a product click event', () => {
      const event = AnalyticsEventFactory.buildProductClick();

      expect(event.type).toBe('product_click');
      expect(event.productId).toBeDefined();
    });
  });
});
