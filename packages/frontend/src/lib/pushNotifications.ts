/**
 * Push Notifications Utility
 *
 * Task 9.5: Implement push notifications
 * Requirement 10.9: Support push notifications for important updates when online
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

/**
 * Check if push notifications are supported
 */
export function isPushNotificationSupported(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  return (
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

/**
 * Get current notification permission status
 */
export function getNotificationPermission(): NotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'default';
  }

  return Notification.permission;
}

/**
 * Check if notifications are enabled (permission granted)
 */
export function areNotificationsEnabled(): boolean {
  return getNotificationPermission() === 'granted';
}

/**
 * Request notification permission from the user
 * Returns the permission status after the request
 */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!isPushNotificationSupported()) {
    console.warn('[Push] Push notifications are not supported');
    return 'denied';
  }

  if (getNotificationPermission() === 'granted') {
    console.log('[Push] Notification permission already granted');
    return 'granted';
  }

  try {
    const permission = await Notification.requestPermission();
    console.log('[Push] Notification permission:', permission);
    return permission;
  } catch (error) {
    console.error('[Push] Failed to request notification permission:', error);
    return 'denied';
  }
}

/**
 * Get VAPID public key from the server
 */
async function getVapidPublicKey(): Promise<string> {
  try {
    const response = await fetch(`${API_BASE_URL}/notifications/push/vapid-public-key`);
    if (!response.ok) {
      throw new Error('Failed to get VAPID public key');
    }

    const data = await response.json();
    return data.publicKey;
  } catch (error) {
    console.error('[Push] Failed to get VAPID public key:', error);
    throw error;
  }
}

/**
 * Convert base64 string to Uint8Array
 * Required for VAPID key conversion
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/\-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }

  return outputArray;
}

/**
 * Subscribe to push notifications
 * Requests permission, subscribes with service worker, and sends subscription to server
 */
export async function subscribeToPushNotifications(
  authToken: string
): Promise<PushSubscription | null> {
  if (!isPushNotificationSupported()) {
    console.warn('[Push] Push notifications are not supported');
    return null;
  }

  try {
    // Request permission
    const permission = await requestNotificationPermission();
    if (permission !== 'granted') {
      console.warn('[Push] Notification permission not granted');
      return null;
    }

    // Get service worker registration
    const registration = await navigator.serviceWorker.ready;
    if (!registration) {
      throw new Error('Service worker not registered');
    }

    // Get VAPID public key
    const vapidPublicKey = await getVapidPublicKey();
    const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);

    // Subscribe to push notifications
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey as BufferSource,
    });

    console.log('[Push] Push subscription created:', subscription);

    // Send subscription to server
    const response = await fetch(`${API_BASE_URL}/notifications/push/subscribe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(subscription.toJSON()),
    });

    if (!response.ok) {
      throw new Error('Failed to send subscription to server');
    }

    const data = await response.json();
    console.log('[Push] Subscription sent to server:', data);

    return subscription;
  } catch (error) {
    console.error('[Push] Failed to subscribe to push notifications:', error);
    return null;
  }
}

/**
 * Unsubscribe from push notifications
 */
export async function unsubscribeFromPushNotifications(
  authToken: string
): Promise<boolean> {
  if (!isPushNotificationSupported()) {
    return false;
  }

  try {
    // Get service worker registration
    const registration = await navigator.serviceWorker.ready;
    if (!registration) {
      return false;
    }

    // Get current subscription
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      console.log('[Push] No active subscription found');
      return true;
    }

    // Unsubscribe from push manager
    const success = await subscription.unsubscribe();
    if (!success) {
      throw new Error('Failed to unsubscribe from push manager');
    }

    console.log('[Push] Unsubscribed from push manager');

    // Remove subscription from server
    const response = await fetch(`${API_BASE_URL}/notifications/push/unsubscribe`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        endpoint: subscription.endpoint,
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to remove subscription from server');
    }

    console.log('[Push] Subscription removed from server');
    return true;
  } catch (error) {
    console.error('[Push] Failed to unsubscribe from push notifications:', error);
    return false;
  }
}

/**
 * Get current push subscription
 */
export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushNotificationSupported()) {
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    if (!registration) {
      return null;
    }

    const subscription = await registration.pushManager.getSubscription();
    return subscription;
  } catch (error) {
    console.error('[Push] Failed to get current subscription:', error);
    return null;
  }
}

/**
 * Check if user is subscribed to push notifications
 */
export async function isPushSubscribed(): Promise<boolean> {
  const subscription = await getCurrentPushSubscription();
  return subscription !== null && getNotificationPermission() === 'granted';
}

/**
 * Send a test push notification
 * Useful for testing the push notification setup
 */
export async function sendTestNotification(authToken: string): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE_URL}/notifications/push/test`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
    });

    if (!response.ok) {
      throw new Error('Failed to send test notification');
    }

    const data = await response.json();
    console.log('[Push] Test notification sent:', data);
    return data.sent > 0;
  } catch (error) {
    console.error('[Push] Failed to send test notification:', error);
    return false;
  }
}

/**
 * Show a local notification (doesn't require server)
 * Useful for testing or immediate feedback
 */
export async function showLocalNotification(
  title: string,
  options?: NotificationOptions
): Promise<void> {
  if (!isPushNotificationSupported()) {
    console.warn('[Push] Notifications are not supported');
    return;
  }

  if (getNotificationPermission() !== 'granted') {
    console.warn('[Push] Notification permission not granted');
    return;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    if (!registration) {
      throw new Error('Service worker not registered');
    }

    await registration.showNotification(title, {
      icon: '/icons/icon-192x192.png',
      badge: '/icons/icon-192x192.png',
      ...options,
    });

    console.log('[Push] Local notification shown');
  } catch (error) {
    console.error('[Push] Failed to show local notification:', error);
  }
}

/**
 * Setup push notification event listeners
 * Call this once when the app initializes
 */
export function setupPushNotificationListeners(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  // Listen for push subscription changes
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'PUSH_RECEIVED') {
      console.log('[Push] Push notification received:', event.data);
      // Handle push notification data if needed
    }
  });

  console.log('[Push] Push notification listeners setup complete');
}
