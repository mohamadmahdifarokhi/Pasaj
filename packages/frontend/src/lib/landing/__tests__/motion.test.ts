/**
 * Unit tests for motion detection utilities.
 * Requirements: 1.4, 1.5
 */

import { describe, it, expect, vi, afterEach } from 'vitest';

import { prefersReducedMotion, isLowPowerDevice } from '../motion';

// ─── helpers ──────────────────────────────────────────────────────────────────

function mockMatchMedia(map: Record<string, boolean>) {
  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
    matches: map[query] ?? false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

// ─── prefersReducedMotion ─────────────────────────────────────────────────────

describe('prefersReducedMotion', () => {
  afterEach(() => vi.restoreAllMocks());

  it('returns false when matchMedia reports no preference', () => {
    mockMatchMedia({ '(prefers-reduced-motion: reduce)': false });
    expect(prefersReducedMotion()).toBe(false);
  });

  it('returns true when matchMedia reports reduce preference', () => {
    mockMatchMedia({ '(prefers-reduced-motion: reduce)': true });
    expect(prefersReducedMotion()).toBe(true);
  });
});

// ─── isLowPowerDevice ─────────────────────────────────────────────────────────

describe('isLowPowerDevice', () => {
  afterEach(() => vi.restoreAllMocks());

  it('returns false when pointer is not coarse (desktop mouse)', () => {
    mockMatchMedia({
      '(pointer: coarse)': false,
      '(prefers-reduced-motion: reduce)': false,
    });
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2, configurable: true });
    Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true });
    expect(isLowPowerDevice()).toBe(false);
  });

  it('returns false when hardwareConcurrency > 4 (powerful device)', () => {
    mockMatchMedia({ '(pointer: coarse)': true });
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 8, configurable: true });
    Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true });
    expect(isLowPowerDevice()).toBe(false);
  });

  it('returns false when devicePixelRatio > 1.5 (high-DPI phone)', () => {
    mockMatchMedia({ '(pointer: coarse)': true });
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 4, configurable: true });
    Object.defineProperty(window, 'devicePixelRatio', { value: 3, configurable: true });
    expect(isLowPowerDevice()).toBe(false);
  });

  it('returns true when all three low-power conditions are met', () => {
    mockMatchMedia({ '(pointer: coarse)': true });
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 4, configurable: true });
    Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true });
    expect(isLowPowerDevice()).toBe(true);
  });
});
