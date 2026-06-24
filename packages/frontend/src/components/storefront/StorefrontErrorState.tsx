'use client';

import type { JSX } from 'react';

import { cn } from '../../lib/utils';
import { Icon } from '../ui/Icon';

/**
 * `StorefrontErrorState` — a shared, token-based error fallback for surfacing a
 * Storefront-level failure (e.g. the hero + grid data fetch fails together)
 * with a retry affordance.
 *
 * `StorefrontGrid` already owns its own inline error state (per-grid), and
 * `StorefrontHero` already falls back to its poster image on video failure.
 * This component covers the broader case from the Error Handling table where a
 * page wants a single, consistent fallback that wraps the whole hero/grid
 * region rather than relying on each sub-component's local state.
 *
 * RTL-first, fully token-based chrome (no literal colors), keyboard-accessible
 * retry button with a visible focus ring.
 *
 * Design: "Error Handling → Component-level error states".
 * Requirements: 5.4, 5.5 (announce/recover from failure states)
 */

export interface StorefrontErrorStateProps {
  /** Optional Persian message override. Defaults to a generic load-failure copy. */
  messageFa?: string;
  /** Retry handler wired to the "تلاش مجدد" button. When omitted, no button renders. */
  onRetry?: () => void;
  /** Optional extra classes for the outer wrapper. */
  className?: string;
}

export function StorefrontErrorState({
  messageFa = 'خطا در بارگذاری فروشگاه',
  onRetry,
  className,
}: StorefrontErrorStateProps): JSX.Element {
  return (
    <div
      dir="rtl"
      role="alert"
      className={cn(
        'mx-auto flex max-w-md flex-col items-center justify-center gap-md',
        'rounded-lg border border-danger bg-surface-1 p-2xl text-center',
        className,
      )}
    >
      <Icon name="AlertCircle" size="lg" aria-label="خطا" className="text-danger" />
      <p className="text-body text-text-dark">{messageFa}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className={cn(
            'inline-flex cursor-pointer items-center gap-xs rounded-md bg-brand-500 px-lg py-sm',
            'text-body font-bold text-text-dark shadow-sm',
            'transition-colors duration-base ease-soft hover:bg-brand-600',
            'focus-ring',
          )}
        >
          <Icon name="RotateCw" size="sm" />
          <span>تلاش مجدد</span>
        </button>
      ) : null}
    </div>
  );
}

export default StorefrontErrorState;
