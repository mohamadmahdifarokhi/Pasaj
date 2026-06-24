'use client';

import { useState, useEffect } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Returns whether the user has requested reduced motion.
 *
 * - SSR-safe: returns `false` on the server (when `typeof window === 'undefined'`).
 * - Subscribes to `change` events on the media query so the value updates live
 *   if the user changes their OS preference while the page is open.
 *
 * Requirements: 1.4, 5.3, 4.10
 */
export function useReducedMotion(): boolean {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(
    () => {
      // SSR-safe: no window available during server rendering
      if (typeof window === 'undefined') return false;
      return window.matchMedia(QUERY).matches;
    }
  );

  useEffect(() => {
    // Guard for environments without matchMedia (e.g. old jsdom)
    if (typeof window === 'undefined' || !window.matchMedia) return;

    const mediaQuery = window.matchMedia(QUERY);

    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };

    // Use addEventListener if available, fall back to deprecated addListener
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    } else {
      // Legacy Safari / older browsers
      mediaQuery.addListener(handleChange);
      return () => mediaQuery.removeListener(handleChange);
    }
  }, []);

  return prefersReducedMotion;
}
