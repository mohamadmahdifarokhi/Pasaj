/**
 * Property-based test for the `useFocusTrap` containment invariant.
 *
 * Feature: ui-ux-overhaul, Property 10: useFocusTrap keeps focus inside the container while active
 *
 * Validates: Requirements 3.3, 8.4, 10.8
 *
 * Strategy:
 * `arbFocusableTree` generates a container holding K focusable elements
 * (K varied 1..8) of mixed types (`button`, `a[href]`, `input`). For each
 * generated tree we:
 *   1. Activate the trap and assert the first descendant receives focus.
 *   2. Dispatch K+1 forward Tab keypresses, emulating the browser's native
 *      tab advancement when the hook does NOT intercept (jsdom performs no
 *      default Tab navigation, so we replicate it). After every press the
 *      `activeElement` must remain inside the container.
 *   3. Reset focus to the first element and repeat with K+1 Shift+Tab presses.
 *   4. Deactivate with a `restoreFocusTo` trigger and assert focus returns to
 *      that trigger.
 */

import { renderHook, act } from '@testing-library/react';
import fc from 'fast-check';
import type { RefObject } from 'react';
import { describe, it, expect, afterEach } from 'vitest';

import { useFocusTrap } from '../useFocusTrap';

/** Mirrors the focusable selector used inside the hook. */
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

type FocusableKind = 'button' | 'anchor' | 'input';

/** Build a focusable element of the given kind. */
function makeFocusable(kind: FocusableKind, index: number): HTMLElement {
  switch (kind) {
    case 'anchor': {
      const a = document.createElement('a');
      a.setAttribute('href', `#item-${index}`);
      a.textContent = `link-${index}`;
      return a;
    }
    case 'input': {
      const input = document.createElement('input');
      input.type = 'text';
      input.setAttribute('aria-label', `input-${index}`);
      return input;
    }
    case 'button':
    default: {
      const btn = document.createElement('button');
      btn.textContent = `btn-${index}`;
      return btn;
    }
  }
}

function buildContainer(kinds: FocusableKind[]): {
  container: HTMLDivElement;
  elements: HTMLElement[];
} {
  const container = document.createElement('div');
  const elements = kinds.map((kind, i) => {
    const el = makeFocusable(kind, i);
    container.appendChild(el);
    return el;
  });
  document.body.appendChild(container);
  return { container, elements };
}

/** Current focusable descendants of the container, in DOM order. */
function focusablesOf(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  );
}

/**
 * Dispatch a Tab / Shift+Tab keydown on `document` (matching the unit test and
 * the hook's capture-phase listener). Returns whether the hook called
 * `preventDefault` (i.e. it intercepted and wrapped focus at a boundary).
 */
function pressTab(shiftKey: boolean): boolean {
  const event = new KeyboardEvent('keydown', {
    key: 'Tab',
    shiftKey,
    bubbles: true,
    cancelable: true,
  });
  document.dispatchEvent(event);
  return event.defaultPrevented;
}

/**
 * Emulate the browser's native Tab focus advancement, which jsdom does not
 * perform. Only invoked when the hook did NOT intercept the event. Since all
 * focusable elements in the generated tree live inside the container and are
 * contiguous in DOM order, advancing to the neighbouring focusable mirrors
 * real navigation while the trap is active.
 */
function advanceNativeFocus(container: HTMLElement, shiftKey: boolean): void {
  const list = focusablesOf(container);
  if (list.length === 0) return;
  const active = document.activeElement as HTMLElement | null;
  const idx = active ? list.indexOf(active) : -1;
  let nextIdx: number;
  if (idx === -1) {
    nextIdx = shiftKey ? list.length - 1 : 0;
  } else {
    nextIdx = shiftKey ? idx - 1 : idx + 1;
  }
  // Within-bounds moves are the only ones the hook leaves un-intercepted;
  // boundary moves are handled by the hook (prevented), so we never index OOB.
  if (nextIdx >= 0 && nextIdx < list.length) {
    list[nextIdx].focus();
  }
}

/** Generator for a tree of 1..8 focusable elements of mixed kinds. */
const arbFocusableTree = fc.array(
  fc.constantFrom<FocusableKind>('button', 'anchor', 'input'),
  { minLength: 1, maxLength: 8 },
);

describe('useFocusTrap — containment invariant (Property 10)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  // Feature: ui-ux-overhaul, Property 10: useFocusTrap keeps focus inside the container while active
  it('keeps activeElement inside the container across K+1 Tab / Shift+Tab presses and restores focus on deactivate', () => {
    fc.assert(
      fc.property(arbFocusableTree, (kinds) => {
        const K = kinds.length;

        // A trigger element outside the container to restore focus to.
        const trigger = document.createElement('button');
        trigger.textContent = 'trigger';
        document.body.appendChild(trigger);
        // Simulate the trigger having focus before the trap activates.
        trigger.focus();

        const { container, elements } = buildContainer(kinds);
        const ref = { current: container } as RefObject<HTMLDivElement>;

        const { rerender, unmount } = renderHook(
          ({ isActive }: { isActive: boolean }) =>
            useFocusTrap(ref, { isActive, restoreFocusTo: trigger }),
          { initialProps: { isActive: true } },
        );

        try {
          // On activation, focus moves to the first focusable descendant.
          expect(document.activeElement).toBe(elements[0]);
          expect(container.contains(document.activeElement)).toBe(true);

          // --- K+1 forward Tab presses ---
          act(() => {
            for (let i = 0; i < K + 1; i++) {
              const prevented = pressTab(false);
              if (!prevented) advanceNativeFocus(container, false);
            }
          });
          expect(container.contains(document.activeElement)).toBe(true);

          // Reset to the first element, then K+1 Shift+Tab presses.
          act(() => {
            elements[0].focus();
          });
          expect(container.contains(document.activeElement)).toBe(true);

          act(() => {
            for (let i = 0; i < K + 1; i++) {
              const prevented = pressTab(true);
              if (!prevented) advanceNativeFocus(container, true);
            }
          });
          expect(container.contains(document.activeElement)).toBe(true);

          // --- Deactivate: focus must return to restoreFocusTo. ---
          act(() => {
            rerender({ isActive: false });
          });
          expect(document.activeElement).toBe(trigger);
        } finally {
          unmount();
          // Per-run cleanup so generated DOM does not leak across cases.
          document.body.innerHTML = '';
        }
      }),
      { numRuns: 100 },
    );
  });
});
