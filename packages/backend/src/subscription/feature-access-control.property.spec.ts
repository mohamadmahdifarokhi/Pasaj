import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as fc from 'fast-check';
import { SubscriptionService } from './subscription.service';
import { Subscription, SubscriptionDocument } from '../schemas/subscription.schema';
import { User, UserDocument } from '../schemas/user.schema';
import { Content, ContentDocument } from '../schemas/content.schema';
import { RedisService } from '../redis/redis.service';
import {
  SubscriptionTier,
  SubscriptionFeatures,
  SUBSCRIPTION_FEATURES,
} from '@pasaj/shared';

/**
 * Property-Based Tests for Feature Access Control
 *
 * **Property 12: Feature Access Control**
 * **Validates: Requirements 13.2**
 *
 * This test verifies that users have access to features if and only if their
 * subscription tier includes that feature:
 * 1. For any feature and user, access is granted IFF the tier includes the feature
 * 2. Boolean features: access matches the feature flag value
 * 3. Numeric features: access is granted if value > 0 or -1 (unlimited)
 * 4. Feature access is consistent across all tiers
 *
 * The property ensures that the subscription tier enforcement correctly grants
 * or denies access to features based on the user's subscription tier.
 */
describe('SubscriptionService - Feature Access Control Property Tests', () => {
  let subscriptionService: SubscriptionService;
  let subscriptionModel: Model<SubscriptionDocument>;
  let userModel: Model<UserDocument>;
  let contentModel: Model<ContentDocument>;
  let redisService: RedisService;

  // In-memory storage for testing
  let subscriptions: Map<string, any>;
  let users: Map<string, any>;

  beforeEach(async () => {
    // Reset in-memory storage
    subscriptions = new Map();
    users = new Map();

    // Mock Subscription Model
    const mockSubscriptionModel = {
      findOne: jest.fn((query: any) => {
        const userId = query.userId?.toString();
        const subscription = subscriptions.get(userId);
        return {
          exec: jest.fn(() => Promise.resolve(subscription || null)),
        };
      }),
      create: jest.fn((data: any) => {
        const subscription = {
          ...data,
          _id: new Types.ObjectId(),
          save: jest.fn(function () {
            subscriptions.set(this.userId.toString(), this);
            return Promise.resolve(this);
          }),
        };
        subscriptions.set(data.userId.toString(), subscription);
        return Promise.resolve(subscription);
      }),
    };

    // Mock User Model
    const mockUserModel = {
      findById: jest.fn((id: string | Types.ObjectId) => {
        const idStr = id.toString();
        const user = users.get(idStr);
        return {
          exec: jest.fn(() => Promise.resolve(user || null)),
        };
      }),
    };

    // Mock Content Model
    const mockContentModel = {
      aggregate: jest.fn(() => ({
        exec: jest.fn(() => Promise.resolve([{ totalSize: 0 }])),
      })),
    };

    // Mock Redis Service
    const mockRedisService = {
      getJson: jest.fn((key: string) => {
        const userId = key.replace('subscription:', '');
        return Promise.resolve(subscriptions.get(userId) || null);
      }),
      setJson: jest.fn(() => Promise.resolve()),
      del: jest.fn(() => Promise.resolve()),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubscriptionService,
        {
          provide: getModelToken(Subscription.name),
          useValue: mockSubscriptionModel,
        },
        {
          provide: getModelToken(User.name),
          useValue: mockUserModel,
        },
        {
          provide: getModelToken(Content.name),
          useValue: mockContentModel,
        },
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
      ],
    }).compile();

    subscriptionService = module.get<SubscriptionService>(SubscriptionService);
    subscriptionModel = module.get<Model<SubscriptionDocument>>(
      getModelToken(Subscription.name),
    );
    userModel = module.get<Model<UserDocument>>(getModelToken(User.name));
    contentModel = module.get<Model<ContentDocument>>(getModelToken(Content.name));
    redisService = module.get<RedisService>(RedisService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Helper function to create a mock subscription
   */
  const createMockSubscription = (userId: string, tier: SubscriptionTier): any => {
    const features = SUBSCRIPTION_FEATURES[tier];
    const subscription = {
      _id: new Types.ObjectId(),
      userId: new Types.ObjectId(userId),
      plan: tier,
      status: 'active',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      autoRenew: true,
      features,
      usage: {
        storageUsedGB: 0,
        videoCount: 0,
        productCount: 0,
        monthlyViews: 0,
        bandwidthUsedGB: 0,
      },
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    subscriptions.set(userId, subscription);
    return subscription;
  };

  /**
   * Helper function to create a mock user
   */
  const createMockUser = (userId: string, tier: SubscriptionTier): any => {
    const user = {
      _id: new Types.ObjectId(userId),
      email: `user-${userId}@test.com`,
      phone: '09123456789',
      passwordHash: 'hashed',
      profile: {
        displayName: 'Test User',
        username: `user-${userId}`,
      },
      subscription: {
        plan: tier,
        status: 'active',
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
      settings: {
        language: 'fa',
        timezone: 'Asia/Tehran',
      },
      createdAt: new Date(),
      updatedAt: new Date(),
      lastLoginAt: new Date(),
    };
    users.set(userId, user);
    return user;
  };

  describe('Property 12: Feature Access Control', () => {
    /**
     * Custom arbitraries for generating test data
     */

    // Generate valid MongoDB ObjectId strings
    const objectIdArbitrary = fc
      .string({ minLength: 24, maxLength: 24 })
      .map((s) =>
        s
          .split('')
          .map((c) => c.charCodeAt(0).toString(16).padStart(2, '0'))
          .join('')
          .slice(0, 24),
      );

    // Generate subscription tiers
    const tierArbitrary = fc.constantFrom<SubscriptionTier>(
      'free',
      'starter',
      'growth',
      'enterprise',
    );

    // Generate feature names (all possible features from SubscriptionFeatures)
    const featureArbitrary = fc.constantFrom<keyof SubscriptionFeatures>(
      'maxStorageGB',
      'maxVideos',
      'maxProducts',
      'customDomain',
      'advancedAnalytics',
      'prioritySupport',
      'whiteLabel',
      'apiAccess',
      'bulkImport',
    );

    /**
     * Main property test: Feature access matches tier configuration
     */
    it(
      'should grant access if and only if the tier includes the feature',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            tierArbitrary,
            featureArbitrary,
            async (userId, tier, feature) => {
              // Create subscription for the user with the specified tier
              createMockSubscription(userId, tier);
              createMockUser(userId, tier);

              // Check feature access
              const hasAccess = await subscriptionService.checkFeatureAccess(userId, feature);

              // Get expected access from tier configuration
              const tierFeatures = SUBSCRIPTION_FEATURES[tier];
              const featureValue = tierFeatures[feature];

              // Determine expected access based on feature type
              let expectedAccess: boolean;
              if (typeof featureValue === 'boolean') {
                // Boolean features: access matches the value
                expectedAccess = featureValue;
              } else if (typeof featureValue === 'number') {
                // Numeric features: access if > 0 or -1 (unlimited)
                expectedAccess = featureValue === -1 || featureValue > 0;
              } else {
                expectedAccess = false;
              }

              // Property: Access should match expected access
              expect(hasAccess).toBe(expectedAccess);
            },
          ),
          { numRuns: 100 }, // Run 100 iterations as specified
        );
      },
      60000, // 60 second timeout for property-based test
    );

    /**
     * Property test: Boolean features are correctly enforced
     */
    it(
      'should correctly enforce boolean features across all tiers',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            tierArbitrary,
            async (userId, tier) => {
              // Create subscription
              createMockSubscription(userId, tier);
              createMockUser(userId, tier);

              // Test all boolean features
              const booleanFeatures: (keyof SubscriptionFeatures)[] = [
                'customDomain',
                'advancedAnalytics',
                'prioritySupport',
                'whiteLabel',
                'apiAccess',
                'bulkImport',
              ];

              for (const feature of booleanFeatures) {
                const hasAccess = await subscriptionService.checkFeatureAccess(userId, feature);
                const expectedAccess = SUBSCRIPTION_FEATURES[tier][feature] as boolean;

                // Property: Boolean feature access matches tier configuration
                expect(hasAccess).toBe(expectedAccess);
              }
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Numeric features are correctly enforced
     */
    it(
      'should correctly enforce numeric features across all tiers',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            tierArbitrary,
            async (userId, tier) => {
              // Create subscription
              createMockSubscription(userId, tier);
              createMockUser(userId, tier);

              // Test all numeric features
              const numericFeatures: (keyof SubscriptionFeatures)[] = [
                'maxStorageGB',
                'maxVideos',
                'maxProducts',
              ];

              for (const feature of numericFeatures) {
                const hasAccess = await subscriptionService.checkFeatureAccess(userId, feature);
                const featureValue = SUBSCRIPTION_FEATURES[tier][feature] as number;
                const expectedAccess = featureValue === -1 || featureValue > 0;

                // Property: Numeric feature access is true if value > 0 or -1
                expect(hasAccess).toBe(expectedAccess);
              }
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Free tier has most restrictive access
     */
    it(
      'should enforce that free tier has no premium features',
      async () => {
        await fc.assert(
          fc.asyncProperty(objectIdArbitrary, async (userId) => {
            // Create free tier subscription
            createMockSubscription(userId, 'free');
            createMockUser(userId, 'free');

            // Test premium features (should all be false for free tier)
            const premiumFeatures: (keyof SubscriptionFeatures)[] = [
              'customDomain',
              'advancedAnalytics',
              'prioritySupport',
              'whiteLabel',
              'apiAccess',
              'bulkImport',
            ];

            for (const feature of premiumFeatures) {
              const hasAccess = await subscriptionService.checkFeatureAccess(userId, feature);

              // Property: Free tier should not have access to premium features
              expect(hasAccess).toBe(false);
            }

            // Test basic features (should have access)
            const basicFeatures: (keyof SubscriptionFeatures)[] = [
              'maxStorageGB',
              'maxVideos',
              'maxProducts',
            ];

            for (const feature of basicFeatures) {
              const hasAccess = await subscriptionService.checkFeatureAccess(userId, feature);

              // Property: Free tier should have access to basic features
              expect(hasAccess).toBe(true);
            }
          }),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Enterprise tier has all features
     */
    it(
      'should enforce that enterprise tier has access to all features',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            featureArbitrary,
            async (userId, feature) => {
              // Create enterprise tier subscription
              createMockSubscription(userId, 'enterprise');
              createMockUser(userId, 'enterprise');

              // Check feature access
              const hasAccess = await subscriptionService.checkFeatureAccess(userId, feature);

              // Property: Enterprise tier should have access to all features
              expect(hasAccess).toBe(true);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Tier hierarchy is respected
     */
    it(
      'should respect tier hierarchy (higher tiers have more features)',
      async () => {
        await fc.assert(
          fc.asyncProperty(objectIdArbitrary, async (userId) => {
            // Define tier hierarchy
            const tiers: SubscriptionTier[] = ['free', 'starter', 'growth', 'enterprise'];

            // For each tier, count accessible features
            const accessCounts: number[] = [];

            for (const tier of tiers) {
              createMockSubscription(userId, tier);
              createMockUser(userId, tier);

              let accessCount = 0;
              const allFeatures: (keyof SubscriptionFeatures)[] = [
                'maxStorageGB',
                'maxVideos',
                'maxProducts',
                'customDomain',
                'advancedAnalytics',
                'prioritySupport',
                'whiteLabel',
                'apiAccess',
                'bulkImport',
              ];

              for (const feature of allFeatures) {
                const hasAccess = await subscriptionService.checkFeatureAccess(userId, feature);
                if (hasAccess) {
                  accessCount++;
                }
              }

              accessCounts.push(accessCount);
            }

            // Property: Higher tiers should have >= features than lower tiers
            for (let i = 1; i < accessCounts.length; i++) {
              expect(accessCounts[i]).toBeGreaterThanOrEqual(accessCounts[i - 1]);
            }
          }),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Feature access is consistent across multiple checks
     */
    it(
      'should return consistent results for repeated feature access checks',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            tierArbitrary,
            featureArbitrary,
            async (userId, tier, feature) => {
              // Create subscription
              createMockSubscription(userId, tier);
              createMockUser(userId, tier);

              // Check feature access multiple times
              const firstCheck = await subscriptionService.checkFeatureAccess(userId, feature);
              const secondCheck = await subscriptionService.checkFeatureAccess(userId, feature);
              const thirdCheck = await subscriptionService.checkFeatureAccess(userId, feature);

              // Property: All checks should return the same result
              expect(firstCheck).toBe(secondCheck);
              expect(secondCheck).toBe(thirdCheck);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Starter tier has more features than free but less than growth
     */
    it(
      'should enforce that starter tier is between free and growth',
      async () => {
        await fc.assert(
          fc.asyncProperty(objectIdArbitrary, async (userId) => {
            // Count features for each tier
            const countFeatures = async (tier: SubscriptionTier): Promise<number> => {
              createMockSubscription(userId, tier);
              createMockUser(userId, tier);

              let count = 0;
              const allFeatures: (keyof SubscriptionFeatures)[] = [
                'customDomain',
                'advancedAnalytics',
                'prioritySupport',
                'whiteLabel',
                'apiAccess',
                'bulkImport',
              ];

              for (const feature of allFeatures) {
                const hasAccess = await subscriptionService.checkFeatureAccess(userId, feature);
                if (hasAccess) {
                  count++;
                }
              }

              return count;
            };

            const freeCount = await countFeatures('free');
            const starterCount = await countFeatures('starter');
            const growthCount = await countFeatures('growth');

            // Property: Starter should have >= free and <= growth
            expect(starterCount).toBeGreaterThanOrEqual(freeCount);
            expect(starterCount).toBeLessThanOrEqual(growthCount);
          }),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Feature access for non-existent user returns false
     */
    it(
      'should handle non-existent users gracefully',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            featureArbitrary,
            async (userId, feature) => {
              // Don't create subscription or user

              // Property: Should throw error or return false for non-existent user
              await expect(
                subscriptionService.checkFeatureAccess(userId, feature),
              ).rejects.toThrow();
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Growth tier has bulk import access
     */
    it(
      'should grant bulk import access to growth and enterprise tiers only',
      async () => {
        await fc.assert(
          fc.asyncProperty(objectIdArbitrary, tierArbitrary, async (userId, tier) => {
            // Create subscription
            createMockSubscription(userId, tier);
            createMockUser(userId, tier);

            // Check bulk import access
            const hasAccess = await subscriptionService.checkFeatureAccess(userId, 'bulkImport');

            // Property: Only growth and enterprise should have bulk import
            const expectedAccess = tier === 'growth' || tier === 'enterprise';
            expect(hasAccess).toBe(expectedAccess);
          }),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Custom domain access for growth and enterprise only
     */
    it(
      'should grant custom domain access to growth and enterprise tiers only',
      async () => {
        await fc.assert(
          fc.asyncProperty(objectIdArbitrary, tierArbitrary, async (userId, tier) => {
            // Create subscription
            createMockSubscription(userId, tier);
            createMockUser(userId, tier);

            // Check custom domain access
            const hasAccess = await subscriptionService.checkFeatureAccess(userId, 'customDomain');

            // Property: Only growth and enterprise should have custom domain
            const expectedAccess = tier === 'growth' || tier === 'enterprise';
            expect(hasAccess).toBe(expectedAccess);
          }),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: White label is enterprise-only
     */
    it(
      'should grant white label access to enterprise tier only',
      async () => {
        await fc.assert(
          fc.asyncProperty(objectIdArbitrary, tierArbitrary, async (userId, tier) => {
            // Create subscription
            createMockSubscription(userId, tier);
            createMockUser(userId, tier);

            // Check white label access
            const hasAccess = await subscriptionService.checkFeatureAccess(userId, 'whiteLabel');

            // Property: Only enterprise should have white label
            const expectedAccess = tier === 'enterprise';
            expect(hasAccess).toBe(expectedAccess);
          }),
          { numRuns: 100 },
        );
      },
      60000,
    );

    /**
     * Property test: Feature access is independent of user ID
     */
    it(
      'should grant same feature access for different users with same tier',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary,
            objectIdArbitrary,
            tierArbitrary,
            featureArbitrary,
            async (userId1, userId2, tier, feature) => {
              // Ensure different user IDs
              fc.pre(userId1 !== userId2);

              // Create subscriptions for both users with same tier
              createMockSubscription(userId1, tier);
              createMockUser(userId1, tier);
              createMockSubscription(userId2, tier);
              createMockUser(userId2, tier);

              // Check feature access for both users
              const access1 = await subscriptionService.checkFeatureAccess(userId1, feature);
              const access2 = await subscriptionService.checkFeatureAccess(userId2, feature);

              // Property: Same tier should grant same access regardless of user
              expect(access1).toBe(access2);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );
  });
});
