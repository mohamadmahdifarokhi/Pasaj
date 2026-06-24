'use client';

import { useState, useEffect, useRef } from 'react';

/**
 * Tracks whether a referenced element is intersecting the viewport using
 * `IntersectionObserver`.
 *
 * - SSR-safe: returns `isInView: false` before mount (initial state).
 * - Falls back to `isInView: true` if `IntersectionObserver` is undefined
 *   (legacy browsers or test environments like jsdom without a polyfill).
 * - Disconnects the observer when the component unmounts.
 *
 * `options` are captured on first mount and do not trigger re-subscription
 * on subsequent renders. Pass a stable object (e.g. a module-level const or
 * `useMemo`) if you need different options on different mounts.
 *
 * Requirements: 1.6, 1.8, 5.3, 5.5
 *
 * @example
 * const { ref, isInView } = useInView<HTMLDivElement>({ threshold: 0.1 });
 * return <div ref={ref}>{isInView ? 'visible' : 'hidden'}</div>;
 */
export function useInView<T extends HTMLElement>(
  options?: IntersectionObserverInit
): { ref: React.RefObject<T>; isInView: boolean } {
  const ref = useRef<T>(null);
  const [isInView, setIsInView] = useState(false);

  // Capture options on first mount so the effect dep array stays stable.
  const optionsRef = useRef(options);

  useEffect(() => {
    // Fallback: if IntersectionObserver is not available (legacy browsers /
    // jsdom without a polyfill), treat the element as always in view.
    if (typeof IntersectionObserver === 'undefined') {
      setIsInView(true);
      return;
    }

    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(([entry]) => {
      setIsInView(entry.isIntersecting);
    }, optionsRef.current);

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { ref, isInView };
}
