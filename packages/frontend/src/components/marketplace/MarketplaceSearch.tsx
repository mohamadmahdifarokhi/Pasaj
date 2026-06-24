'use client';

import { useId, useState, type FormEvent, type JSX } from 'react';

import { cn } from '../../lib/utils';
import { Icon } from '../ui/Icon';
import { Num } from '../ui/Num';
import { SmartLink } from '../ui/SmartLink';

/**
 * A single featured shop surfaced in the trust-signal row (curated / spotlight).
 */
export interface MarketplaceFeaturedShop {
  /** Stable key for the entry. */
  id: string;
  /** Persian display name of the shop. */
  nameFa: string;
  /** Storefront route (e.g. `/serenity`). */
  href: string;
}

/**
 * Trust-signal payload rendered above the long-tail product grid. Every field
 * is optional; the section only renders the signals that are provided so the
 * component degrades gracefully when a signal is unavailable (Requirement 5.4).
 */
export interface MarketplaceTrustSignals {
  /** Number of verified shops — rendered with a verified badge. */
  verifiedShopCount?: number;
  /** Total number of indexed shops on the platform. */
  totalShopCount?: number;
  /** Curated featured shops rendered as a row of links. */
  featuredShops?: MarketplaceFeaturedShop[];
}

export interface MarketplaceSearchProps {
  /** Pre-fills the search input (e.g. from the URL `?q=` param). */
  initialQuery?: string;
  /**
   * Popular search terms rendered as tappable chips beneath the input. At least
   * 4 are shown on mobile and at least 6 on desktop; the list is sliced on
   * render (Requirement 5.2).
   */
  popularSearches: string[];
  /** Called with the trimmed query when the form is submitted or a chip is tapped. */
  onSubmit: (query: string) => void;
  /** Optional trust signals rendered above the long-tail product grid. */
  trustSignals?: MarketplaceTrustSignals;
  /** Optional extra classes for the outer section. */
  className?: string;
}

/** Show up to this many chips on desktop. Chips past the mobile cap are hidden < md. */
const DESKTOP_CHIP_CAP = 6;
/** Show at least this many chips on mobile. */
const MOBILE_CHIP_CAP = 4;

/**
 * `MarketplaceSearch` — the top-of-fold search surface for the Marketplace
 * explore page (`/products`).
 *
 * Layout & behavior:
 * - The `type="search"` input is the topmost interactive element, sized
 *   `w-full md:w-3/5`, with a Lucide `Search` icon as the inline-start
 *   adornment (Requirement 5.1).
 * - Popular-search chips render below as buttons; activating one fills the
 *   input and immediately submits. The list is sliced to show ≥4 on mobile and
 *   ≥6 on desktop (Requirement 5.2).
 * - A trust-signal section (verified-shop badge, total-shop count, curated
 *   featured row) renders above the long-tail product grid (Requirement 5.4).
 * - Submitting calls `onSubmit` so the parent can update the URL search param
 *   and refetch without a full-page reload (Requirement 5.5); this component
 *   owns no data fetching of its own. The existing `SmartSearch.tsx` remains
 *   the standalone data+chrome search widget; it does not currently expose a
 *   reusable `useSmartSearch` hook, so the Marketplace page wires `onSubmit`
 *   straight into its data layer rather than embedding `SmartSearch` here.
 * - Chrome is fully token-based (no literal colors), uses RTL logical
 *   properties, and every interactive element is keyboard-accessible with a
 *   visible focus ring and `cursor-pointer` (Requirements 5.7, 9, 10).
 *
 * Requirements: 5.1, 5.2, 5.4, 5.5, 5.7
 */
export function MarketplaceSearch({
  initialQuery = '',
  popularSearches,
  onSubmit,
  trustSignals,
  className,
}: MarketplaceSearchProps): JSX.Element {
  const [query, setQuery] = useState(initialQuery);
  const inputId = useId();

  const submit = (value: string): void => {
    onSubmit(value.trim());
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    submit(query);
  };

  const handleChipClick = (term: string): void => {
    setQuery(term);
    submit(term);
  };

  // Slice on render: at most DESKTOP_CHIP_CAP chips; chips beyond the mobile cap
  // are visually hidden below the md breakpoint so mobile shows ≥4 and desktop ≥6.
  const chips = popularSearches.slice(0, DESKTOP_CHIP_CAP);

  return (
    <section
      dir="rtl"
      className={cn('flex w-full flex-col gap-lg', className)}
      aria-label="جستجوی بازار"
    >
      {/* Search input — topmost interactive element. */}
      <form role="search" onSubmit={handleFormSubmit} className="w-full">
        <label htmlFor={inputId} className="sr-only">
          جستجو در بازار
        </label>
        <div className="relative w-full md:w-3/5">
          {/* Inline-start adornment. Decorative — the label describes the field. */}
          <span
            className="pointer-events-none absolute inset-y-0 flex items-center ps-md text-muted-dark"
            style={{ insetInlineStart: 0 }}
          >
            <Icon name="Search" size="sm" />
          </span>
          <input
            id={inputId}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="جستجو در محصولات و فروشگاه‌ها..."
            enterKeyHint="search"
            autoComplete="off"
            style={{ textAlign: 'start' }}
            className={cn(
              'w-full ps-2xl pe-md py-md',
              'rounded-pill bg-surface-1 text-text-dark',
              'border border-white/10 placeholder:text-muted-dark',
              'transition-colors duration-base ease-soft',
              'focus-ring',
            )}
          />
        </div>
      </form>

      {/* Popular searches. */}
      {chips.length > 0 && (
        <div className="flex flex-col gap-sm">
          <span className="text-sm text-muted-dark">جستجوهای پرطرفدار</span>
          <ul className="flex flex-wrap gap-sm" role="list">
            {chips.map((term, index) => (
              <li
                key={term}
                className={cn(index >= MOBILE_CHIP_CAP && 'hidden md:block')}
              >
                <button
                  type="button"
                  onClick={() => handleChipClick(term)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-xs',
                    'rounded-pill bg-surface-2 px-md py-xs',
                    'text-sm text-text-dark',
                    'border border-white/10',
                    'transition-colors duration-base ease-soft',
                    'hover:bg-surface-1 hover:border-brand-500/40',
                    'focus-ring',
                  )}
                >
                  <Icon name="TrendingUp" size="xs" className="text-muted-dark" />
                  <span>{term}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Trust signals — above the long-tail grid. */}
      {trustSignals && (
        <TrustSignalSection trustSignals={trustSignals} />
      )}
    </section>
  );
}

/** Renders the verified-badge / shop-count / featured-row trust signals. */
function TrustSignalSection({
  trustSignals,
}: {
  trustSignals: MarketplaceTrustSignals;
}): JSX.Element | null {
  const { verifiedShopCount, totalShopCount, featuredShops } = trustSignals;

  const hasVerified = typeof verifiedShopCount === 'number';
  const hasTotal = typeof totalShopCount === 'number';
  const featured = featuredShops ?? [];
  const hasFeatured = featured.length > 0;

  if (!hasVerified && !hasTotal && !hasFeatured) {
    return null;
  }

  return (
    <div
      className="flex flex-col gap-md rounded-lg bg-surface-1 p-lg"
      aria-label="نشان‌های اعتماد"
    >
      {(hasVerified || hasTotal) && (
        <div className="flex flex-wrap items-center gap-lg">
          {verifiedShopCount !== undefined && (
            <span className="inline-flex items-center gap-xs text-sm text-text-dark">
              <Icon
                name="BadgeCheck"
                size="sm"
                className="text-brand-500"
                aria-label="فروشگاه تأییدشده"
              />
              <Num value={verifiedShopCount} context="prose" />
              <span className="text-muted-dark">فروشگاه تأییدشده</span>
            </span>
          )}
          {totalShopCount !== undefined && (
            <span className="inline-flex items-center gap-xs text-sm text-text-dark">
              <Icon name="Store" size="sm" className="text-muted-dark" />
              <Num value={totalShopCount} context="prose" />
              <span className="text-muted-dark">فروشگاه فعال</span>
            </span>
          )}
        </div>
      )}

      {hasFeatured && (
        <div className="flex flex-col gap-sm">
          <span className="text-sm text-muted-dark">فروشگاه‌های منتخب</span>
          <ul className="flex flex-wrap gap-sm" role="list">
            {featured.map((shop) => (
              <li key={shop.id}>
                <SmartLink
                  href={shop.href}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-xs',
                    'rounded-pill bg-surface-2 px-md py-xs',
                    'text-sm text-text-dark',
                    'border border-white/10',
                    'transition-colors duration-base ease-soft',
                    'hover:border-brand-500/40',
                    'focus-ring',
                  )}
                >
                  <Icon name="Star" size="xs" className="text-brand-500" />
                  <span>{shop.nameFa}</span>
                </SmartLink>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default MarketplaceSearch;
