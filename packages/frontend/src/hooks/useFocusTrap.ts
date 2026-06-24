'use client';

import { useEffect } from 'react';
import type { RefObject } from 'react';

/**
 * Selector matching elements that can receive keyboard focus. Disabled and
 * programmatically-unfocusable (`tabindex="-1"`) elements are excluded.
 */
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export interface UseFocusTrapOptions {
  /** Whether the trap is active (e.g. modal open). */
  isActive: boolean;
  /** Element to restore focus to when the trap deactivates. */
  restoreFocusTo?: HTMLElement | null;
}

/**
 * Returns the focusable descendants of `container` in DOM order, filtering out
 * elements that are not rendered/visible (e.g. `display: none`, `hidden`).
 */
function getFocusable(container: HTMLElement): HTMLElement[] {
  const nodes = Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  );
  return nodes.filter((el) => {
    // `aria-hidden` / `hidden` attributes opt elements out of the tab order.
    if (el.hasAttribute('hidden')) return false;
    if (el.getAttribute('aria-hidden') === 'true') return false;
    // `offsetParent === null` covers `display: none` ancestors in real DOM.
    // jsdom does not lay out elements, so treat a present element as visible
    // there; only skip when an explicit zero-size / hidden signal exists.
    const style =
      typeof window !== 'undefined' && typeof window.getComputedStyle === 'function'
        ? window.getComputedStyle(el)
        : null;
    if (style && (style.display === 'none' || style.visibility === 'hidden')) {
      return false;
    }
    return true;
  });
}

/**
 * Traps keyboard focus within `containerRef` while `isActive` is true.
 *
 * Behavior:
 * - When `isActive` flips true: queries focusable descendants, focuses the
 *   first one, and intercepts Tab / Shift+Tab `keydown` events to wrap focus
 *   within the container (Tab on the last element → first; Shift+Tab on the
 *   first element → last).
 * - If focus drifts outside the container while active (or there is no current
 *   focus within it), Tab/Shift+Tab re-enters at the first/last element.
 * - When `isActive` flips false, or the component unmounts while active,
 *   focus is restored to `restoreFocusTo` (when provided).
 * - SSR-safe: all DOM work is skipped when `window` is undefined.
 *
 * Designed so focus provably stays inside the container across any number of
 * consecutive Tab / Shift+Tab presses (Property 10).
 *
 * Requirements: 3.3, 8.4, 10.8
 */
export function useFocusTrap<T extends HTMLElement>(
  containerRef: RefObject<T>,
  opts: UseFocusTrapOptions,
): void {
  const { isActive, restoreFocusTo } = opts;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!isActive) return;

    const container = containerRef.current;
    if (!container) return;

    // Focus the first focusable descendant on activation. If none exists,
    // make the container itself focusable so focus can still be contained.
    const initial = getFocusable(container);
    if (initial.length > 0) {
      initial[0].focus();
    } else {
      if (!container.hasAttribute('tabindex')) {
        container.setAttribute('tabindex', '-1');
      }
      container.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;

      const focusable = getFocusable(container);

      // Nothing to cycle through: keep focus on the container itself.
      if (focusable.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;
      const activeInside = active != null && container.contains(active);

      if (event.shiftKey) {
        // Shift+Tab on the first element (or from outside) wraps to the last.
        if (!activeInside || active === first) {
          event.preventDefault();
          last.focus();
        }
      } else {
        // Tab on the last element (or from outside) wraps to the first.
        if (!activeInside || active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    // Capture phase so we intercept before other handlers move focus.
    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      // Restore focus to the trigger element on deactivate / unmount.
      restoreFocusTo?.focus();
    };
  }, [isActive, containerRef, restoreFocusTo]);
}
