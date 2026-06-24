/**
 * Push Notifications Tests
 *
 * Task 9.5: Implement push notifications
 * Requirement 10.9: Support push notifications for important updates when online
 */

import {
  isPushNotificationSupported,
  getNotificationPermission,
  areNotificationsEnabled,
  requestNotificationPermission,
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
  getCurrentPushSubscription,
  isPushSubscribed,
  sendTestNotification,
} from '../pushNotifications';

// Mock global objects
const mockServiceWorker = {
  ready: Promise.resolve({
    pushManager: {
      subscribe: jest.fn(),
      getSubscription: jest.fn(),
    },
    showNotification: jest.fn(),
  }),
  addEventListener: jest.fn(),
};

const mockNotification = {
  permission: 'default' as NotificationPermission,
  requestPermission: jest.fn(),
};

const mockPushSubscription = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/test-endpoint',
  keys: {
    p256dh: 'test-p256dh-key',
    auth: 'test-auth-key',
  },
  toJSON: jest.fn().mockReturnValue({
    endpoint: 'https://fcm.googleapis.com/fcm/send/test-endpoint',
    keys: {
      p256dh: 'test-p256dh-key',
      auth: 'test-auth-key',
    },
  }),
  unsubscribe: jest.fn(),
};

// Setup global mocks
beforeAll(() => {
  // Mock navigator
  Object.defineProperty(global, 'navigator', {
    value: {
      serviceWorker: mockServiceWorker,
    },
    writable: true,
    configurable: true,
  });

  // Mock Notification globally
  (global as any).Notification = mockNotification;

  // Mock window
  Object.defineProperty(global, 'window', {
    value: {
      Notification: mockNotification,
      PushManager: {},
      atob: (str: string) => Buffer.from(str, 'base64').toString('binary'),
    },
    writable: true,
    configurable: true,
  });

  // Mock fetch
  global.fetch = jest.fn();
});

beforeEach(() => {
  jest.clearAllMocks();
  mockNotification.permission = 'default';
  mockNotification.requestPermission.mockReset();
  mockPushSubscription.unsubscribe.mockReset();
  mockPushSubscription.toJSON.mockReturnValue({
    endpoint: 'https://fcm.googleapis.com/fcm/send/test-endpoint',
    keys: {
      p256dh: 'test-p256dh-key',
      auth: 'test-auth-key',
    },
  });
});

describe('isPushNotificationSupported', () => {
  it('should return true when all APIs are supported', () => {
    expect(isPushNotificationSupported()).toBe(true);
  });

  it('should return false when service worker is not supported', () => {
    const originalServiceWorker = (global.navigator as any).serviceWorker;
    delete (global.navigator as any).serviceWorker;

    expect(isPushNotificationSupported()).toBe(false);

    (global.navigator as any).serviceWorker = originalServiceWorker;
  });
});

describe('getNotificationPermission', () => {
  it('should return current notification permission', () => {
    mockNotification.permission = 'granted';
    expect(getNotificationPermission()).toBe('granted');

    mockNotification.permission = 'denied';
    expect(getNotificationPermission()).toBe('denied');

    mockNotification.permission = 'default';
    expect(getNotificationPermission()).toBe('default');
  });
});

describe('areNotificationsEnabled', () => {
  it('should return true when permission is granted', () => {
    mockNotification.permission = 'granted';
    expect(areNotificationsEnabled()).toBe(true);
  });

  it('should return false when permission is not granted', () => {
    mockNotification.permission = 'denied';
    expect(areNotificationsEnabled()).toBe(false);

    mockNotification.permission = 'default';
    expect(areNotificationsEnabled()).toBe(false);
  });
});

describe('requestNotificationPermission', () => {
  it('should request permission and return result', async () => {
    mockNotification.requestPermission.mockResolvedValue('granted');

    const result = await requestNotificationPermission();

    expect(mockNotification.requestPermission).toHaveBeenCalled();
    expect(result).toBe('granted');
  });

  it('should return granted if already granted', async () => {
    mockNotification.permission = 'granted';

    const result = await requestNotificationPermission();

    expect(mockNotification.requestPermission).not.toHaveBeenCalled();
    expect(result).toBe('granted');
  });

  it('should handle errors', async () => {
    mockNotification.requestPermission.mockRejectedValue(new Error('Permission denied'));

    const result = await requestNotificationPermission();

    expect(result).toBe('denied');
  });
});

describe('subscribeToPushNotifications', () => {
  const mockAuthToken = 'test-auth-token';

  beforeEach(() => {
    mockNotification.permission = 'granted';
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ publicKey: 'test-public-key' }),
    });
  });

  it('should subscribe to push notifications', async () => {
    const mockRegistration = {
      pushManager: {
        subscribe: jest.fn().mockResolvedValue(mockPushSubscription),
      },
    };

    mockServiceWorker.ready = Promise.resolve(mockRegistration as any);

    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ publicKey: 'BNoBQMZXWCpZwsLEXFKUPzc6-uowO9wXvWh8AtZiS7vc6o34dDxDpPkYtzUlp60JQsEgZs4iJDoPiyc1hklRuGA' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: 'Subscribed', subscriptionId: 'test-id' }),
      });

    const result = await subscribeToPushNotifications(mockAuthToken);

    expect(result).toBeDefined();
    expect(mockRegistration.pushManager.subscribe).toHaveBeenCalled();
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('should return null if permission is not granted', async () => {
    mockNotification.permission = 'denied';
    mockNotification.requestPermission.mockResolvedValue('denied');

    const result = await subscribeToPushNotifications(mockAuthToken);

    expect(result).toBeNull();
  });

  it('should handle subscription errors', async () => {
    const mockRegistration = {
      pushManager: {
        subscribe: jest.fn().mockRejectedValue(new Error('Subscription failed')),
      },
    };

    mockServiceWorker.ready = Promise.resolve(mockRegistration as any);

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ publicKey: 'test-public-key' }),
    });

    const result = await subscribeToPushNotifications(mockAuthToken);

    expect(result).toBeNull();
  });
});

describe('unsubscribeFromPushNotifications', () => {
  const mockAuthToken = 'test-auth-token';

  it('should unsubscribe from push notifications', async () => {
    const mockRegistration = {
      pushManager: {
        getSubscription: jest.fn().mockResolvedValue(mockPushSubscription),
      },
    };

    mockServiceWorker.ready = Promise.resolve(mockRegistration as any);
    mockPushSubscription.unsubscribe.mockResolvedValue(true);

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ message: 'Unsubscribed' }),
    });

    const result = await unsubscribeFromPushNotifications(mockAuthToken);

    expect(result).toBe(true);
    expect(mockPushSubscription.unsubscribe).toHaveBeenCalled();
    expect(global.fetch).toHaveBeenCalled();
  });

  it('should return true if no subscription exists', async () => {
    const mockRegistration = {
      pushManager: {
        getSubscription: jest.fn().mockResolvedValue(null),
      },
    };

    mockServiceWorker.ready = Promise.resolve(mockRegistration as any);

    const result = await unsubscribeFromPushNotifications(mockAuthToken);

    expect(result).toBe(true);
  });

  it('should handle unsubscribe errors', async () => {
    const mockRegistration = {
      pushManager: {
        getSubscription: jest.fn().mockResolvedValue(mockPushSubscription),
      },
    };

    mockServiceWorker.ready = Promise.resolve(mockRegistration as any);
    mockPushSubscription.unsubscribe.mockRejectedValue(new Error('Unsubscribe failed'));

    const result = await unsubscribeFromPushNotifications(mockAuthToken);

    expect(result).toBe(false);
  });
});

describe('getCurrentPushSubscription', () => {
  it('should return current subscription', async () => {
    const mockRegistration = {
      pushManager: {
        getSubscription: jest.fn().mockResolvedValue(mockPushSubscription),
      },
    };

    mockServiceWorker.ready = Promise.resolve(mockRegistration as any);

    const result = await getCurrentPushSubscription();

    expect(result).toBe(mockPushSubscription);
  });

  it('should return null if no subscription exists', async () => {
    const mockRegistration = {
      pushManager: {
        getSubscription: jest.fn().mockResolvedValue(null),
      },
    };

    mockServiceWorker.ready = Promise.resolve(mockRegistration as any);

    const result = await getCurrentPushSubscription();

    expect(result).toBeNull();
  });
});

describe('isPushSubscribed', () => {
  it('should return true when subscribed and permission granted', async () => {
    mockNotification.permission = 'granted';

    const mockRegistration = {
      pushManager: {
        getSubscription: jest.fn().mockResolvedValue(mockPushSubscription),
      },
    };

    mockServiceWorker.ready = Promise.resolve(mockRegistration as any);

    const result = await isPushSubscribed();

    expect(result).toBe(true);
  });

  it('should return false when not subscribed', async () => {
    mockNotification.permission = 'granted';

    const mockRegistration = {
      pushManager: {
        getSubscription: jest.fn().mockResolvedValue(null),
      },
    };

    mockServiceWorker.ready = Promise.resolve(mockRegistration as any);

    const result = await isPushSubscribed();

    expect(result).toBe(false);
  });

  it('should return false when permission not granted', async () => {
    mockNotification.permission = 'denied';

    const mockRegistration = {
      pushManager: {
        getSubscription: jest.fn().mockResolvedValue(mockPushSubscription),
      },
    };

    mockServiceWorker.ready = Promise.resolve(mockRegistration as any);

    const result = await isPushSubscribed();

    expect(result).toBe(false);
  });
});

describe('sendTestNotification', () => {
  const mockAuthToken = 'test-auth-token';

  it('should send test notification successfully', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ message: 'Test sent', sent: 1, failed: 0 }),
    });

    const result = await sendTestNotification(mockAuthToken);

    expect(result).toBe(true);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/notifications/push/test'),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: `Bearer ${mockAuthToken}`,
        }),
      })
    );
  });

  it('should return false when no notifications sent', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ message: 'Test sent', sent: 0, failed: 1 }),
    });

    const result = await sendTestNotification(mockAuthToken);

    expect(result).toBe(false);
  });

  it('should handle errors', async () => {
    (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

    const result = await sendTestNotification(mockAuthToken);

    expect(result).toBe(false);
  });
});
