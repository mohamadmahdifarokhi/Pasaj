/**
 * Unit smoke tests for the useFocusTrap hook.
 *
 * Covers:
 * 1. On activation, focus moves to the first focusable descendant.
 * 2. Tab on the last element wraps to the first; Shift+Tab on the first wraps
 *    to the last.
 * 3. On deactivation, focus is restored to `restoreFocusTo`.
 *
 * Requirements: 3.3, 8.4, 10.8
 */

import { renderHook, act } from '@testing-library/react';
import type { RefObject } from 'react';
import { describe, it, expect, afterEach } from 'vitest';

import { useFocusTrap } from '../useFocusTrap';

function buildContainer(buttonCount: number): {
  container: HTMLDivElement;
  buttons: HTMLButtonElement[];
} {
  const container = document.createElement('div');
  const buttons: HTMLButtonElement[] = [];
  for (let i = 0; i < buttonCount; i++) {
    const btn = document.createElement('button');
    btn.textContent = `btn-${i}`;
    container.appendChild(btn);
    buttons.push(btn);
  }
  document.body.appendChild(container);
  return { container, buttons };
}

function pressTab(shiftKey = false) {
  const event = new KeyboardEvent('keydown', {
    key: 'Tab',
    shiftKey,
    bubbles: true,
    cancelable: true,
  });
  document.dispatchEvent(event);
}

describe('useFocusTrap', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('focuses the first focusable descendant on activation', () => {
    const { container, buttons } = buildContainer(3);
    const ref = { current: container } as RefObject<HTMLDivElement>;

    renderHook(() => useFocusTrap(ref, { isActive: true }));

    expect(document.activeElement).toBe(buttons[0]);
  });

  it('wraps focus to first when Tab pressed on the last element', () => {
    const { container, buttons } = buildContainer(3);
    const ref = { current: container } as RefObject<HTMLDivElement>;

    renderHook(() => useFocusTrap(ref, { isActive: true }));

    act(() => {
      buttons[buttons.length - 1].focus();
      pressTab(false);
    });

    expect(document.activeElement).toBe(buttons[0]);
  });

  it('wraps focus to last when Shift+Tab pressed on the first element', () => {
    const { container, buttons } = buildContainer(3);
    const ref = { current: container } as RefObject<HTMLDivElement>;

    renderHook(() => useFocusTrap(ref, { isActive: true }));

    act(() => {
      buttons[0].focus();
      pressTab(true);
    });

    expect(document.activeElement).toBe(buttons[buttons.length - 1]);
  });

  it('keeps focus inside the container across many Tab presses', () => {
    const { container } = buildContainer(2);
    const ref = { current: container } as RefObject<HTMLDivElement>;

    renderHook(() => useFocusTrap(ref, { isActive: true }));

    act(() => {
      for (let i = 0; i < 5; i++) pressTab(false);
    });

    expect(container.contains(document.activeElement)).toBe(true);
  });

  it('restores focus to restoreFocusTo on deactivation', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    const { container } = buildContainer(2);
    const ref = { current: container } as RefObject<HTMLDivElement>;

    const { rerender } = renderHook(
      ({ isActive }: { isActive: boolean }) =>
        useFocusTrap(ref, { isActive, restoreFocusTo: trigger }),
      { initialProps: { isActive: true } },
    );

    act(() => {
      rerender({ isActive: false });
    });

    expect(document.activeElement).toBe(trigger);
  });
});
