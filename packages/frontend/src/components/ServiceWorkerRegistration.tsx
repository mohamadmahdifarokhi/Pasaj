'use client';

// Service Worker Registration Component
// Task 9.1: Implement service worker registration
// Requirements: 10.2, 10.7

import { useEffect, useState } from 'react';

import { registerServiceWorker, isOnline, setupOnlineOfflineListeners } from '../lib/serviceWorker';

export function ServiceWorkerRegistration() {
  const [online, setOnline] = useState(true);
  const [swRegistered, setSwRegistered] = useState(false);

  useEffect(() => {
    // Set initial online status
    setOnline(isOnline());

    // Skip service worker registration in development to avoid caching stale builds
    if (process.env.NODE_ENV === 'development') {
      // Unregister any existing service workers and clear caches
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          registrations.forEach((registration) => {
            registration.unregister();
            console.log('[App] Unregistered service worker (development mode)');
          });
        });
        if ('caches' in window) {
          caches.keys().then((names) => {
            names.forEach((name) => caches.delete(name));
            console.log('[App] Cleared service worker caches (development mode)');
          });
        }
      }
    } else {
      // Register service worker in production only
      registerServiceWorker()
        .then((registration: ServiceWorkerRegistration | null) => {
          if (registration) {
            setSwRegistered(true);
            console.log('[App] Service worker registered successfully');
          }
        })
        .catch((error: Error) => {
          console.error('[App] Service worker registration failed:', error);
        });
    }

    // Setup online/offline listeners
    const cleanup = setupOnlineOfflineListeners(
      () => {
        console.log('[App] Online');
        setOnline(true);
      },
      () => {
        console.log('[App] Offline');
        setOnline(false);
      }
    );

    return cleanup;
  }, []);

  // Don't render anything in production (this is just for registration)
  // In development, show status for debugging
  if (process.env.NODE_ENV !== 'development') {
    return null;
  }

  return (
    <div className="fixed bottom-4 start-4 z-50 bg-gray-800 text-white px-4 py-2 rounded-lg shadow-lg text-sm">
      <div className="flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full ${online ? 'bg-green-500' : 'bg-red-500'}`} />
        <span>{online ? 'آنلاین' : 'آفلاین'}</span>
        {swRegistered && <span className="text-gray-400">| SW ✓</span>}
      </div>
    </div>
  );
}
