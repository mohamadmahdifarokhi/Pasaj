/**
 * Unit tests for useScrollLock hook.
 *
 * Covers:
 * 1. When `locked=true`, `document.body.style.position` becomes `'fixed'` and
 *    `document.body.style.top` reflects the negative current scrollY.
 * 2. When `locked=false` after being locked, the fixed styles are removed.
 * 3. On unmount while locked, the styles are restored.
 *
 * Requirements: 2.3, 4.5
 */

import { renderHook, act } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';

import { useScrollLock } from '../useScrollLock';

// ─── helpers ──────────────────────────────────────────────────────────────────

/** Reset body inline styles and scroll to zero before each test. */
function resetBody() {
  document.body.style.position = '';
  document.body.style.top = '';
  document.body.style.width = '';
}

// ─── tests ────────────────────────────────────────────────────────────────────

describe('useScrollLock', () => {
  beforeEach(() => {
    resetBody();
    // jsdom's window.scrollY is always 0; spy on scrollTo so we can assert it.
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    // Allow overriding scrollY for individual tests.
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      get: vi.fn(() => 0),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetBody();
  });

  // ── 1. Locking applies position:fixed and negative top ────────────────────────
  it('sets position:fixed and top:-<scrollY>px on body when locked=true', () => {
    // Simulate a scroll position of 200px before locking.
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      get: vi.fn(() => 200),
    });

    renderHook(() => useScrollLock(true));

    expect(document.body.style.position).toBe('fixed');
    expect(document.body.style.top).toBe('-200px');
    expect(document.body.style.width).toBe('100%');
  });

  it('saves scrollY=0 when the page is at the top', () => {
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      get: vi.fn(() => 0),
    });

    renderHook(() => useScrollLock(true));

    expect(document.body.style.position).toBe('fixed');
    expect(document.body.style.top).toBe('-0px');
  });

  // ── 2. Unlocking removes styles and restores scrollY ─────────────────────────
  it('removes fixed styles and restores scroll when locked transitions from true to false', () => {
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      get: vi.fn(() => 350),
    });

    const { rerender } = renderHook(
      ({ locked }: { locked: boolean }) => useScrollLock(locked),
      { initialProps: { locked: true } }
    );

    // Sanity-check the locked state.
    expect(document.body.style.position).toBe('fixed');
    expect(document.body.style.top).toBe('-350px');

    act(() => {
      rerender({ locked: false });
    });

    expect(document.body.style.position).toBe('');
    expect(document.body.style.top).toBe('');
    expect(document.body.style.width).toBe('');
    expect(window.scrollTo).toHaveBeenCalledWith(0, 350);
  });

  it('does not call scrollTo when the hook was never locked', () => {
    renderHook(
      ({ locked }: { locked: boolean }) => useScrollLock(locked),
      { initialProps: { locked: false } }
    );

    // Body was never fixed, so scrollTo should not have been called.
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  // ── 3. Cleanup on unmount while still locked restores styles ─────────────────
  it('restores styles on unmount when still locked', () => {
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      get: vi.fn(() => 500),
    });

    const { unmount } = renderHook(() => useScrollLock(true));

    // Confirm locked.
    expect(document.body.style.position).toBe('fixed');

    unmount();

    expect(document.body.style.position).toBe('');
    expect(document.body.style.top).toBe('');
    expect(document.body.style.width).toBe('');
    expect(window.scrollTo).toHaveBeenCalledWith(0, 500);
  });

  it('does not throw on unmount when never locked', () => {
    const { unmount } = renderHook(() => useScrollLock(false));
    expect(() => unmount()).not.toThrow();
    expect(window.scrollTo).not.toHaveBeenCalled();
  });
});
