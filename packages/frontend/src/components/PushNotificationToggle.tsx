'use client';

import { useState, useEffect } from 'react';

import {
  isPushNotificationSupported,
  areNotificationsEnabled,
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
  sendTestNotification,
  isPushSubscribed,
} from '../lib/pushNotifications';

/**
 * Push Notification Toggle Component
 *
 * Task 9.5: Implement push notifications
 * Requirement 10.9: Support push notifications for important updates when online
 *
 * Provides a UI for users to:
 * - Enable/disable push notifications
 * - Check notification permission status
 * - Test push notifications
 */

interface PushNotificationToggleProps {
  authToken: string;
  className?: string;
}

export default function PushNotificationToggle({
  authToken,
  className = '',
}: PushNotificationToggleProps) {
  const [isSupported, setIsSupported] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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
  }, []);

  const handleToggle = async () => {
    setIsLoading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      if (isSubscribed) {
        // Unsubscribe
        const success = await unsubscribeFromPushNotifications(authToken);
        if (success) {
          setIsSubscribed(false);
          setSuccessMessage('اعلان‌ها با موفقیت غیرفعال شدند');
        } else {
          setError('خطا در غیرفعال‌سازی اعلان‌ها');
        }
      } else {
        // Subscribe
        const subscription = await subscribeToPushNotifications(authToken);
        if (subscription) {
          setIsSubscribed(true);
          setSuccessMessage('اعلان‌ها با موفقیت فعال شدند');
        } else {
          setError('خطا در فعال‌سازی اعلان‌ها. لطفاً دسترسی به اعلان‌ها را در مرورگر خود فعال کنید.');
        }
      }
    } catch (err) {
      console.error('Error toggling push notifications:', err);
      setError('خطا در تغییر وضعیت اعلان‌ها');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTest = async () => {
    setIsLoading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const success = await sendTestNotification(authToken);
      if (success) {
        setSuccessMessage('اعلان تستی ارسال شد');
      } else {
        setError('خطا در ارسال اعلان تستی');
      }
    } catch (err) {
      console.error('Error sending test notification:', err);
      setError('خطا در ارسال اعلان تستی');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isSupported) {
    return (
      <div className={`rounded-lg border border-gray-200 bg-gray-50 p-4 ${className}`}>
        <div className="flex items-center gap-3">
          <svg
            className="h-5 w-5 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <div>
            <p className="text-sm font-medium text-gray-700">اعلان‌های فوری</p>
            <p className="text-xs text-gray-500">
              مرورگر شما از اعلان‌های فوری پشتیبانی نمی‌کند
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-lg border border-gray-200 bg-white p-4 ${className}`}>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <svg
              className={`h-5 w-5 ${isSubscribed ? 'text-green-500' : 'text-gray-400'}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
              />
            </svg>
            <div>
              <p className="text-sm font-medium text-gray-900">اعلان‌های فوری</p>
              <p className="text-xs text-gray-500">
                {isSubscribed
                  ? 'دریافت اعلان برای رویدادهای مهم'
                  : 'اعلان‌ها غیرفعال هستند'}
              </p>
            </div>
          </div>

          {/* Toggle Switch */}
          <button
            onClick={handleToggle}
            disabled={isLoading}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
              isSubscribed ? 'bg-blue-600' : 'bg-gray-200'
            } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
            role="switch"
            aria-checked={isSubscribed}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                isSubscribed ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Test Button */}
        {isSubscribed && (
          <button
            onClick={handleTest}
            disabled={isLoading}
            className="w-full rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? 'در حال ارسال...' : 'ارسال اعلان تستی'}
          </button>
        )}

        {/* Error Message */}
        {error && (
          <div className="rounded-md bg-red-50 p-3">
            <div className="flex">
              <svg
                className="h-5 w-5 text-red-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <p className="me-3 text-sm text-red-800">{error}</p>
            </div>
          </div>
        )}

        {/* Success Message */}
        {successMessage && (
          <div className="rounded-md bg-green-50 p-3">
            <div className="flex">
              <svg
                className="h-5 w-5 text-green-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <p className="me-3 text-sm text-green-800">{successMessage}</p>
            </div>
          </div>
        )}

        {/* Info */}
        <div className="rounded-md bg-blue-50 p-3">
          <p className="text-xs text-blue-800">
            با فعال‌سازی اعلان‌ها، از رویدادهای مهم مانند تکمیل پردازش ویدیو، اتمام وارد کردن محتوا و
            هشدارهای فضای ذخیره‌سازی مطلع خواهید شد.
          </p>
        </div>
      </div>
    </div>
  );
}
