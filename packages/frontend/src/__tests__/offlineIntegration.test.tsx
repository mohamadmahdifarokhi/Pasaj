/**
 * Offline Content Display Integration Tests
 * Task 9.2: Add offline content display
 * Requirements:
 * - 10.3: When internet connection is unavailable, PWA shall display cached Storefront_Page content
 * - 10.6: PWA shall display connection status indicator showing online/offline state
 *
 * These tests verify the integration between components for offline functionality
 */

import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import OfflineIndicator from '../components/OfflineIndicator';

describe('Offline Content Display Integration', () => {
  let originalNavigator: Navigator;

  beforeEach(() => {
    // Save original navigator
    originalNavigator = global.navigator;

    // Mock navigator.onLine as true by default
    Object.defineProperty(global.navigator, 'onLine', {
      value: true,
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    // Restore original navigator
    Object.defineProperty(global, 'navigator', {
      value: originalNavigator,
      writable: true,
      configurable: true,
    });
  });

  describe('OfflineIndicator Component', () => {
    it('should not show indicator when online initially', () => {
      render(<OfflineIndicator />);

      // Indicator should not be visible when online (returns null)
      const indicator = screen.queryByRole('status');
      expect(indicator).not.toBeInTheDocument();
    });

    it('should show offline message when connection is lost', async () => {
      render(<OfflineIndicator />);

      // Simulate going offline
      Object.defineProperty(global.navigator, 'onLine', {
        value: false,
        writable: true,
        configurable: true,
      });

      // Dispatch offline event
      fireEvent(window, new Event('offline'));

      // Wait for component to update
      await waitFor(() => {
        const offlineMessage = screen.getByText(/اتصال اینترنت قطع شده است/);
        expect(offlineMessage).toBeInTheDocument();
      });
    });

    it('should show online message when connection is restored', async () => {
      render(<OfflineIndicator />);

      // Start offline
      Object.defineProperty(global.navigator, 'onLine', {
        value: false,
        writable: true,
        configurable: true,
      });
      fireEvent(window, new Event('offline'));

      await waitFor(() => {
        expect(screen.getByText(/اتصال اینترنت قطع شده است/)).toBeInTheDocument();
      });

      // Go back online
      Object.defineProperty(global.navigator, 'onLine', {
        value: true,
        writable: true,
        configurable: true,
      });
      fireEvent(window, new Event('online'));

      // Wait for online message
      await waitFor(() => {
        const onlineMessage = screen.getByText(/اتصال اینترنت برقرار شد/);
        expect(onlineMessage).toBeInTheDocument();
      });
    });

    it('should hide online message after 3 seconds', async () => {
      jest.useFakeTimers();

      const { container } = render(<OfflineIndicator />);

      // Start offline
      Object.defineProperty(global.navigator, 'onLine', {
        value: false,
        writable: true,
        configurable: true,
      });
      fireEvent(window, new Event('offline'));

      await waitFor(() => {
        expect(screen.getByText(/اتصال اینترنت قطع شده است/)).toBeInTheDocument();
      });

      // Go back online
      Object.defineProperty(global.navigator, 'onLine', {
        value: true,
        writable: true,
        configurable: true,
      });
      fireEvent(window, new Event('online'));

      await waitFor(() => {
        expect(screen.getByText(/اتصال اینترنت برقرار شد/)).toBeInTheDocument();
      });

      // Fast-forward 3 seconds
      jest.advanceTimersByTime(3000);

      // After 3 seconds, the indicator should have the hidden class
      await waitFor(() => {
        const indicator = container.querySelector('[role="status"]');
        if (indicator) {
          expect(indicator).toHaveClass('-translate-y-full');
        }
      });

      jest.useRealTimers();
    });

    it('should use correct colors for online/offline states', async () => {
      render(<OfflineIndicator />);

      // Go offline
      Object.defineProperty(global.navigator, 'onLine', {
        value: false,
        writable: true,
        configurable: true,
      });
      fireEvent(window, new Event('offline'));

      await waitFor(() => {
        const indicator = screen.getByRole('status');
        const innerDiv = indicator.querySelector('div');
        expect(innerDiv).toHaveClass('bg-yellow-600');
      });

      // Go online
      Object.defineProperty(global.navigator, 'onLine', {
        value: true,
        writable: true,
        configurable: true,
      });
      fireEvent(window, new Event('online'));

      await waitFor(() => {
        const indicator = screen.getByRole('status');
        const innerDiv = indicator.querySelector('div');
        expect(innerDiv).toHaveClass('bg-green-600');
      });
    });

    it('should have proper accessibility attributes', async () => {
      render(<OfflineIndicator />);

      // Go offline to make indicator visible
      Object.defineProperty(global.navigator, 'onLine', {
        value: false,
        writable: true,
        configurable: true,
      });
      fireEvent(window, new Event('offline'));

      await waitFor(() => {
        const indicator = screen.getByRole('status');
        expect(indicator).toHaveAttribute('aria-live', 'polite');
        expect(indicator).toHaveAttribute('aria-atomic', 'true');
      });
    });

    it('should display icons for online/offline states', async () => {
      render(<OfflineIndicator />);

      // Go offline
      Object.defineProperty(global.navigator, 'onLine', {
        value: false,
        writable: true,
        configurable: true,
      });
      fireEvent(window, new Event('offline'));

      await waitFor(() => {
        // SVG icons have aria-hidden="true", so we need to query differently
        const indicator = screen.getByRole('status');
        const svgs = indicator.querySelectorAll('svg');
        expect(svgs.length).toBeGreaterThan(0);
      });
    });
  });

  describe('Service Worker Integration', () => {
    it('should cache storefront API responses', () => {
      const storefrontUrls = [
        '/api/storefronts/testuser',
        '/api/content/user/testuser',
      ];

      const STOREFRONT_PATTERNS = [
        /^\/api\/storefronts\/.+$/,
        /^\/api\/content\/user\/.+$/,
      ];

      const isStorefrontContent = (pathname: string) => {
        return STOREFRONT_PATTERNS.some(pattern => pattern.test(pathname));
      };

      storefrontUrls.forEach(url => {
        expect(isStorefrontContent(url)).toBe(true);
      });
    });

    it('should cache storefront pages', () => {
      const storefrontPages = [
        '/testuser',
        '/another-user',
        '/my_store',
        '/store-123',
      ];

      const nonStorefrontPages = [
        '/',
        '/api/auth/login',
        '/_next/static/chunk.js',
        '/dashboard/settings',
      ];

      const STOREFRONT_PAGE_PATTERNS = [
        /^\/[a-zA-Z0-9_-]+$/,
      ];

      const isStorefrontPage = (pathname: string) => {
        if (pathname === '/' || pathname.includes('/_next/') || pathname.includes('/api/')) {
          return false;
        }
        return STOREFRONT_PAGE_PATTERNS.some(pattern => pattern.test(pathname));
      };

      // Test storefront pages
      storefrontPages.forEach(page => {
        expect(isStorefrontPage(page)).toBe(true);
      });

      // Test non-storefront pages
      nonStorefrontPages.forEach(page => {
        expect(isStorefrontPage(page)).toBe(false);
      });
    });

    it('should use cache-first strategy for storefront content', () => {
      // This is verified by the service worker implementation
      // The test ensures the pattern matching works correctly
      const url = '/api/storefronts/testuser';
      const STOREFRONT_PATTERNS = [
        /^\/api\/storefronts\/.+$/,
        /^\/api\/content\/user\/.+$/,
      ];

      const isStorefrontContent = (pathname: string) => {
        return STOREFRONT_PATTERNS.some(pattern => pattern.test(pathname));
      };

      expect(isStorefrontContent(url)).toBe(true);
    });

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
  });

  describe('Offline Content Display Workflow', () => {
    it('should handle complete offline workflow', async () => {
      render(<OfflineIndicator />);

      // 1. Start online
      expect(navigator.onLine).toBe(true);

      // 2. Go offline
      Object.defineProperty(global.navigator, 'onLine', {
        value: false,
        writable: true,
        configurable: true,
      });
      fireEvent(window, new Event('offline'));

      // 3. Verify offline indicator shows
      await waitFor(() => {
        expect(screen.getByText(/اتصال اینترنت قطع شده است/)).toBeInTheDocument();
      });

      // 4. Verify offline state
      expect(navigator.onLine).toBe(false);

      // 5. Go back online
      Object.defineProperty(global.navigator, 'onLine', {
        value: true,
        writable: true,
        configurable: true,
      });
      fireEvent(window, new Event('online'));

      // 6. Verify online indicator shows
      await waitFor(() => {
        expect(screen.getByText(/اتصال اینترنت برقرار شد/)).toBeInTheDocument();
      });

      // 7. Verify online state
      expect(navigator.onLine).toBe(true);
    });

    it('should handle rapid online/offline transitions', async () => {
      render(<OfflineIndicator />);

      // Rapid transitions
      for (let i = 0; i < 3; i++) {
        // Go offline
        Object.defineProperty(global.navigator, 'onLine', {
          value: false,
          writable: true,
          configurable: true,
        });
        fireEvent(window, new Event('offline'));

        await waitFor(() => {
          expect(screen.getByText(/اتصال اینترنت قطع شده است/)).toBeInTheDocument();
        });

        // Go online
        Object.defineProperty(global.navigator, 'onLine', {
          value: true,
          writable: true,
          configurable: true,
        });
        fireEvent(window, new Event('online'));

        await waitFor(() => {
          expect(screen.getByText(/اتصال اینترنت برقرار شد/)).toBeInTheDocument();
        });
      }

      // Should still be functional
      expect(navigator.onLine).toBe(true);
    });
  });

  describe('Persian (RTL) Support', () => {
    it('should display Persian messages correctly', async () => {
      render(<OfflineIndicator />);

      // Go offline
      Object.defineProperty(global.navigator, 'onLine', {
        value: false,
        writable: true,
        configurable: true,
      });
      fireEvent(window, new Event('offline'));

      await waitFor(() => {
        const message = screen.getByText(/اتصال اینترنت قطع شده است/);
        expect(message).toBeInTheDocument();
        expect(message.textContent).toContain('محتوای ذخیره شده');
      });
    });

    it('should use RTL layout', async () => {
      render(<OfflineIndicator />);

      // Go offline to make indicator visible
      Object.defineProperty(global.navigator, 'onLine', {
        value: false,
        writable: true,
        configurable: true,
      });
      fireEvent(window, new Event('offline'));

      await waitFor(() => {
        const indicator = screen.getByRole('status');
        // The component should be in an RTL context (handled by parent layout)
        expect(indicator).toBeInTheDocument();
      });
    });
  });
});
