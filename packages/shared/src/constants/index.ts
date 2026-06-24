/**
 * Platform-wide constants
 */

export const SUPPORTED_IMAGE_FORMATS = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const SUPPORTED_VIDEO_FORMATS = ['video/mp4', 'video/quicktime', 'video/x-msvideo'] as const;

export const MAX_FILE_SIZE = {
  FREE: 500 * 1024 * 1024, // 500MB
  STARTER: 1024 * 1024 * 1024, // 1GB
  GROWTH: 2 * 1024 * 1024 * 1024, // 2GB
  ENTERPRISE: 5 * 1024 * 1024 * 1024, // 5GB
} as const;

export const STORAGE_QUOTA_GB = {
  FREE: 10,
  STARTER: 50,
  GROWTH: 150,
  ENTERPRISE: -1, // Unlimited
} as const;

// Map subscription plan names to storage quota tiers
export const PLAN_TO_QUOTA_TIER = {
  free: 'FREE',
  pro: 'GROWTH', // Pro plan uses Growth tier quota
  enterprise: 'ENTERPRISE',
} as const;

export const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB chunks for uploads

export const UPLOAD_SESSION_TTL = 24 * 60 * 60; // 24 hours in seconds

export const JWT_ACCESS_TOKEN_EXPIRY = '15m';
export const JWT_REFRESH_TOKEN_EXPIRY = '7d';

export const RATE_LIMITS = {
  LOGIN_ATTEMPTS: 5,
  LOGIN_WINDOW_MINUTES: 15,
  API_REQUESTS_PER_HOUR: 1000,
} as const;

export const PERSIAN_FONTS = ['Vazir', 'IRANSans', 'Shabnam', 'Samim'] as const;

export const DEFAULT_PAGINATION = {
  PAGE: 1,
  LIMIT: 20,
  MAX_LIMIT: 100,
} as const;
