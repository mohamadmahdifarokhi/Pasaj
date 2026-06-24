/**
 * Subscription and billing types
 */

export type SubscriptionTier = 'free' | 'starter' | 'growth' | 'enterprise';

export interface SubscriptionFeatures {
  maxStorageGB: number;
  maxVideos: number;
  maxProducts: number;
  customDomain: boolean;
  advancedAnalytics: boolean;
  prioritySupport: boolean;
  whiteLabel: boolean;
  apiAccess: boolean;
  bulkImport: boolean;
}

export interface UsageStats {
  storageUsedGB: number;
  videoCount: number;
  productCount: number;
  monthlyViews: number;
  bandwidthUsedGB: number;
}

export const SUBSCRIPTION_FEATURES: Record<SubscriptionTier, SubscriptionFeatures> = {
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
    maxVideos: 5000,
    maxProducts: 10000,
    customDomain: true,
    advancedAnalytics: true,
    prioritySupport: true,
    whiteLabel: false,
    apiAccess: true,
    bulkImport: true,
  },
  enterprise: {
    maxStorageGB: -1, // Unlimited
    maxVideos: -1,
    maxProducts: -1,
    customDomain: true,
    advancedAnalytics: true,
    prioritySupport: true,
    whiteLabel: true,
    apiAccess: true,
    bulkImport: true,
  },
};
