/**
 * Unit tests for useInView hook.
 *
 * Covers:
 * 1. Returns `isInView=false` initially (before any IntersectionObserver callback).
 * 2. Returns `isInView=true` after the IntersectionObserver callback fires with
 *    `isIntersecting: true`.
 * 3. Falls back to `isInView=true` when `IntersectionObserver` is undefined.
 * 4. Disconnects the observer on unmount.
 *
 * Requirements: 1.6, 1.8, 5.3, 5.5
 */

import { render, act } from '@testing-library/react';
import React from 'react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';

import { useInView } from '../useInView';

// ─── mock helpers ─────────────────────────────────────────────────────────────

type IOCallback = (entries: IntersectionObserverEntry[]) => void;

/** The most recently created MockObserver instance — set inside the constructor. */
let latestObserver: {
  callback: IOCallback;
  observe: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  fire(isIntersecting: boolean): void;
} | null = null;

/**
 * Install a controllable IntersectionObserver mock.
 * Each `new IntersectionObserver(callback)` call stores the instance so tests
 * can drive intersection events.
 */
function installMockObserver() {
  latestObserver = null;

  const MockIO = vi.fn(function (
    this: NonNullable<typeof latestObserver>,
    callback: IOCallback
  ) {
    this.callback = callback;
    this.observe = vi.fn();
    this.disconnect = vi.fn();
    this.fire = (isIntersecting: boolean) =>
      callback([{ isIntersecting } as IntersectionObserverEntry]);
    latestObserver = this;
  }) as unknown as typeof IntersectionObserver;

  vi.stubGlobal('IntersectionObserver', MockIO);
}

// ─── wrapper component ────────────────────────────────────────────────────────

interface TestComponentProps {
  onIsInView?: (v: boolean) => void;
  options?: IntersectionObserverInit;
}

/**
 * A tiny component that uses `useInView`, attaches the ref to a real div, and
 * reports the current `isInView` value via a callback + data attribute.
 */
function TestComponent({ onIsInView, options }: TestComponentProps) {
  const { ref, isInView } = useInView<HTMLDivElement>(options);
  // Notify parent of value changes so tests can assert
  React.useEffect(() => {
    onIsInView?.(isInView);
  }, [isInView, onIsInView]);
  return (
    <div
      ref={ref}
      data-testid="target"
      data-in-view={String(isInView)}
    />
  );
}

// ─── tests ────────────────────────────────────────────────────────────────────

describe('useInView', () => {
  beforeEach(() => {
    installMockObserver();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    latestObserver = null;
  });

  // ── 1. Initial value is false ─────────────────────────────────────────────────
  it('returns isInView=false initially before any IntersectionObserver callback fires', () => {
    const { getByTestId } = render(<TestComponent />);

    // The observer was created (ref attached to real div) but no callback fired yet
    expect(getByTestId('target').dataset.inView).toBe('false');
  });

  // ── 2. Becomes true after an intersecting callback ────────────────────────────
  it('returns isInView=true after IntersectionObserver callback fires with isIntersecting: true', () => {
    const { getByTestId } = render(<TestComponent />);

    expect(getByTestId('target').dataset.inView).toBe('false');

    act(() => {
      latestObserver!.fire(true);
    });

    expect(getByTestId('target').dataset.inView).toBe('true');
  });

  it('updates back to false when IntersectionObserver fires with isIntersecting: false', () => {
    const { getByTestId } = render(<TestComponent />);

    act(() => {
      latestObserver!.fire(true);
    });
    expect(getByTestId('target').dataset.inView).toBe('true');

    act(() => {
      latestObserver!.fire(false);
    });
    expect(getByTestId('target').dataset.inView).toBe('false');
  });

  // ── 3. Fallback when IntersectionObserver is absent ───────────────────────────
  it('falls back to isInView=true when IntersectionObserver is undefined', () => {
    vi.stubGlobal('IntersectionObserver', undefined);

    const { getByTestId } = render(<TestComponent />);

    expect(getByTestId('target').dataset.inView).toBe('true');
  });

  // ── 4. Disconnects observer on unmount ───────────────────────────────────────
  it('calls observer.disconnect() when the component unmounts', () => {
    const { unmount } = render(<TestComponent />);

    // observer was created when the ref attached to the div
    expect(latestObserver).not.toBeNull();

    unmount();

    expect(latestObserver!.disconnect).toHaveBeenCalledTimes(1);
  });

  // ── extra: fallback path never throws on unmount ──────────────────────────────
  it('does not throw on unmount when IntersectionObserver is undefined (fallback path)', () => {
    vi.stubGlobal('IntersectionObserver', undefined);

    const { unmount } = render(<TestComponent />);

    expect(() => unmount()).not.toThrow();
  });

  // ── extra: observer receives custom options ───────────────────────────────────
  it('passes IntersectionObserverInit options to the observer constructor', () => {
    const options: IntersectionObserverInit = { threshold: 0.5, rootMargin: '10px' };
    render(<TestComponent options={options} />);

    // The MockIO constructor was called; check it was called with the options
    expect(vi.mocked(IntersectionObserver as unknown as ReturnType<typeof vi.fn>))
      .toHaveBeenCalledWith(
        expect.any(Function),
        options
      );
  });
});
