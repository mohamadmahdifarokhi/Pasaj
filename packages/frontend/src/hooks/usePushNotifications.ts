'use client';

import { useState, useEffect, useCallback } from 'react';

import {
  isPushNotificationSupported,
  areNotificationsEnabled,
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
  isPushSubscribed,
  setupPushNotificationListeners,
} from '../lib/pushNotifications';

/**
 * Push Notifications Hook
 *
 * Task 9.5: Implement push notifications
 * Requirement 10.9: Support push notifications for important updates when online
 *
 * Provides a React hook for managing push notification state and actions
 */

interface UsePushNotificationsOptions {
  authToken?: string;
  autoSetupListeners?: boolean;
}

interface UsePushNotificationsReturn {
  isSupported: boolean;
  isSubscribed: boolean;
  isLoading: boolean;
  error: string | null;
  subscribe: () => Promise<boolean>;
  unsubscribe: () => Promise<boolean>;
  checkSubscription: () => Promise<void>;
}

export function usePushNotifications(
  options: UsePushNotificationsOptions = {}
): UsePushNotificationsReturn {
  const { authToken, autoSetupListeners = true } = options;

  const [isSupported, setIsSupported] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check support and subscription status on mount
  useEffect(() => {
    const checkStatus = async () => {
      const supported = isPushNotificationSupported();
      setIsSupported(supported);

      if (supported) {
        const subscribed = await isPushSubscribed();
        setIsSubscribed(subscribed);
      }
    };

    checkStatus();

    // Setup listeners if enabled
    if (autoSetupListeners) {
      setupPushNotificationListeners();
    }
  }, [autoSetupListeners]);

  // Subscribe to push notifications
  const subscribe = useCallback(async (): Promise<boolean> => {
    if (!authToken) {
      setError('Authentication token is required');
      return false;
    }

    if (!isSupported) {
      setError('Push notifications are not supported');
      return false;
    }

    setIsLoading(true);
    setError(null);

    try {
      const subscription = await subscribeToPushNotifications(authToken);
      if (subscription) {
        setIsSubscribed(true);
        return true;
      } else {
        setError('Failed to subscribe to push notifications');
        return false;
      }
    } catch (err) {
      console.error('Error subscribing to push notifications:', err);
      setError('Failed to subscribe to push notifications');
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [authToken, isSupported]);

  // Unsubscribe from push notifications
  const unsubscribe = useCallback(async (): Promise<boolean> => {
    if (!authToken) {
      setError('Authentication token is required');
      return false;
    }

    if (!isSupported) {
      setError('Push notifications are not supported');
      return false;
    }

    setIsLoading(true);
    setError(null);

    try {
      const success = await unsubscribeFromPushNotifications(authToken);
      if (success) {
        setIsSubscribed(false);
        return true;
      } else {
        setError('Failed to unsubscribe from push notifications');
        return false;
      }
    } catch (err) {
      console.error('Error unsubscribing from push notifications:', err);
      setError('Failed to unsubscribe from push notifications');
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [authToken, isSupported]);

  // Check current subscription status
  const checkSubscription = useCallback(async (): Promise<void> => {
    if (!isSupported) {
      return;
    }

    try {
      const subscribed = await isPushSubscribed();
      setIsSubscribed(subscribed);
    } catch (err) {
      console.error('Error checking subscription status:', err);
    }
  }, [isSupported]);

  return {
    isSupported,
    isSubscribed,
    isLoading,
    error,
    subscribe,
    unsubscribe,
    checkSubscription,
  };
}
