/**
 * motion.ts — synchronous device/preference detection utilities.
 *
 * These are plain functions (not hooks) so they can be called inside
 * Three.js init code and useEffect bodies without React hook rules.
 *
 * Requirements: 1.4, 1.5
 */

/**
 * Returns true if the user's OS has requested reduced motion.
 * SSR-safe: returns false when `window` is not available.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Heuristic check for a low-power device.
 * Considered low-power when ALL of the following are true:
 *   - Running on a mobile-class user-agent (coarse pointer or small screen)
 *   - `navigator.hardwareConcurrency` ≤ 4 (few CPU cores)
 *   - `window.devicePixelRatio` ≤ 1.5 (non-retina small-screen)
 *
 * SSR-safe: returns false on the server.
 */
export function isLowPowerDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }

  const coarsePointer =
    window.matchMedia('(pointer: coarse)').matches;

  const fewCores =
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency <= 4;

  const lowDPR = window.devicePixelRatio <= 1.5;

  return coarsePointer && fewCores && lowDPR;
}
