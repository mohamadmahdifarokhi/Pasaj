'use client';

import { useEffect, useRef } from 'react';

/**
 * Locks the page scroll by applying a `position: fixed` strategy to
 * `document.body`. This is the standard approach to prevent scroll on iOS
 * devices, which do not respect `overflow: hidden` on `<body>`.
 *
 * Behavior:
 * - `locked=true`:  saves current `window.scrollY`, then applies
 *   `{ position: fixed; top: -<scrollY>px; width: 100% }` to the body.
 * - `locked=false`: removes those inline styles and restores the saved
 *   scroll position via `window.scrollTo(0, savedY)`.
 * - SSR-safe: all DOM operations are skipped when
 *   `typeof window === 'undefined'`.
 * - Cleanup on unmount: if the component unmounts while locked, scroll is
 *   always restored so the page is never left in a broken state.
 *
 * Requirements: 2.3, 4.5
 */
export function useScrollLock(locked: boolean): void {
  // Keep the saved scroll position across renders without triggering re-renders.
  const savedScrollY = useRef<number>(0);

  useEffect(() => {
    // SSR guard
    if (typeof window === 'undefined') return;

    if (locked) {
      // Capture current scroll position before applying the fixed strategy.
      savedScrollY.current = window.scrollY;

      // Apply styles that freeze the viewport in place.
      document.body.style.position = 'fixed';
      document.body.style.top = `-${savedScrollY.current}px`;
      document.body.style.width = '100%';
    } else {
      // Only remove styles if we previously set them (position was fixed).
      if (document.body.style.position === 'fixed') {
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.width = '';

        // Restore the scroll position the browser reset when we fixed the body.
        window.scrollTo(0, savedScrollY.current);
      }
    }

    // Cleanup: always restore on unmount, even if still locked.
    return () => {
      if (typeof window === 'undefined') return;
      if (document.body.style.position === 'fixed') {
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.width = '';
        window.scrollTo(0, savedScrollY.current);
      }
    };
  }, [locked]);
}
