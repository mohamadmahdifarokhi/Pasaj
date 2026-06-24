/**
 * Example: Using PushNotificationToggle Component
 *
 * This file demonstrates how to integrate the PushNotificationToggle
 * component into your application's settings page.
 *
 * Task 9.5: Implement push notifications
 * Requirement 10.9: Support push notifications for important updates when online
 */

'use client';

import { useState } from 'react';

import PushNotificationToggle from './PushNotificationToggle';
import { Icon } from './ui/Icon';

/**
 * Example 1: Simple Integration
 * Basic usage in a settings page
 */
export function SimpleExample() {
  // Get auth token from your authentication system
  const authToken = 'your-jwt-token-here'; // Replace with actual token

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-6">تنظیمات</h1>

      <div className="space-y-4">
        <PushNotificationToggle authToken={authToken} />
      </div>
    </div>
  );
}

/**
 * Example 2: With Custom Styling
 * Using the component with custom CSS classes
 */
export function StyledExample() {
  const authToken = 'your-jwt-token-here';

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-6">تنظیمات اعلان‌ها</h1>

      <PushNotificationToggle
        authToken={authToken}
        className="shadow-lg"
      />
    </div>
  );
}

/**
 * Example 3: In a Settings Form
 * Integrated with other settings
 */
export function SettingsFormExample() {
  const authToken = 'your-jwt-token-here';
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [smsNotifications, setSmsNotifications] = useState(false);

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-6">تنظیمات اعلان‌ها</h1>

      <div className="space-y-4">
        {/* Push Notifications */}
        <PushNotificationToggle authToken={authToken} />

        {/* Email Notifications */}
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <svg
                className={`h-5 w-5 ${emailNotifications ? 'text-green-500' : 'text-gray-400'}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
              <div>
                <p className="text-sm font-medium text-gray-900">اعلان‌های ایمیل</p>
                <p className="text-xs text-gray-500">
                  {emailNotifications ? 'دریافت اعلان از طریق ایمیل' : 'اعلان‌های ایمیل غیرفعال'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setEmailNotifications(!emailNotifications)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                emailNotifications ? 'bg-blue-600' : 'bg-gray-200'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  emailNotifications ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        {/* SMS Notifications */}
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <svg
                className={`h-5 w-5 ${smsNotifications ? 'text-green-500' : 'text-gray-400'}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"
                />
              </svg>
              <div>
                <p className="text-sm font-medium text-gray-900">اعلان‌های پیامکی</p>
                <p className="text-xs text-gray-500">
                  {smsNotifications ? 'دریافت اعلان از طریق پیامک' : 'اعلان‌های پیامکی غیرفعال'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setSmsNotifications(!smsNotifications)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                smsNotifications ? 'bg-blue-600' : 'bg-gray-200'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  smsNotifications ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Example 4: With Authentication Check
 * Only show if user is authenticated
 */
export function AuthenticatedExample() {
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // Simulate authentication check
  // In real app, get this from your auth context/hook
  const checkAuth = () => {
    const token = localStorage.getItem('authToken');
    if (token) {
      setAuthToken(token);
      setIsAuthenticated(true);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="max-w-2xl mx-auto p-6">
        <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4">
          <p className="text-sm text-yellow-800">
            برای فعال‌سازی اعلان‌ها، لطفاً وارد حساب کاربری خود شوید.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-6">تنظیمات اعلان‌ها</h1>
      <PushNotificationToggle authToken={authToken!} />
    </div>
  );
}

/**
 * Example 5: Using the Hook Directly
 * For more control over the UI
 */
import { usePushNotifications } from '../hooks/usePushNotifications';

export function CustomUIExample() {
  const authToken = 'your-jwt-token-here';
  const {
    isSupported,
    isSubscribed,
    isLoading,
    error,
    subscribe,
    unsubscribe,
  } = usePushNotifications({ authToken });

  if (!isSupported) {
    return (
      <div className="text-center p-6">
        <p className="text-gray-600">
          مرورگر شما از اعلان‌های فوری پشتیبانی نمی‌کند
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto p-6">
      <div className="text-center space-y-4">
        <div className="text-6xl">
          {isSubscribed ? '🔔' : '🔕'}
        </div>

        <h2 className="text-xl font-bold">
          {isSubscribed ? 'اعلان‌ها فعال است' : 'اعلان‌ها غیرفعال است'}
        </h2>

        <p className="text-gray-600">
          {isSubscribed
            ? 'شما از رویدادهای مهم مطلع خواهید شد'
            : 'برای دریافت اعلان‌ها، آن را فعال کنید'}
        </p>

        <button
          onClick={isSubscribed ? unsubscribe : subscribe}
          disabled={isLoading}
          className={`w-full rounded-lg px-6 py-3 font-medium text-white transition-colors ${
            isSubscribed
              ? 'bg-red-600 hover:bg-red-700'
              : 'bg-blue-600 hover:bg-blue-700'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          {isLoading
            ? 'در حال پردازش...'
            : isSubscribed
            ? 'غیرفعال کردن اعلان‌ها'
            : 'فعال کردن اعلان‌ها'}
        </button>

        {error && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Example 6: With Onboarding Flow
 * Prompt users to enable notifications during onboarding
 */
export function OnboardingExample() {
  const authToken = 'your-jwt-token-here';
  const [step, setStep] = useState(1);
  const { isSupported, subscribe } = usePushNotifications({ authToken });

  const handleEnableNotifications = async () => {
    const success = await subscribe();
    if (success) {
      setStep(2); // Move to next onboarding step
    }
  };

  const handleSkip = () => {
    setStep(2); // Skip to next step
  };

  if (!isSupported || step !== 1) {
    return null; // Don't show if not supported or already completed
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-md w-full p-6 space-y-4">
        <div className="text-center">
          <div className="text-6xl mb-4"><Icon name="Bell" aria-hidden /></div>
          <h2 className="text-2xl font-bold mb-2">فعال‌سازی اعلان‌ها</h2>
          <p className="text-gray-600">
            با فعال‌سازی اعلان‌ها، از رویدادهای مهم مانند تکمیل پردازش ویدیو و
            هشدارهای فضای ذخیره‌سازی مطلع خواهید شد.
          </p>
        </div>

        <div className="space-y-2">
          <button
            onClick={handleEnableNotifications}
            className="w-full rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700 transition-colors"
          >
            فعال کردن اعلان‌ها
          </button>

          <button
            onClick={handleSkip}
            className="w-full rounded-lg border border-gray-300 px-6 py-3 font-medium text-gray-700 hover:bg-gray-50 transition-colors"
          >
            بعداً
          </button>
        </div>
      </div>
    </div>
  );
}
