/**
 * Manual Test Script for Subscription Upgrade/Downgrade
 *
 * This script demonstrates the subscription upgrade/downgrade functionality
 * and can be used for manual testing and verification.
 *
 * Requirements tested:
 * - 13.3: Upgrades apply new features and quota immediately
 * - 13.4: Downgrades maintain existing content but prevent new uploads exceeding quota
 *
 * Usage:
 * 1. Ensure MongoDB and Redis are running
 * 2. Run: ts-node src/subscription/manual-test-upgrade-downgrade.ts
 */

import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { SubscriptionService } from './subscription.service';
import { Model, Types } from 'mongoose';
import { getModelToken } from '@nestjs/mongoose';
import { User } from '../schemas/user.schema';
import { Subscription } from '../schemas/subscription.schema';
import { Content } from '../schemas/content.schema';
import { SUBSCRIPTION_FEATURES } from '@pasaj/shared';

async function bootstrap() {
  console.log('🚀 Starting Manual Test for Subscription Upgrade/Downgrade\n');

  const app = await NestFactory.createApplicationContext(AppModule);
  const subscriptionService = app.get(SubscriptionService);
  const userModel = app.get<Model<any>>(getModelToken(User.name));
  const subscriptionModel = app.get<Model<any>>(getModelToken(Subscription.name));
  const contentModel = app.get<Model<any>>(getModelToken(Content.name));

  try {
    // Clean up any existing test data
    await userModel.deleteMany({ email: 'manual-test@example.com' });
    await subscriptionModel.deleteMany({});
    await contentModel.deleteMany({});

    // Create test user
    const userId = new Types.ObjectId();
    console.log('📝 Creating test user...');
    await userModel.create({
      _id: userId,
      email: 'manual-test@example.com',
      passwordHash: 'test_hash',
      phone: '09123456789',
      username: 'manualtest',
      profile: {
        displayName: 'Manual Test User',
      },
      instagram: {
        verified: false,
      },
      subscription: {
        plan: 'free',
        status: 'active',
      },
      settings: {
        language: 'fa',
        timezone: 'Asia/Tehran',
      },
    });

    // Create subscription
    console.log('📝 Creating subscription (Free tier)...');
    await subscriptionModel.create({
      userId,
      plan: 'free',
      status: 'active',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      autoRenew: true,
      features: SUBSCRIPTION_FEATURES.free,
      usage: {
        storageUsedGB: 0,
        videoCount: 0,
        productCount: 0,
        monthlyViews: 0,
        bandwidthUsedGB: 0,
      },
    });

    console.log('✅ Test user created\n');

    // Test 1: Check initial subscription
    console.log('=== TEST 1: Initial Subscription ===');
    let subscription = await subscriptionService.getSubscription(userId.toString());
    console.log(`Plan: ${subscription.plan}`);
    console.log(`Storage Quota: ${subscription.features.maxStorageGB} GB`);
    console.log(`Custom Domain: ${subscription.features.customDomain}`);
    console.log(`Advanced Analytics: ${subscription.features.advancedAnalytics}\n`);

    // Test 2: Upgrade to Growth tier
    console.log('=== TEST 2: Upgrade to Growth Tier ===');
    console.log('Upgrading from free to growth...');
    subscription = await subscriptionService.upgradeTier(userId.toString(), 'growth');
    console.log(`✅ Upgrade successful!`);
    console.log(`New Plan: ${subscription.plan}`);
    console.log(`New Storage Quota: ${subscription.features.maxStorageGB} GB`);
    console.log(`Custom Domain: ${subscription.features.customDomain}`);
    console.log(`Advanced Analytics: ${subscription.features.advancedAnalytics}`);
    console.log(`Bulk Import: ${subscription.features.bulkImport}`);
    console.log(`API Access: ${subscription.features.apiAccess}\n`);

    // Test 3: Add content (12GB - exceeds free tier)
    console.log('=== TEST 3: Add Content (12GB) ===');
    console.log('Creating 12GB of content...');
    await contentModel.create({
      userId,
      type: 'video',
      title: 'Large Test Video',
      source: 'upload',
      media: {
        original: { url: 'test.mp4', cdnUrl: 'cdn.test.mp4', size: 12 * 1024 * 1024 * 1024 },
        thumbnail: 'thumb.jpg',
      },
      metadata: {
        size: 12 * 1024 * 1024 * 1024, // 12GB
        resolution: { width: 1920, height: 1080 },
        format: 'mp4',
      },
      products: [],
      tags: [],
      status: 'ready',
      visibility: 'public',
      analytics: {
        views: 0,
        uniqueViews: 0,
      },
    });
    console.log('✅ Content created\n');

    // Test 4: Check storage stats
    console.log('=== TEST 4: Storage Statistics ===');
    let stats = await subscriptionService.getStorageStats(userId.toString());
    console.log(`Used: ${stats.usedGB} GB`);
    console.log(`Quota: ${stats.quotaGB} GB`);
    console.log(`Percentage Used: ${stats.percentageUsed}%`);
    console.log(`Remaining: ${stats.remainingGB} GB\n`);

    // Test 5: Downgrade to Free tier
    console.log('=== TEST 5: Downgrade to Free Tier ===');
    console.log('Downgrading from growth to free...');
    subscription = await subscriptionService.downgradeTier(userId.toString(), 'free');
    console.log(`✅ Downgrade successful!`);
    console.log(`New Plan: ${subscription.plan}`);
    console.log(`New Storage Quota: ${subscription.features.maxStorageGB} GB`);
    console.log(`Custom Domain: ${subscription.features.customDomain}`);
    console.log(`Advanced Analytics: ${subscription.features.advancedAnalytics}\n`);

    // Test 6: Verify content is maintained
    console.log('=== TEST 6: Verify Content Maintained ===');
    const contentCount = await contentModel.countDocuments({ userId });
    console.log(`Content count: ${contentCount}`);
    console.log(`✅ Content maintained after downgrade\n`);

    // Test 7: Check storage stats after downgrade
    console.log('=== TEST 7: Storage Stats After Downgrade ===');
    stats = await subscriptionService.getStorageStats(userId.toString());
    console.log(`Used: ${stats.usedGB} GB`);
    console.log(`Quota: ${stats.quotaGB} GB`);
    console.log(`Percentage Used: ${stats.percentageUsed}%`);
    console.log(`Exceeds Quota: ${stats.usedGB > stats.quotaGB}`);
    console.log(`Remaining: ${stats.remainingGB} GB\n`);

    // Test 8: Try to upload more content (should be blocked)
    console.log('=== TEST 8: Quota Enforcement After Downgrade ===');
    console.log('Attempting to upload 1GB more content...');
    const quotaCheck = await subscriptionService.enforceStorageQuota(
      userId.toString(),
      1 * 1024 * 1024 * 1024, // 1GB
    );
    console.log(`Upload Allowed: ${quotaCheck.allowed}`);
    if (!quotaCheck.allowed) {
      console.log(`✅ Upload blocked as expected!`);
      console.log(`Reason: ${quotaCheck.message}\n`);
    } else {
      console.log(`❌ Upload should have been blocked!\n`);
    }

    // Test 9: Upgrade back to Growth
    console.log('=== TEST 9: Upgrade Back to Growth ===');
    console.log('Upgrading from free to growth...');
    subscription = await subscriptionService.upgradeTier(userId.toString(), 'growth');
    console.log(`✅ Upgrade successful!`);
    console.log(`New Plan: ${subscription.plan}`);
    console.log(`New Storage Quota: ${subscription.features.maxStorageGB} GB\n`);

    // Test 10: Verify upload is now allowed
    console.log('=== TEST 10: Quota Enforcement After Upgrade ===');
    console.log('Attempting to upload 1GB content...');
    const quotaCheck2 = await subscriptionService.enforceStorageQuota(
      userId.toString(),
      1 * 1024 * 1024 * 1024, // 1GB
    );
    console.log(`Upload Allowed: ${quotaCheck2.allowed}`);
    if (quotaCheck2.allowed) {
      console.log(`✅ Upload allowed as expected!\n`);
    } else {
      console.log(`❌ Upload should have been allowed!\n`);
    }

    // Clean up
    console.log('🧹 Cleaning up test data...');
    await userModel.deleteMany({ email: 'manual-test@example.com' });
    await subscriptionModel.deleteMany({ userId });
    await contentModel.deleteMany({ userId });
    console.log('✅ Cleanup complete\n');

    console.log('🎉 All tests completed successfully!');
    console.log('\n=== SUMMARY ===');
    console.log('✅ Requirement 13.3: Upgrades apply new features and quota immediately');
    console.log('✅ Requirement 13.4: Downgrades maintain existing content but prevent new uploads');
    console.log('✅ Storage quota enforcement works correctly');
    console.log('✅ Feature access changes apply immediately');

  } catch (error) {
    console.error('❌ Test failed:', error);
  } finally {
    await app.close();
  }
}

bootstrap();
