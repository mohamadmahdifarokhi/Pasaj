/**
 * Unit tests for useReducedMotion hook.
 *
 * Covers:
 * 1. Returns false during SSR (no window).
 * 2. Returns the correct initial value from matchMedia.
 * 3. Updates live when the media query fires a change event.
 *
 * Requirements: 1.4, 5.3, 4.10
 */

import { renderHook, act } from '@testing-library/react';
import { vi, describe, it, expect, afterEach } from 'vitest';

import { useReducedMotion } from '../useReducedMotion';

// ─── helpers ──────────────────────────────────────────────────────────────────

type ChangeListener = (event: MediaQueryListEvent) => void;

/** Build a fake MediaQueryList that allows us to fire change events manually. */
function makeMediaQueryList(matches: boolean) {
  const listeners: ChangeListener[] = [];

  const mql = {
    matches,
    media: '(prefers-reduced-motion: reduce)',
    onchange: null,
    addEventListener: vi.fn((event: string, cb: ChangeListener) => {
      if (event === 'change') listeners.push(cb);
    }),
    removeEventListener: vi.fn((event: string, cb: ChangeListener) => {
      if (event === 'change') {
        const idx = listeners.indexOf(cb);
        if (idx !== -1) listeners.splice(idx, 1);
      }
    }),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
    /** Test helper — fire the change event with a new matches value. */
    _fire(newMatches: boolean) {
      const event = { matches: newMatches } as MediaQueryListEvent;
      listeners.forEach((cb) => cb(event));
    },
  };

  return mql;
}

// ─── tests ────────────────────────────────────────────────────────────────────

describe('useReducedMotion', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ── 1. SSR safety ────────────────────────────────────────────────────────────
  it('returns false when window is undefined (SSR)', () => {
    // Temporarily remove the window global to simulate SSR
    const originalWindow = global.window;
    delete (global as Record<string, unknown>).window;

    const { result } = renderHook(() => useReducedMotion());

    expect(result.current).toBe(false);

    // Restore window
    global.window = originalWindow;
  });

  // ── 2. Initial value from matchMedia ─────────────────────────────────────────
  it('returns false when matchMedia reports no preference for reduced motion', () => {
    const mql = makeMediaQueryList(false);
    vi.spyOn(window, 'matchMedia').mockReturnValue(mql as unknown as MediaQueryList);

    const { result } = renderHook(() => useReducedMotion());

    expect(result.current).toBe(false);
  });

  it('returns true when matchMedia reports prefers-reduced-motion: reduce', () => {
    const mql = makeMediaQueryList(true);
    vi.spyOn(window, 'matchMedia').mockReturnValue(mql as unknown as MediaQueryList);

    const { result } = renderHook(() => useReducedMotion());

    expect(result.current).toBe(true);
  });

  // ── 3. Live updates on change events ─────────────────────────────────────────
  it('updates to true when the media query fires a change event with matches=true', () => {
    const mql = makeMediaQueryList(false);
    vi.spyOn(window, 'matchMedia').mockReturnValue(mql as unknown as MediaQueryList);

    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(false);

    act(() => {
      mql._fire(true);
    });

    expect(result.current).toBe(true);
  });

  it('updates to false when the media query fires a change event with matches=false', () => {
    const mql = makeMediaQueryList(true);
    vi.spyOn(window, 'matchMedia').mockReturnValue(mql as unknown as MediaQueryList);

    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(true);

    act(() => {
      mql._fire(false);
    });

    expect(result.current).toBe(false);
  });

  // ── cleanup ───────────────────────────────────────────────────────────────────
  it('removes the change event listener on unmount', () => {
    const mql = makeMediaQueryList(false);
    vi.spyOn(window, 'matchMedia').mockReturnValue(mql as unknown as MediaQueryList);

    const { unmount } = renderHook(() => useReducedMotion());
    unmount();

    expect(mql.removeEventListener).toHaveBeenCalledWith('change', expect.any(Function));
  });
});
