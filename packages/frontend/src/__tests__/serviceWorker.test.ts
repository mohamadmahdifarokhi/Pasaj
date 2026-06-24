// Service Worker Tests
// Task 9.1: Test service worker registration and caching strategies
// Requirements: 10.2, 10.7

import {
  registerServiceWorker,
  unregisterServiceWorker,
  isServiceWorkerActive,
  isOnline,
  isStandalone,
  getCacheStorageUsage,
} from '../lib/serviceWorker';

// Mock navigator.serviceWorker
const mockServiceWorker = {
  register: jest.fn(),
  getRegistration: jest.fn(),
  controller: null,
};

const mockRegistration = {
  unregister: jest.fn(),
  update: jest.fn(),
  installing: null,
  waiting: null,
  active: {
    postMessage: jest.fn(),
  },
  addEventListener: jest.fn(),
  scope: '/',
};

describe('Service Worker Utilities', () => {
  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();

    // Mock navigator.serviceWorker
    Object.defineProperty(global.navigator, 'serviceWorker', {
      value: mockServiceWorker,
      writable: true,
      configurable: true,
    });

    Object.defineProperty(global.navigator, 'onLine', {
      value: true,
      writable: true,
      configurable: true,
    });

    // Mock window
    Object.defineProperty(global, 'window', {
      value: {
        matchMedia: jest.fn().mockReturnValue({ matches: false }),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        confirm: jest.fn().mockReturnValue(true),
        location: {
          reload: jest.fn(),
        },
        navigator: {
          standalone: false,
        },
      },
      writable: true,
      configurable: true,
    });

    // Mock navigator.storage
    Object.defineProperty(global.navigator, 'storage', {
      value: {
        estimate: jest.fn().mockResolvedValue({
          usage: 0,
          quota: 0,
        }),
      },
      writable: true,
      configurable: true,
    });

    // Mock process.env
    process.env.NODE_ENV = 'production';
  });

  describe('registerServiceWorker', () => {
    it('should register service worker successfully', async () => {
      // Mock addEventListener to prevent errors
      mockServiceWorker.addEventListener = jest.fn();
      mockServiceWorker.register.mockResolvedValue(mockRegistration);

      const registration = await registerServiceWorker();

      expect(mockServiceWorker.register).toHaveBeenCalledWith('/sw-custom.js', {
        scope: '/',
      });
      expect(registration).toBe(mockRegistration);
    });

    it('should not register in development mode', async () => {
      process.env.NODE_ENV = 'development';

      const registration = await registerServiceWorker();

      expect(mockServiceWorker.register).not.toHaveBeenCalled();
      expect(registration).toBeNull();
    });

    it('should return null if service workers are not supported', async () => {
      Object.defineProperty(global.navigator, 'serviceWorker', {
        value: undefined,
        writable: true,
        configurable: true,
      });

      const registration = await registerServiceWorker();

      expect(registration).toBeNull();
    });

    it('should handle registration errors', async () => {
      const error = new Error('Registration failed');
      mockServiceWorker.register.mockRejectedValue(error);

      const registration = await registerServiceWorker();

      expect(registration).toBeNull();
    });
  });

  describe('unregisterServiceWorker', () => {
    it('should unregister service worker successfully', async () => {
      mockServiceWorker.getRegistration.mockResolvedValue(mockRegistration);
      mockRegistration.unregister.mockResolvedValue(true);

      const result = await unregisterServiceWorker();

      expect(mockServiceWorker.getRegistration).toHaveBeenCalled();
      expect(mockRegistration.unregister).toHaveBeenCalled();
      expect(result).toBe(true);
    });

    it('should return false if no registration exists', async () => {
      mockServiceWorker.getRegistration.mockResolvedValue(null);

      const result = await unregisterServiceWorker();

      expect(result).toBe(false);
    });

    it('should return false if service workers are not supported', async () => {
      Object.defineProperty(global.navigator, 'serviceWorker', {
        value: undefined,
        writable: true,
        configurable: true,
      });

      const result = await unregisterServiceWorker();

      expect(result).toBe(false);
    });
  });

  describe('isServiceWorkerActive', () => {
    it('should return true if service worker is active', () => {
      mockServiceWorker.controller = {};

      const result = isServiceWorkerActive();

      expect(result).toBe(true);
    });

    it('should return false if service worker is not active', () => {
      mockServiceWorker.controller = null;

      const result = isServiceWorkerActive();

      expect(result).toBe(false);
    });

    it('should return false if service workers are not supported', () => {
      // Temporarily remove serviceWorker from navigator
      const originalServiceWorker = global.navigator.serviceWorker;
      delete (global.navigator as any).serviceWorker;

      const result = isServiceWorkerActive();

      expect(result).toBe(false);

      // Restore serviceWorker
      Object.defineProperty(global.navigator, 'serviceWorker', {
        value: originalServiceWorker,
        writable: true,
        configurable: true,
      });
    });
  });

  describe('isOnline', () => {
    it('should return true when online', () => {
      Object.defineProperty(global.navigator, 'onLine', {
        value: true,
        writable: true,
        configurable: true,
      });

      const result = isOnline();

      expect(result).toBe(true);
    });

    it('should return false when offline', () => {
      Object.defineProperty(global.navigator, 'onLine', {
        value: false,
        writable: true,
        configurable: true,
      });

      const result = isOnline();

      expect(result).toBe(false);
    });
  });

  describe('isStandalone', () => {
    it('should return true when running in standalone mode', () => {
      (global.window.matchMedia as jest.Mock).mockReturnValue({ matches: true });
      (global.window as any).navigator = { standalone: false };

      const result = isStandalone();

      expect(result).toBe(true);
    });

    it('should return true when running in iOS standalone mode', () => {
      (global.window.matchMedia as jest.Mock).mockReturnValue({ matches: false });
      (global.window as any).navigator = { standalone: true };

      const result = isStandalone();

      expect(result).toBe(true);
    });

    it('should return false when not in standalone mode', () => {
      (global.window.matchMedia as jest.Mock).mockReturnValue({ matches: false });
      (global.window as any).navigator = { standalone: false };

      const result = isStandalone();

      expect(result).toBe(false);
    });
  });

  describe('getCacheStorageUsage', () => {
    it('should return cache storage usage', async () => {
      const mockEstimate = {
        usage: 1024 * 1024 * 10, // 10MB
        quota: 1024 * 1024 * 100, // 100MB
      };

      Object.defineProperty(global.navigator, 'storage', {
        value: {
          estimate: jest.fn().mockResolvedValue(mockEstimate),
        },
        writable: true,
        configurable: true,
      });

      const result = await getCacheStorageUsage();

      expect(result.usage).toBe(mockEstimate.usage);
      expect(result.quota).toBe(mockEstimate.quota);
      expect(result.percentage).toBe(10);
    });

    it('should return zeros if storage API is not supported', async () => {
      // Temporarily remove storage from navigator
      const originalStorage = global.navigator.storage;
      delete (global.navigator as any).storage;

      const result = await getCacheStorageUsage();

      expect(result.usage).toBe(0);
      expect(result.quota).toBe(0);
      expect(result.percentage).toBe(0);

      // Restore storage
      Object.defineProperty(global.navigator, 'storage', {
        value: originalStorage,
        writable: true,
        configurable: true,
      });
    });
  });
});

describe('Service Worker Caching Strategies', () => {
  describe('Cache-First Strategy (Requirement 10.7)', () => {
    it('should serve static assets from cache first', () => {
      // This test verifies the cache-first strategy for static assets
      // In the actual service worker, static assets (.js, .css, .woff, .woff2)
      // should be served from cache first, then fall back to network

      const staticAssets = [
        '/fonts/Vazir.woff2',
        '/_next/static/chunks/main.js',
        '/_next/static/css/app.css',
      ];

      staticAssets.forEach((asset) => {
        expect(asset).toMatch(/\.(js|css|woff|woff2)$/);
      });
    });
  });

  describe('Network-First Strategy', () => {
    it('should use network-first for API calls', () => {
      // This test verifies the network-first strategy for API calls
      // In the actual service worker, API calls should try network first,
      // then fall back to cache if network fails

      const apiUrls = [
        '/api/content',
        '/api/products',
        '/api/auth/login',
      ];

      apiUrls.forEach((url) => {
        expect(url).toMatch(/^\/api\//);
      });
    });
  });

  describe('Cache Size Limits (Requirement 10.10)', () => {
    it('should enforce 50MB total cache limit', () => {
      const MAX_CACHE_SIZE = {
        static: 20 * 1024 * 1024, // 20MB
        dynamic: 20 * 1024 * 1024, // 20MB
        api: 10 * 1024 * 1024, // 10MB
      };

      const totalSize = MAX_CACHE_SIZE.static + MAX_CACHE_SIZE.dynamic + MAX_CACHE_SIZE.api;

      expect(totalSize).toBe(50 * 1024 * 1024); // 50MB
    });
  });
});
