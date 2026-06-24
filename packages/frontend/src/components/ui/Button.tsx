'use client';

import {
  forwardRef,
  type ButtonHTMLAttributes,
  type JSX,
  type KeyboardEvent,
  type Ref,
} from 'react';

import { cn } from '../../lib/utils';

import { Icon } from './Icon';

/** Token-backed visual variants. Each maps to brand/surface chrome tokens. */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

/** Padding / type-scale sizes. */
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Visual variant. Defaults to `primary`. */
  variant?: ButtonVariant;
  /** Size token. Defaults to `md`. */
  size?: ButtonSize;
  /**
   * When true the button shows an in-button Lucide `Loader2` spinner, sets
   * `aria-busy="true"`, and is non-interactive (clicks and keyboard activation
   * are suppressed so a submit cannot fire twice).
   */
  loading?: boolean;
  /** Button label / content. */
  children?: React.ReactNode;
}

/** Variant → token-based chrome classes (no hard-coded colors). */
const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary:
    'bg-brand-500 text-text-dark shadow-sm hover:bg-brand-600 active:bg-brand-700',
  secondary:
    'bg-surface-2 text-text-dark ring-1 ring-white/10 hover:bg-surface-1',
  ghost:
    'bg-transparent text-text-dark hover:bg-surface-2',
};

/** Size → padding + type-scale classes. */
const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: 'px-md py-xs text-sm gap-xs',
  md: 'px-lg py-sm text-body gap-xs',
  lg: 'px-xl py-md text-body gap-sm',
};

/**
 * `<Button>` — the platform's canonical button primitive (sanctioned over any
 * ad-hoc `<button>` chrome; the full duplicate audit is task 11.8).
 *
 * Keyboard parity (Requirement 10.3 / Property 14):
 * - Renders a real native `<button>`, which already activates on click, Enter,
 *   and Space identically in the browser.
 * - It additionally normalizes Enter/Space activation through a single
 *   `event.currentTarget.click()` path so that keyboard activation produces the
 *   *same* handler call (same handler, same arguments, exactly one call) as a
 *   mouse click — including in jsdom, where native buttons do not synthesize a
 *   click from key events. `event.preventDefault()` suppresses the browser's
 *   own native activation so there is no double-fire.
 * - `disabled` and `loading` short-circuit both paths so neither click nor
 *   keyboard can fire the handler.
 *
 * Accessibility:
 * - `.focus-ring` (the single sanctioned focus-visible pattern) + `cursor-pointer`.
 * - `loading` sets `aria-busy="true"` and renders an `aria-hidden` spinner.
 *
 * Requirements: 10.1, 10.3
 */
export const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    type = 'button',
    className,
    children,
    onKeyDown,
    onClick,
    ...rest
  }: ButtonProps,
  ref: Ref<HTMLButtonElement>,
): JSX.Element {
  const isInert = disabled || loading;

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    // `loading` does not set the native `disabled` attribute (so the button
    // stays focusable for SR users), so guard the click path here to prevent
    // duplicate submissions while a request is in flight.
    if (isInert) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    // Preserve any caller-provided keydown handler first.
    onKeyDown?.(event);

    if (isInert || event.defaultPrevented) return;

    // Only Enter and Space activate a button (ARIA APG). Normalize both to a
    // single synthesized click so keyboard activation === click activation.
    // `preventDefault` cancels the browser's own native activation so the
    // handler fires exactly once (no double-fire).
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      event.currentTarget.click();
    }
  };

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      aria-busy={loading || undefined}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={cn(
        'focus-ring inline-flex cursor-pointer select-none items-center justify-center',
        'rounded-md font-bold transition-colors duration-base ease-soft',
        'disabled:cursor-not-allowed disabled:opacity-60',
        VARIANT_CLASS[variant],
        SIZE_CLASS[size],
        className,
      )}
      {...rest}
    >
      {loading && (
        <Icon name="Loader2" size="sm" className="animate-spin" aria-hidden />
      )}
      {children}
    </button>
  );
});

export default Button;
