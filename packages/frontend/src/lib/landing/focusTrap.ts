/**
 * focusTrap — tiny zero-dependency focus-trap utility.
 *
 * Traps keyboard focus within a container element, wrapping Tab/Shift+Tab at
 * the edges. Moves initial focus to the first focusable element on activation.
 * Returns a cleanup function that removes all listeners.
 *
 * Requirements: 2.3, 4.5, 5.2
 */

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
}

/**
 * Activate a focus trap on `container`.
 *
 * @returns Cleanup function — call it to deactivate the trap.
 */
export function trapFocus(container: HTMLElement): () => void {
  const focusable = getFocusable(container);

  // Move initial focus into the container
  if (focusable.length > 0) {
    focusable[0].focus();
  }

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return;

    const focusableNow = getFocusable(container);
    if (focusableNow.length === 0) return;

    const first = focusableNow[0];
    const last = focusableNow[focusableNow.length - 1];

    if (e.shiftKey) {
      // Shift+Tab: if focus is on first element, wrap to last
      if (document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
    } else {
      // Tab: if focus is on last element, wrap to first
      if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  container.addEventListener('keydown', handleKeyDown);

  return () => {
    container.removeEventListener('keydown', handleKeyDown);
  };
}
