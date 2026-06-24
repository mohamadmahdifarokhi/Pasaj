export type SubscriptionPlan = 'free' | 'starter' | 'growth' | 'enterprise';
export type SubscriptionStatus = 'active' | 'cancelled' | 'expired' | 'suspended';
export interface User {
    id: string;
    email: string;
    phone: string;
    profile: UserProfile;
    instagram?: InstagramAccount;
    subscription: UserSubscription;
    settings: UserSettings;
    createdAt: Date;
    updatedAt: Date;
    lastLoginAt?: Date;
}
export interface UserProfile {
    displayName: string;
    username: string;
    avatar?: string;
    bio?: string;
    website?: string;
}
export interface InstagramAccount {
    username: string;
    verified: boolean;
    verifiedAt?: Date;
}
export interface UserSubscription {
    plan: SubscriptionPlan;
    status: SubscriptionStatus;
    currentPeriodEnd: Date;
}
export interface UserSettings {
    language: 'fa' | 'en';
    timezone: string;
    notifications: NotificationPreferences;
}
export interface NotificationPreferences {
    email: boolean;
    push: boolean;
    uploadComplete: boolean;
    storageWarning: boolean;
    subscriptionRenewal: boolean;
}
//# sourceMappingURL=user.types.d.ts.map