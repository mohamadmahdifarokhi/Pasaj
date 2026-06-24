'use client';

import { useEffect, useState } from 'react';

/**
 * OfflineIndicator component
 * Task 9.2: Show offline indicator in UI
 * Requirements: 10.6 - Display connection status indicator showing online/offline state
 */
export default function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(true);
  const [showIndicator, setShowIndicator] = useState(false);

  useEffect(() => {
    // Set initial online status
    setIsOnline(navigator.onLine);

    // Handle online event
    const handleOnline = () => {
      setIsOnline(true);
      setShowIndicator(true);

      // Hide the "back online" message after 3 seconds
      setTimeout(() => {
        setShowIndicator(false);
      }, 3000);
    };

    // Handle offline event
    const handleOffline = () => {
      setIsOnline(false);
      setShowIndicator(true);
    };

    // Add event listeners
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Cleanup
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Don't show indicator if online and not recently changed
  if (isOnline && !showIndicator) {
    return null;
  }

  return (
    <div
      className={`fixed top-0 left-0 right-0 z-50 transition-transform duration-300 ${
        showIndicator ? 'translate-y-0' : '-translate-y-full'
      }`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <div
        className={`${
          isOnline
            ? 'bg-green-600 text-white'
            : 'bg-yellow-600 text-white'
        } px-4 py-3 text-center text-sm sm:text-base font-medium shadow-lg`}
      >
        {isOnline ? (
          <div className="flex items-center justify-center gap-2">
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span>اتصال اینترنت برقرار شد</span>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2">
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M18.364 5.636a9 9 0 010 12.728m0 0l-2.829-2.829m2.829 2.829L21 21M15.536 8.464a5 5 0 010 7.072m0 0l-2.829-2.829m-4.243 2.829a4.978 4.978 0 01-1.414-2.83m-1.414 5.658a9 9 0 01-2.167-9.238m7.824 2.167a1 1 0 111.414 1.414m-1.414-1.414L3 3m8.293 8.293l1.414 1.414"
              />
            </svg>
            <span>اتصال اینترنت قطع شده است - محتوای ذخیره شده نمایش داده می‌شود</span>
          </div>
        )}
      </div>
    </div>
  );
}
