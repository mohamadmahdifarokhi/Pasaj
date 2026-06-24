'use client';

import type { JSX, ReactNode } from 'react';

import { cn } from '../../lib/utils';
import { Icon } from '../ui/Icon';
import { LiveRegion } from '../ui/LiveRegion';
import { Num } from '../ui/Num';
import { SmartLink } from '../ui/SmartLink';

/**
 * Shared loading/empty/no-results presentation for the Marketplace explore page
 * (`/products`).
 *
 * These are pure, token-based, RTL-first presentation components composed from
 * the existing primitives (`Icon`, `LiveRegion`, `Num`, `SmartLink`). They own
 * no data fetching — the parent Marketplace page decides which state to render
 * based on its data layer.
 *
 * Design: "Marketplace explore → Loading / empty / no-results states" and
 * "Error Handling → Component-level error states".
 *
 * Requirements: 5.4, 5.5
 */

/** Default number of skeleton category tiles (matches the design: 6). */
const SKELETON_CATEGORY_COUNT = 6;
/** Default number of skeleton product cards (matches the design: 9). */
const SKELETON_PRODUCT_COUNT = 9;

/** Shared centered-card shell used by the empty / no-results / error states. */
function StateCard({
  children,
  role,
}: {
  children: ReactNode;
  role?: 'status' | 'alert';
}): JSX.Element {
  return (
    <div
      dir="rtl"
      role={role}
      className={cn(
        'mx-auto flex max-w-md flex-col items-center justify-center gap-md',
        'rounded-lg border border-white/10 bg-surface-1 p-2xl text-center',
      )}
    >
      {children}
    </div>
  );
}

export interface MarketplaceLoadingProps {
  /** Number of skeleton category tiles. Defaults to 6. */
  categoryCount?: number;
  /** Number of skeleton product cards. Defaults to 9. */
  productCount?: number;
  /** Optional extra classes for the outer wrapper. */
  className?: string;
}

/**
 * `MarketplaceLoading` — skeleton placeholder for the Marketplace while data
 * loads. Renders a row of category-tile skeletons above a grid of product-card
 * skeletons. Every skeleton is sized to its final aspect ratio (category tiles
 * mirror `CategoryBrowser`'s `w-24` cards; product cards reuse the storefront
 * grid's `aspect-square` box) so the load → loaded transition produces no
 * cumulative layout shift.
 */
export function MarketplaceLoading({
  categoryCount = SKELETON_CATEGORY_COUNT,
  productCount = SKELETON_PRODUCT_COUNT,
  className,
}: MarketplaceLoadingProps): JSX.Element {
  return (
    <div
      dir="rtl"
      aria-busy="true"
      aria-hidden="true"
      className={cn('flex w-full flex-col gap-lg', className)}
    >
      {/* Category-tile skeletons — match CategoryBrowser's w-24 card footprint. */}
      <div className="flex flex-wrap gap-sm">
        {Array.from({ length: categoryCount }).map((_, i) => (
          <div
            key={i}
            className="h-24 w-24 shrink-0 animate-pulse rounded-lg bg-surface-2"
          />
        ))}
      </div>

      {/* Product-card skeletons — match the storefront grid's aspect-square box. */}
      <div className="grid grid-cols-2 gap-sm sm:grid-cols-3 sm:gap-md lg:grid-cols-4">
        {Array.from({ length: productCount }).map((_, i) => (
          <div
            key={i}
            className="aspect-square animate-pulse rounded-lg bg-surface-2"
          />
        ))}
      </div>
    </div>
  );
}

export interface MarketplaceEmptyProps {
  /** Optional extra classes for the outer wrapper. */
  className?: string;
}

/**
 * `MarketplaceEmpty` — shown when no shops are indexed yet (cold platform).
 * Centered card with the Lucide `Store` glyph and Persian copy
 * "هنوز فروشگاهی ثبت نشده".
 */
export function MarketplaceEmpty({ className }: MarketplaceEmptyProps): JSX.Element {
  return (
    <div className={className}>
      <StateCard role="status">
        <Icon name="Store" size="lg" aria-label="خالی" className="text-muted-dark" />
        <p className="text-body text-text-dark">هنوز فروشگاهی ثبت نشده</p>
      </StateCard>
    </div>
  );
}

export interface MarketplaceNoResultsProps {
  /**
   * The query that returned no results. When provided it is echoed in the
   * message so the shopper sees what they searched for.
   */
  query?: string;
  /**
   * Called when the "همه فروشگاه‌ها →" affordance is activated. When provided,
   * the affordance renders as a button that clears the active search in place
   * (no navigation). When omitted, the affordance renders as a `SmartLink` to
   * `clearHref` instead.
   */
  onClearSearch?: () => void;
  /** Destination for the clear-search link when `onClearSearch` is not provided. Defaults to `/products`. */
  clearHref?: string;
  /** Optional extra classes for the outer wrapper. */
  className?: string;
}

/** Shared label/classes for the "all shops" affordance (link or button parity). */
const CLEAR_LABEL = 'همه فروشگاه‌ها →';
const CLEAR_CLASS = cn(
  'inline-flex cursor-pointer items-center gap-xs',
  'rounded-pill bg-surface-2 px-lg py-sm',
  'text-body text-text-dark',
  'border border-white/10',
  'transition-colors duration-base ease-soft',
  'hover:border-brand-500/40 hover:bg-surface-1',
  'focus-ring',
);

/**
 * `MarketplaceNoResults` — shown when a search returns zero matches. Centered
 * card with the Lucide `SearchX` glyph, Persian copy "نتیجه‌ای پیدا نشد", and a
 * "همه فروشگاه‌ها →" affordance that clears the search (button when
 * `onClearSearch` is supplied, otherwise a `SmartLink` to `clearHref`).
 */
export function MarketplaceNoResults({
  query,
  onClearSearch,
  clearHref = '/products',
  className,
}: MarketplaceNoResultsProps): JSX.Element {
  return (
    <div className={className}>
      <StateCard role="status">
        <Icon name="SearchX" size="lg" aria-label="نتیجه‌ای یافت نشد" className="text-muted-dark" />
        <p className="text-body text-text-dark">نتیجه‌ای پیدا نشد</p>
        {query ? (
          <p className="text-sm text-muted-dark">
            برای «{query}» نتیجه‌ای یافت نشد.
          </p>
        ) : null}
        {onClearSearch ? (
          <button type="button" onClick={onClearSearch} className={CLEAR_CLASS}>
            {CLEAR_LABEL}
          </button>
        ) : (
          <SmartLink href={clearHref} className={CLEAR_CLASS}>
            {CLEAR_LABEL}
          </SmartLink>
        )}
      </StateCard>
    </div>
  );
}

export interface MarketplaceResultCountProps {
  /** Number of results currently shown. */
  count: number;
  /**
   * When true (default), the count is also rendered visibly above the grid.
   * The polite `LiveRegion` announcement happens regardless so screen-reader
   * users hear "N نتیجه" after each search.
   */
  visible?: boolean;
  /** Optional extra classes for the visible label. */
  className?: string;
}

/**
 * `MarketplaceResultCount` — announces the result count after a search.
 *
 * A polite `LiveRegion` re-announces "N نتیجه" (Persian digits) whenever the
 * count changes, so assistive-tech users hear how many matches a query
 * produced (Requirements 5.4, 5.5). The same count is optionally shown visibly
 * above the product grid for sighted users.
 */
export function MarketplaceResultCount({
  count,
  visible = true,
  className,
}: MarketplaceResultCountProps): JSX.Element {
  return (
    <>
      {visible ? (
        <p dir="rtl" className={cn('text-sm text-muted-dark', className)}>
          <Num value={count} context="prose" /> نتیجه
        </p>
      ) : null}
      {/* Polite announcement for screen readers — re-fires on each count change. */}
      <LiveRegion politeness="polite">
        <Num value={count} context="prose" /> نتیجه
      </LiveRegion>
    </>
  );
}
