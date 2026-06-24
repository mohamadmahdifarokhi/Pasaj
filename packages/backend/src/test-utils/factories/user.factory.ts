/**
 * User Factory
 *
 * Generates test user data with realistic defaults.
 * Supports all subscription tiers and verification states.
 */

import * as bcrypt from 'bcrypt';

export interface UserFactoryData {
  email: string;
  passwordHash: string;
  phone: string;
  profile: {
    displayName: string;
    username: string;
    avatar?: string;
    bio?: string;
  };
  instagram: {
    username?: string;
    verified: boolean;
    verifiedAt?: Date;
  };
  subscription: {
    plan: 'free' | 'starter' | 'growth' | 'enterprise';
    status: 'active' | 'cancelled' | 'expired';
    currentPeriodEnd: Date;
  };
  settings: {
    language: 'fa' | 'en';
    timezone: string;
    notifications: {
      email: boolean;
      push: boolean;
      sms: boolean;
    };
  };
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt: Date;
}

let _userCounter = 0;

function nextUserCounter(): number {
  return ++_userCounter;
}

/**
 * Reset the internal counter (useful in beforeEach hooks)
 */
export function resetUserCounter(): void {
  _userCounter = 0;
}

export const UserFactory = {
  /**
   * Build a single user data object with optional overrides.
   */
  build(overrides: Partial<UserFactoryData> = {}): UserFactoryData {
    const n = nextUserCounter();
    const now = new Date();

    return {
      email: overrides.email || `user${n}@test.pasaj.ir`,
      passwordHash: overrides.passwordHash || bcrypt.hashSync('TestPassword123!', 10),
      phone: overrides.phone || `+9891${String(n).padStart(8, '0')}`,
      profile: {
        displayName: `کاربر تست ${n}`,
        username: `testuser${n}`,
        avatar: undefined,
        bio: undefined,
        ...overrides.profile,
      },
      instagram: {
        username: `insta_user_${n}`,
        verified: false,
        verifiedAt: undefined,
        ...overrides.instagram,
      },
      subscription: {
        plan: 'free',
        status: 'active',
        currentPeriodEnd: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
        ...overrides.subscription,
      },
      settings: {
        language: 'fa',
        timezone: 'Asia/Tehran',
        notifications: {
          email: true,
          push: false,
          sms: false,
          ...overrides.settings?.notifications,
        },
        ...overrides.settings,
      },
      createdAt: overrides.createdAt || now,
      updatedAt: overrides.updatedAt || now,
      lastLoginAt: overrides.lastLoginAt || now,
    };
  },

  /**
   * Build multiple user data objects.
   */
  buildMany(count: number, overrides: Partial<UserFactoryData> = {}): UserFactoryData[] {
    return Array.from({ length: count }, () => UserFactory.build(overrides));
  },

  /**
   * Build a verified user (Instagram verified).
   */
  buildVerified(overrides: Partial<UserFactoryData> = {}): UserFactoryData {
    return UserFactory.build({
      ...overrides,
      instagram: {
        username: overrides.instagram?.username || `verified_insta_${nextUserCounter()}`,
        verified: true,
        verifiedAt: new Date(),
        ...overrides.instagram,
      },
    });
  },

  /**
   * Build a user with a specific subscription tier.
   */
  buildWithTier(
    tier: 'free' | 'starter' | 'growth' | 'enterprise',
    overrides: Partial<UserFactoryData> = {},
  ): UserFactoryData {
    return UserFactory.build({
      ...overrides,
      subscription: {
        plan: tier,
        status: 'active',
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        ...overrides.subscription,
      },
    });
  },

  /**
   * Build a user with an expired subscription.
   */
  buildExpired(overrides: Partial<UserFactoryData> = {}): UserFactoryData {
    return UserFactory.build({
      ...overrides,
      subscription: {
        plan: overrides.subscription?.plan || 'starter',
        status: 'expired',
        currentPeriodEnd: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        ...overrides.subscription,
      },
    });
  },
};
