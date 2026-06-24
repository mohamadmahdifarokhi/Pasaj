'use client';

import type { JSX } from 'react';

import { cn } from '../../lib/utils';
import { Icon, type IconName } from '../ui/Icon';

import styles from './CategoryBrowser.module.css';

/**
 * A single browsable category surfaced in the Marketplace category browser.
 */
export interface MarketplaceCategory {
  /** Stable identifier passed back to `onSelect` when the card is activated. */
  id: string;
  /** Persian display label rendered beneath the icon. */
  labelFa: string;
  /** Lucide icon name (via the `<Icon>` wrapper) shown on the card. */
  icon: IconName;
  /** Optional filter slug/value; defaults to `id` for routing/filtering callers. */
  slug?: string;
}

export interface CategoryBrowserProps {
  /** Category cards to render, in display order. */
  categories: MarketplaceCategory[];
  /** Currently-applied category id (drives the active visual + a11y state). */
  activeCategory?: string;
  /** Called with the category id when a card is activated (click or keyboard). */
  onSelect: (categoryId: string) => void;
  /** Optional extra classes for the outer wrapper. */
  className?: string;
}

/**
 * `CategoryBrowser` — the Marketplace category navigation row (`/products`).
 *
 * Layout & behavior:
 * - Each category renders as a card: a Lucide `<Icon>` plus a Persian label
 *   (Requirement 5.3). Cards live in a flex row with scroll-snap.
 * - Below 768px the row scrolls horizontally with momentum + scroll-snap, and
 *   the wrapper clips the inline-axis overflow (`overflow-x: clip`) so the inner
 *   scroll never causes page-level horizontal overflow (Requirement 5.8;
 *   supports property test 5.6). At ≥768px the row wraps instead of scrolling.
 *   The canonical CSS lives in `CategoryBrowser.module.css`.
 * - Activating a card (click, or Enter/Space via the native `<button>`) calls
 *   `onSelect` so the parent applies that category as a grid filter
 *   (Requirement 5.6).
 * - The active card carries a non-color-only cue (inline-start accent bar +
 *   visible `Check` glyph + heavier border) alongside `aria-pressed`, satisfying
 *   the "color is not the only indicator" accessibility rule.
 * - Chrome is fully token-based (no literal colors), uses RTL logical
 *   properties, and every card is keyboard-accessible with a visible focus ring
 *   and `cursor-pointer`.
 *
 * Requirements: 5.3, 5.6, 5.8
 */
export function CategoryBrowser({
  categories,
  activeCategory,
  onSelect,
  className,
}: CategoryBrowserProps): JSX.Element {
  return (
    <nav
      dir="rtl"
      aria-label="دسته‌بندی‌ها"
      className={cn(styles['category-browser-wrapper'], 'w-full', className)}
    >
      <ul className={cn(styles['category-browser'], 'list-none p-0 m-0')} role="list">
        {categories.map((category) => {
          const isActive = activeCategory === category.id;
          return (
            <li key={category.id}>
              <button
                type="button"
                onClick={() => onSelect(category.id)}
                aria-pressed={isActive}
                className={cn(
                  // Card shell.
                  'relative flex w-24 cursor-pointer flex-col items-center gap-sm',
                  'rounded-lg bg-surface-1 px-md py-md',
                  'border text-text-dark',
                  'transition-colors duration-base ease-soft',
                  'hover:bg-surface-2 hover:border-brand-500/40',
                  'focus-ring',
                  // Non-color-only active state: heavier border + accent bar + glyph.
                  isActive
                    ? 'border-brand-500'
                    : 'border-white/10',
                )}
              >
                {/* Inline-start accent bar — a structural (non-color-only) active cue. */}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-md w-1 rounded-pill bg-brand-500"
                    style={{ insetInlineStart: 0 }}
                  />
                )}
                <Icon
                  name={category.icon}
                  size="md"
                  className={isActive ? 'text-brand-500' : 'text-muted-dark'}
                />
                <span className="text-sm text-center leading-tight">
                  {category.labelFa}
                </span>
                {/* Visible check glyph reinforces selection without relying on color. */}
                {isActive && (
                  <Icon
                    name="Check"
                    size="xs"
                    className="text-brand-500"
                    aria-label="انتخاب‌شده"
                  />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export default CategoryBrowser;
