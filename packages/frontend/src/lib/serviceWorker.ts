// Service Worker Registration Utility
// Task 9.1: Implement service worker registration
// Requirements: 10.2, 10.7

/**
 * Register the service worker
 * This function should be called on the client side only
 */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  // Check if service workers are supported
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    console.log('[SW] Service workers are not supported');
    return null;
  }

  // Don't register in development mode
  if (process.env.NODE_ENV === 'development') {
    console.log('[SW] Service worker disabled in development mode');
    return null;
  }

  try {
    // Register the service worker
    const registration = await navigator.serviceWorker.register('/sw-custom.js', {
      scope: '/',
    });

    console.log('[SW] Service worker registered successfully:', registration.scope);

    // Check for updates periodically
    setInterval(() => {
      registration.update();
    }, 60 * 60 * 1000); // Check every hour

    // Handle updates
    registration.addEventListener('updatefound', () => {
      const newWorker = registration.installing;
      if (!newWorker) return;

      newWorker.addEventListener('statechange', () => {
        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
          // New service worker available
          console.log('[SW] New service worker available');

          // Notify user about update
          if (window.confirm('تحدیث جدید در دسترس است. آیا می‌خواهید صفحه را بارگذاری مجدد کنید؟')) {
            newWorker.postMessage({ type: 'SKIP_WAITING' });
            window.location.reload();
          }
        }
      });
    });

    // Handle controller change
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      console.log('[SW] Controller changed, reloading page');
      window.location.reload();
    });

    return registration;
  } catch (error) {
    console.error('[SW] Service worker registration failed:', error);
    return null;
  }
}

/**
 * Unregister the service worker
 */
export async function unregisterServiceWorker(): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return false;
  }

  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration) {
      const success = await registration.unregister();
      console.log('[SW] Service worker unregistered:', success);
      return success;
    }
    return false;
  } catch (error) {
    console.error('[SW] Service worker unregistration failed:', error);
    return false;
  }
}

/**
 * Check if service worker is registered and active
 */
export function isServiceWorkerActive(): boolean {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return false;
  }

  return !!navigator.serviceWorker.controller;
}

/**
 * Send a message to the service worker
 */
export async function sendMessageToServiceWorker(message: any): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  const registration = await navigator.serviceWorker.getRegistration();
  if (registration && registration.active) {
    registration.active.postMessage(message);
  }
}

/**
 * Clear all caches
 */
export async function clearAllCaches(): Promise<void> {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    // Send message to service worker to clear caches
    await sendMessageToServiceWorker({ type: 'CLEAR_CACHE' });

    // Also clear caches directly
    if ('caches' in window) {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames.map((cacheName) => caches.delete(cacheName))
      );
      console.log('[SW] All caches cleared');
    }
  } catch (error) {
    console.error('[SW] Failed to clear caches:', error);
  }
}

/**
 * Get cache storage usage
 */
export async function getCacheStorageUsage(): Promise<{
  usage: number;
  quota: number;
  percentage: number;
}> {
  if (typeof window === 'undefined' || !('storage' in navigator && 'estimate' in navigator.storage)) {
    return { usage: 0, quota: 0, percentage: 0 };
  }

  try {
    const estimate = await navigator.storage.estimate();
    const usage = estimate.usage || 0;
    const quota = estimate.quota || 0;
    const percentage = quota > 0 ? (usage / quota) * 100 : 0;

    return {
      usage,
      quota,
      percentage,
    };
  } catch (error) {
    console.error('[SW] Failed to get storage estimate:', error);
    return { usage: 0, quota: 0, percentage: 0 };
  }
}

/**
 * Check if the app is running in standalone mode (installed as PWA)
 */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  // Check if running in standalone mode
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches;

  // Check iOS standalone mode
  const isIOSStandalone = (window.navigator as any).standalone === true;

  return isStandalone || isIOSStandalone;
}

/**
 * Check if the app can be installed (PWA install prompt available)
 */
export function canInstallPWA(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  // Check if beforeinstallprompt event is supported
  return 'BeforeInstallPromptEvent' in window;
}

/**
 * Listen for online/offline events
 */
export function setupOnlineOfflineListeners(
  onOnline: () => void,
  onOffline: () => void
): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);

  // Return cleanup function
  return () => {
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
  };
}

/**
 * Get current online status
 */
export function isOnline(): boolean {
  if (typeof window === 'undefined') {
    return true;
  }

  return navigator.onLine;
}

/**
 * Cache statistics interface
 */
export interface CacheStats {
  totalSize: number;
  cacheStats: {
    [cacheName: string]: {
      size: number;
      entries: number;
    };
  };
}

/**
 * Monitor cache size and get detailed statistics
 * Task 9.6: Monitor cache storage size
 * Requirements: 10.10
 */
export async function monitorCacheSize(): Promise<CacheStats | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration || !registration.active) {
      console.warn('[SW] No active service worker found');
      return null;
    }

    // Create a message channel to receive response
    const messageChannel = new MessageChannel();

    // Return a promise that resolves when we get the response
    return new Promise((resolve, reject) => {
      // Set timeout for response
      const timeout = setTimeout(() => {
        reject(new Error('Cache monitoring timeout'));
      }, 5000);

      // Listen for response
      messageChannel.port1.onmessage = (event) => {
        clearTimeout(timeout);
        resolve(event.data);
      };

      // Send message to service worker
      if (registration.active) {
        registration.active.postMessage(
          { type: 'MONITOR_CACHE_SIZE' },
          [messageChannel.port2]
        );
      } else {
        reject(new Error('Service worker is not active'));
      }
    });
  } catch (error) {
    console.error('[SW] Failed to monitor cache size:', error);
    return null;
  }
}

/**
 * Trigger cleanup of old cached content
 * Task 9.6: Clean up old cached content
 * Requirements: 10.10
 */
export async function cleanupOldCache(): Promise<void> {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    await sendMessageToServiceWorker({ type: 'CLEANUP_OLD_CACHE' });
    console.log('[SW] Old cache cleanup triggered');
  } catch (error) {
    console.error('[SW] Failed to trigger cache cleanup:', error);
  }
}

/**
 * Get formatted cache size information
 * Returns human-readable cache size information
 */
export async function getCacheInfo(): Promise<{
  totalSizeMB: number;
  limitMB: number;
  usagePercentage: number;
  caches: Array<{
    name: string;
    sizeMB: number;
    entries: number;
  }>;
} | null> {
  const stats = await monitorCacheSize();
  if (!stats) {
    return null;
  }

  const limitMB = 50; // 50MB limit from Requirement 10.10
  const totalSizeMB = stats.totalSize / (1024 * 1024);
  const usagePercentage = (totalSizeMB / limitMB) * 100;

  const caches = Object.entries(stats.cacheStats).map(([name, cache]) => ({
    name,
    sizeMB: cache.size / (1024 * 1024),
    entries: cache.entries,
  }));

  return {
    totalSizeMB: parseFloat(totalSizeMB.toFixed(2)),
    limitMB,
    usagePercentage: parseFloat(usagePercentage.toFixed(1)),
    caches,
  };
}

/**
 * Check if cache is approaching limit (>80%)
 * Returns true if cache usage is above 80% of 50MB limit
 */
export async function isCacheNearLimit(): Promise<boolean> {
  const info = await getCacheInfo();
  if (!info) {
    return false;
  }

  return info.usagePercentage > 80;
}

/**
 * Setup periodic cache monitoring
 * Monitors cache size every interval and triggers cleanup if needed
 *
 * @param intervalMinutes - How often to check cache size (default: 30 minutes)
 * @param onWarning - Callback when cache is near limit
 * @returns Cleanup function to stop monitoring
 */
export function setupCacheMonitoring(
  intervalMinutes: number = 30,
  onWarning?: (info: Awaited<ReturnType<typeof getCacheInfo>>) => void
): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const checkCache = async () => {
    try {
      const info = await getCacheInfo();
      if (!info) {
        return;
      }

      console.log('[SW] Cache usage:', `${info.totalSizeMB.toFixed(2)}MB / ${info.limitMB}MB (${info.usagePercentage.toFixed(1)}%)`);

      // Trigger warning if near limit
      if (info.usagePercentage > 80 && onWarning) {
        onWarning(info);
      }

      // Trigger cleanup if over limit
      if (info.usagePercentage > 100) {
        console.warn('[SW] Cache over limit, triggering cleanup');
        await cleanupOldCache();
      }
    } catch (error) {
      console.error('[SW] Cache monitoring check failed:', error);
    }
  };

  // Run initial check
  checkCache();

  // Setup periodic checks
  const intervalId = setInterval(checkCache, intervalMinutes * 60 * 1000);

  // Return cleanup function
  return () => {
    clearInterval(intervalId);
  };
}
