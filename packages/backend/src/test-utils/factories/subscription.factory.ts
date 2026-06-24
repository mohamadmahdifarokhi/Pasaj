/**
 * Subscription Factory
 *
 * Generates test subscription data with realistic tier configurations.
 */

export interface SubscriptionFactoryData {
  userId: string;
  plan: 'free' | 'starter' | 'growth' | 'enterprise';
  status: 'active' | 'cancelled' | 'expired' | 'suspended';
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  autoRenew: boolean;
  features: {
    maxStorageGB: number;
    maxVideos: number;
    maxProducts: number;
    customDomain: boolean;
    advancedAnalytics: boolean;
    prioritySupport: boolean;
    whiteLabel: boolean;
    apiAccess: boolean;
    bulkImport: boolean;
  };
  usage: {
    storageUsedGB: number;
    videoCount: number;
    productCount: number;
    monthlyViews: number;
    bandwidthUsedGB: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

/** Tier feature limits */
const TIER_FEATURES = {
  free: {
    maxStorageGB: 10,
    maxVideos: 50,
    maxProducts: 100,
    customDomain: false,
    advancedAnalytics: false,
    prioritySupport: false,
    whiteLabel: false,
    apiAccess: false,
    bulkImport: false,
  },
  starter: {
    maxStorageGB: 50,
    maxVideos: 500,
    maxProducts: 1000,
    customDomain: false,
    advancedAnalytics: false,
    prioritySupport: false,
    whiteLabel: false,
    apiAccess: false,
    bulkImport: false,
  },
  growth: {
    maxStorageGB: 150,
    maxVideos: 2000,
    maxProducts: 5000,
    customDomain: true,
    advancedAnalytics: true,
    prioritySupport: true,
    whiteLabel: false,
    apiAccess: true,
    bulkImport: true,
  },
  enterprise: {
    maxStorageGB: 999999, // Unlimited
    maxVideos: 999999,
    maxProducts: 999999,
    customDomain: true,
    advancedAnalytics: true,
    prioritySupport: true,
    whiteLabel: true,
    apiAccess: true,
    bulkImport: true,
  },
};

let _subscriptionCounter = 0;

function nextSubscriptionCounter(): number {
  return ++_subscriptionCounter;
}

export function resetSubscriptionCounter(): void {
  _subscriptionCounter = 0;
}

export const SubscriptionFactory = {
  /**
   * Build a single subscription data object with optional overrides.
   */
  build(overrides: Partial<SubscriptionFactoryData> = {}): SubscriptionFactoryData {
    const n = nextSubscriptionCounter();
    const now = new Date();
    const plan = overrides.plan || 'free';

    const base: SubscriptionFactoryData = {
      userId: overrides.userId || `user_${n}`,
      plan,
      status: overrides.status || 'active',
      currentPeriodStart: overrides.currentPeriodStart || new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000),
      currentPeriodEnd: overrides.currentPeriodEnd || new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000),
      autoRenew: overrides.autoRenew ?? true,
      features: {
        ...TIER_FEATURES[plan],
        ...overrides.features,
      },
      usage: {
        storageUsedGB: 0,
        videoCount: 0,
        productCount: 0,
        monthlyViews: 0,
        bandwidthUsedGB: 0,
        ...overrides.usage,
      },
      createdAt: overrides.createdAt || now,
      updatedAt: overrides.updatedAt || now,
    };

    return base;
  },

  /**
   * Build multiple subscription data objects.
   */
  buildMany(count: number, overrides: Partial<SubscriptionFactoryData> = {}): SubscriptionFactoryData[] {
    return Array.from({ length: count }, () => SubscriptionFactory.build(overrides));
  },

  /**
   * Build a subscription near its storage quota (80%+).
   */
  buildNearQuota(overrides: Partial<SubscriptionFactoryData> = {}): SubscriptionFactoryData {
    const plan = overrides.plan || 'starter';
    const maxStorage = TIER_FEATURES[plan].maxStorageGB;
    return SubscriptionFactory.build({
      ...overrides,
      plan,
      usage: {
        storageUsedGB: Math.round(maxStorage * 0.85),
        videoCount: 100,
        productCount: 50,
        monthlyViews: 1000,
        bandwidthUsedGB: 5,
        ...overrides.usage,
      },
    });
  },

  /**
   * Build a subscription that has exceeded its quota.
   */
  buildOverQuota(overrides: Partial<SubscriptionFactoryData> = {}): SubscriptionFactoryData {
    const plan = overrides.plan || 'free';
    const maxStorage = TIER_FEATURES[plan].maxStorageGB;
    return SubscriptionFactory.build({
      ...overrides,
      plan,
      usage: {
        storageUsedGB: maxStorage + 5,
        videoCount: 200,
        productCount: 100,
        monthlyViews: 5000,
        bandwidthUsedGB: 20,
        ...overrides.usage,
      },
    });
  },

  /**
   * Get the feature limits for a given tier.
   */
  getTierFeatures(tier: 'free' | 'starter' | 'growth' | 'enterprise') {
    return { ...TIER_FEATURES[tier] };
  },
};
