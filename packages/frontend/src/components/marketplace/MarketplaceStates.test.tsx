/**
 * Smoke tests for the Marketplace loading / empty / no-results / result-count
 * states.
 *
 * Covers:
 * 1. MarketplaceLoading renders the default 6 category-tile + 9 product-card
 *    skeletons, sized to their final aspect ratio (no-CLS guard).
 * 2. MarketplaceEmpty renders the Store glyph + "هنوز فروشگاهی ثبت نشده".
 * 3. MarketplaceNoResults renders SearchX + "نتیجه‌ای پیدا نشد" and the
 *    "همه فروشگاه‌ها →" affordance as a button (onClearSearch) or link (href).
 * 4. MarketplaceResultCount announces "N نتیجه" via a polite live region.
 *
 * Requirements: 5.4, 5.5
 */

import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, it, expect, vi } from 'vitest';

// SmartLink renders next/link for internal hrefs — stub it to a plain anchor.
vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import {
  MarketplaceLoading,
  MarketplaceEmpty,
  MarketplaceNoResults,
  MarketplaceResultCount,
} from './MarketplaceStates';

describe('MarketplaceLoading', () => {
  it('renders the default 6 category tiles and 9 product cards as skeletons', () => {
    const { container } = render(<MarketplaceLoading />);
    const categoryTiles = container.querySelectorAll('.h-24.w-24.animate-pulse');
    const productCards = container.querySelectorAll('.aspect-square.animate-pulse');
    expect(categoryTiles).toHaveLength(6);
    expect(productCards).toHaveLength(9);
  });

  it('hides the skeleton region from assistive tech while busy', () => {
    const { container } = render(<MarketplaceLoading />);
    const region = container.firstElementChild;
    expect(region).toHaveAttribute('aria-busy', 'true');
    expect(region).toHaveAttribute('aria-hidden', 'true');
  });

  it('honors custom skeleton counts', () => {
    const { container } = render(
      <MarketplaceLoading categoryCount={3} productCount={4} />,
    );
    expect(container.querySelectorAll('.h-24.w-24.animate-pulse')).toHaveLength(3);
    expect(container.querySelectorAll('.aspect-square.animate-pulse')).toHaveLength(4);
  });
});

describe('MarketplaceEmpty', () => {
  it('renders the Store glyph and the empty copy', () => {
    render(<MarketplaceEmpty />);
    expect(screen.getByText('هنوز فروشگاهی ثبت نشده')).toBeInTheDocument();
    expect(screen.getByLabelText('خالی')).toBeInTheDocument();
  });
});

describe('MarketplaceNoResults', () => {
  it('renders the SearchX glyph and the no-results copy', () => {
    render(<MarketplaceNoResults />);
    expect(screen.getByText('نتیجه‌ای پیدا نشد')).toBeInTheDocument();
    expect(screen.getByLabelText('نتیجه‌ای یافت نشد')).toBeInTheDocument();
  });

  it('echoes the query when provided', () => {
    render(<MarketplaceNoResults query="کفش" />);
    expect(screen.getByText(/کفش/)).toBeInTheDocument();
  });

  it('renders the clear affordance as a button when onClearSearch is provided', () => {
    const onClearSearch = vi.fn();
    render(<MarketplaceNoResults onClearSearch={onClearSearch} />);
    const btn = screen.getByRole('button', { name: /همه فروشگاه‌ها/ });
    fireEvent.click(btn);
    expect(onClearSearch).toHaveBeenCalledTimes(1);
  });

  it('renders the clear affordance as a link to /products by default', () => {
    render(<MarketplaceNoResults />);
    const link = screen.getByRole('link', { name: /همه فروشگاه‌ها/ });
    expect(link).toHaveAttribute('href', '/products');
  });
});

describe('MarketplaceResultCount', () => {
  it('announces the count via a polite live region', () => {
    render(<MarketplaceResultCount count={12} />);
    const region = screen.getByRole('status');
    expect(region).toHaveAttribute('aria-live', 'polite');
    // Persian-digit "12" + " نتیجه".
    expect(region).toHaveTextContent('نتیجه');
    expect(region).toHaveTextContent('۱۲');
  });

  it('omits the visible label when visible=false but still announces', () => {
    const { container } = render(
      <MarketplaceResultCount count={3} visible={false} />,
    );
    // Only the sr-only live region remains (no visible <p>).
    const visibleParagraphs = container.querySelectorAll('p:not(.sr-only)');
    expect(visibleParagraphs).toHaveLength(0);
    expect(screen.getByRole('status')).toHaveTextContent('نتیجه');
  });
});
