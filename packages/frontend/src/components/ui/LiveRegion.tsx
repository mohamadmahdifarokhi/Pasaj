'use client';

import type { ReactNode } from 'react';

export interface LiveRegionProps {
  /**
   * ARIA live politeness level.
   * - `polite`: announced when the user is idle (status updates, result counts).
   * - `assertive`: announced immediately, interrupting the user (errors).
   */
  politeness?: 'polite' | 'assertive';
  /** Convenience message; rendered as the live region's text content. */
  message?: string;
  /** Arbitrary content; takes precedence over `message` when provided. */
  children?: ReactNode;
  /** Optional extra classes appended after the sr-only visually-hidden class. */
  className?: string;
}

/**
 * Visually-hidden ARIA live region for screen-reader announcements.
 *
 * Renders `role="status"` with a configurable `aria-live` politeness and
 * `aria-atomic="true"` so the full message is re-announced on each change.
 * The `sr-only` utility keeps the region off-screen while remaining
 * accessible to assistive technology.
 *
 * Used by Auth_Flows (submission state changes), Marketplace (result counts
 * after search), and the Storefront grid (loading completion).
 *
 * Requirements: 10.1, 10.7
 */
export function LiveRegion({
  politeness = 'polite',
  message,
  children,
  className,
}: LiveRegionProps): JSX.Element {
  return (
    <div
      role="status"
      aria-live={politeness}
      aria-atomic="true"
      className={className ? `sr-only ${className}` : 'sr-only'}
    >
      {children ?? message}
    </div>
  );
}

export default LiveRegion;
