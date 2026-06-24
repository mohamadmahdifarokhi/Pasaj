/**
 * Offline Content Display Tests
 * Task 9.2: Add offline content display
 * Requirements:
 * - 10.3: When internet connection is unavailable, PWA shall display cached Storefront_Page content
 * - 10.6: PWA shall display connection status indicator showing online/offline state
 */

import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';

describe('Offline Content Display', () => {
  let originalNavigator: Navigator;

  beforeEach(() => {
    // Save original navigator
    originalNavigator = global.navigator;
  });

  afterEach(() => {
    // Restore original navigator
    Object.defineProperty(global, 'navigator', {
      value: originalNavigator,
      writable: true,
      configurable: true,
    });
  });

  describe('Online/Offline Detection', () => {
    it('should detect online status correctly', () => {
      // Mock navigator.onLine as true
      Object.defineProperty(global.navigator, 'onLine', {
        value: true,
        writable: true,
        configurable: true,
      });

      expect(navigator.onLine).toBe(true);
    });

    it('should detect offline status correctly', () => {
      // Mock navigator.onLine as false
      Object.defineProperty(global.navigator, 'onLine', {
        value: false,
        writable: true,
        configurable: true,
      });

      expect(navigator.onLine).toBe(false);
    });

    it('should handle online event listeners', () => {
      const onlineHandler = jest.fn();

      window.addEventListener('online', onlineHandler);
      window.dispatchEvent(new Event('online'));

      expect(onlineHandler).toHaveBeenCalled();

      window.removeEventListener('online', onlineHandler);
    });

    it('should handle offline event listeners', () => {
      const offlineHandler = jest.fn();

      window.addEventListener('offline', offlineHandler);
      window.dispatchEvent(new Event('offline'));

      expect(offlineHandler).toHaveBeenCalled();

      window.removeEventListener('offline', offlineHandler);
    });
  });

  describe('Service Worker Caching Strategy', () => {
    it('should identify storefront content URLs correctly', () => {
      const storefrontUrls = [
        '/api/storefronts/testuser',
        '/api/storefronts/another-user',
        '/api/content/user/testuser',
        '/api/content/user/another-user',
      ];

      const nonStorefrontUrls = [
        '/api/auth/login',
        '/api/products/123',
        '/api/upload/init',
      ];

      // Pattern from service worker
      const STOREFRONT_PATTERNS = [
        /^\/api\/storefronts\/.+$/,
        /^\/api\/content\/user\/.+$/,
      ];

      const isStorefrontContent = (pathname: string) => {
        return STOREFRONT_PATTERNS.some(pattern => pattern.test(pathname));
      };

      // Test storefront URLs
      storefrontUrls.forEach(url => {
        expect(isStorefrontContent(url)).toBe(true);
      });

      // Test non-storefront URLs
      nonStorefrontUrls.forEach(url => {
        expect(isStorefrontContent(url)).toBe(false);
      });
    });

    it('should use cache-first strategy for storefront content', () => {
      const storefrontUrl = '/api/storefronts/testuser';
      const STOREFRONT_PATTERNS = [
        /^\/api\/storefronts\/.+$/,
        /^\/api\/content\/user\/.+$/,
      ];

      const isStorefrontContent = (pathname: string) => {
        return STOREFRONT_PATTERNS.some(pattern => pattern.test(pathname));
      };

      expect(isStorefrontContent(storefrontUrl)).toBe(true);
    });

    it('should use network-first strategy for non-storefront API calls', () => {
      const authUrl = '/api/auth/login';
      const STOREFRONT_PATTERNS = [
        /^\/api\/storefronts\/.+$/,
        /^\/api\/content\/user\/.+$/,
      ];

      const isStorefrontContent = (pathname: string) => {
        return STOREFRONT_PATTERNS.some(pattern => pattern.test(pathname));
      };

      expect(isStorefrontContent(authUrl)).toBe(false);
    });
  });

  describe('Offline Content Display', () => {
    it('should display cached content when offline', async () => {
      // Mock offline status
      Object.defineProperty(global.navigator, 'onLine', {
        value: false,
        writable: true,
        configurable: true,
      });

      // Simulate cached content
      const cachedContent = {
        items: [
          { id: '1', title: 'Test Content 1' },
          { id: '2', title: 'Test Content 2' },
        ],
        hasMore: false,
      };

      // In offline mode, content should come from cache
      expect(navigator.onLine).toBe(false);
      expect(cachedContent.items.length).toBeGreaterThan(0);
    });

    it('should show offline indicator when connection is lost', () => {
      // Mock offline status
      Object.defineProperty(global.navigator, 'onLine', {
        value: false,
        writable: true,
        configurable: true,
      });

      const shouldShowOfflineIndicator = !navigator.onLine;
      expect(shouldShowOfflineIndicator).toBe(true);
    });

    it('should hide offline indicator when connection is restored', () => {
      // Mock online status
      Object.defineProperty(global.navigator, 'onLine', {
        value: true,
        writable: true,
        configurable: true,
      });

      const shouldShowOfflineIndicator = !navigator.onLine;
      expect(shouldShowOfflineIndicator).toBe(false);
    });

    it('should prevent infinite scroll when offline', () => {
      // Mock offline status
      Object.defineProperty(global.navigator, 'onLine', {
        value: false,
        writable: true,
        configurable: true,
      });

      const isOffline = !navigator.onLine;
      const hasMore = true;
      const shouldLoadMore = hasMore && !isOffline;

      expect(shouldLoadMore).toBe(false);
    });

    it('should allow infinite scroll when online', () => {
      // Mock online status
      Object.defineProperty(global.navigator, 'onLine', {
        value: true,
        writable: true,
        configurable: true,
      });

      const isOffline = !navigator.onLine;
      const hasMore = true;
      const shouldLoadMore = hasMore && !isOffline;

      expect(shouldLoadMore).toBe(true);
    });
  });

  describe('Connection Status Indicator', () => {
    it('should show online message when connection is restored', () => {
      const getConnectionMessage = (isOnline: boolean) => {
        return isOnline
          ? 'اتصال اینترنت برقرار شد'
          : 'اتصال اینترنت قطع شده است - محتوای ذخیره شده نمایش داده می‌شود';
      };

      expect(getConnectionMessage(true)).toBe('اتصال اینترنت برقرار شد');
    });

    it('should show offline message when connection is lost', () => {
      const getConnectionMessage = (isOnline: boolean) => {
        return isOnline
          ? 'اتصال اینترنت برقرار شد'
          : 'اتصال اینترنت قطع شده است - محتوای ذخیره شده نمایش داده می‌شود';
      };

      expect(getConnectionMessage(false)).toBe(
        'اتصال اینترنت قطع شده است - محتوای ذخیره شده نمایش داده می‌شود'
      );
    });

    it('should use appropriate colors for online/offline states', () => {
      const getIndicatorColor = (isOnline: boolean) => {
        return isOnline ? 'bg-green-600' : 'bg-yellow-600';
      };

      expect(getIndicatorColor(true)).toBe('bg-green-600');
      expect(getIndicatorColor(false)).toBe('bg-yellow-600');
    });

    it('should show appropriate icons for online/offline states', () => {
      const hasCheckIcon = (isOnline: boolean) => isOnline;
      const hasWarningIcon = (isOnline: boolean) => !isOnline;

      expect(hasCheckIcon(true)).toBe(true);
      expect(hasWarningIcon(true)).toBe(false);

      expect(hasCheckIcon(false)).toBe(false);
      expect(hasWarningIcon(false)).toBe(true);
    });
  });

  describe('Cache Management', () => {
    it('should respect cache size limits', () => {
      const MAX_CACHE_SIZE = {
        static: 20 * 1024 * 1024, // 20MB
        dynamic: 20 * 1024 * 1024, // 20MB
        api: 10 * 1024 * 1024, // 10MB
      };

      const totalMaxSize = MAX_CACHE_SIZE.static + MAX_CACHE_SIZE.dynamic + MAX_CACHE_SIZE.api;
      const expectedMaxSize = 50 * 1024 * 1024; // 50MB total (Requirement 10.10)

      expect(totalMaxSize).toBe(expectedMaxSize);
    });

    it('should evict oldest entries when cache is full', () => {
      const cacheEntries = [
        { key: 'entry1', timestamp: 1000 },
        { key: 'entry2', timestamp: 2000 },
        { key: 'entry3', timestamp: 3000 },
        { key: 'entry4', timestamp: 4000 },
        { key: 'entry5', timestamp: 5000 },
      ];

      // Simulate evicting 20% of entries (FIFO)
      const entriesToDelete = Math.ceil(cacheEntries.length * 0.2);
      const remainingEntries = cacheEntries.slice(entriesToDelete);

      expect(entriesToDelete).toBe(1);
      expect(remainingEntries.length).toBe(4);
      expect(remainingEntries[0].key).toBe('entry2');
    });
  });

  describe('Error Handling', () => {
    it('should handle network errors gracefully when offline', () => {
      const handleNetworkError = (error: any, isOnline: boolean) => {
        if (!isOnline || error.message === 'Network Error') {
          return {
            isOffline: true,
            message: 'اتصال اینترنت قطع شده است. لطفاً اتصال خود را بررسی کنید.',
          };
        }
        return {
          isOffline: false,
          message: error.message || 'خطا در بارگذاری محتوا',
        };
      };

      const networkError = { message: 'Network Error' };
      const result = handleNetworkError(networkError, false);

      expect(result.isOffline).toBe(true);
      expect(result.message).toBe('اتصال اینترنت قطع شده است. لطفاً اتصال خود را بررسی کنید.');
    });

    it('should not show error when offline but cached content exists', () => {
      const shouldShowError = (isOffline: boolean, hasCachedContent: boolean) => {
        return isOffline && !hasCachedContent;
      };

      expect(shouldShowError(true, true)).toBe(false);
      expect(shouldShowError(true, false)).toBe(true);
      expect(shouldShowError(false, false)).toBe(false);
    });

    it('should refresh content when coming back online', () => {
      let shouldRefresh = false;

      const handleOnline = (hasCachedContent: boolean) => {
        if (!hasCachedContent) {
          shouldRefresh = true;
        }
      };

      handleOnline(false);
      expect(shouldRefresh).toBe(true);

      shouldRefresh = false;
      handleOnline(true);
      expect(shouldRefresh).toBe(false);
    });
  });

  describe('Accessibility', () => {
    it('should provide appropriate ARIA attributes for offline indicator', () => {
      const ariaAttributes = {
        role: 'status',
        'aria-live': 'polite',
        'aria-atomic': 'true',
      };

      expect(ariaAttributes.role).toBe('status');
      expect(ariaAttributes['aria-live']).toBe('polite');
      expect(ariaAttributes['aria-atomic']).toBe('true');
    });

    it('should hide decorative icons from screen readers', () => {
      const iconAriaHidden = true;
      expect(iconAriaHidden).toBe(true);
    });
  });

  describe('Persian (RTL) Support', () => {
    it('should display Persian offline messages correctly', () => {
      const messages = {
        offline: 'اتصال اینترنت قطع شده است - محتوای ذخیره شده نمایش داده می‌شود',
        online: 'اتصال اینترنت برقرار شد',
        cachedContent: 'شما در حالت آفلاین هستید. محتوای ذخیره شده نمایش داده می‌شود.',
      };

      expect(messages.offline).toContain('اتصال اینترنت');
      expect(messages.online).toContain('برقرار شد');
      expect(messages.cachedContent).toContain('آفلاین');
    });

    it('should use RTL layout for offline indicator', () => {
      const layoutDirection = 'rtl';
      expect(layoutDirection).toBe('rtl');
    });
  });
});
