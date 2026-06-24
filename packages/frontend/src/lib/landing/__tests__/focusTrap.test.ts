/**
 * Unit tests for focusTrap utility.
 *
 * Requirements: 2.3, 4.5, 5.2
 */

import { describe, it, expect, beforeEach } from 'vitest';

import { trapFocus } from '../focusTrap';

function makeContainer(buttonCount: number): HTMLElement {
  const div = document.createElement('div');
  for (let i = 0; i < buttonCount; i++) {
    const btn = document.createElement('button');
    btn.textContent = `Button ${i}`;
    div.appendChild(btn);
  }
  document.body.appendChild(div);
  return div;
}

function fireTab(shiftKey = false) {
  const event = new KeyboardEvent('keydown', {
    key: 'Tab',
    bubbles: true,
    cancelable: true,
    shiftKey,
  });
  document.activeElement?.dispatchEvent(event) ?? document.dispatchEvent(event);
  return event;
}

function buttons(container: HTMLElement): HTMLButtonElement[] {
  return Array.from(container.querySelectorAll('button'));
}

describe('trapFocus', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('moves focus to the first focusable element when activated', () => {
    const container = makeContainer(3);
    trapFocus(container);
    expect(document.activeElement).toBe(buttons(container)[0]);
  });

  it('wraps Tab from last element back to first', () => {
    const container = makeContainer(3);
    trapFocus(container);

    // Move focus to last button manually
    buttons(container)[2].focus();
    expect(document.activeElement).toBe(buttons(container)[2]);

    // Fire Tab — should wrap to first
    const event = fireTab(false);
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(buttons(container)[0]);
  });

  it('wraps Shift+Tab from first element back to last', () => {
    const container = makeContainer(3);
    trapFocus(container);

    // Focus is already on first button after trapFocus
    expect(document.activeElement).toBe(buttons(container)[0]);

    const event = fireTab(true);
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(buttons(container)[2]);
  });

  it('does not prevent default Tab in the middle of the element list', () => {
    const container = makeContainer(3);
    trapFocus(container);

    // Focus middle button
    buttons(container)[1].focus();
    const event = fireTab(false);
    expect(event.defaultPrevented).toBe(false);
  });

  it('cleanup removes the listener so wrapping no longer occurs', () => {
    const container = makeContainer(3);
    const cleanup = trapFocus(container);

    // Deactivate
    cleanup();

    // Focus last button
    buttons(container)[2].focus();
    const event = fireTab(false);
    // No wrapping after cleanup
    expect(event.defaultPrevented).toBe(false);
  });
});
