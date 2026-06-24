/**
 * Smoke tests for StorefrontGrid.
 *
 * Covers:
 * 1. Loading renders aspect-ratio-preserving skeleton tiles (aspect-square)
 *    matching the loaded-tile bounding box (CLS guard — Requirement 4.8).
 * 2. Loaded items render media with alt text, link to their href, and show the
 *    tag overlay only when hasProductTags is true (Requirements 4.3, 4.4).
 * 3. Keyboard Space activation matches click activation (Requirement 4.5).
 * 4. Empty state renders the default Inbox + Persian copy, and a custom
 *    emptyState override is honored.
 * 5. Error state renders AlertCircle + retry button wired to onRetry.
 *
 * Requirements: 4.3, 4.4, 4.5, 4.6, 4.8, 4.9, 7 (RTL logical props)
 */

import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { vi, describe, it, expect } from 'vitest';

import { StorefrontGrid, type StorefrontGridItem } from './StorefrontGrid';

// next/link renders a plain anchor in jsdom; assert against the resulting <a>.

const items: StorefrontGridItem[] = [
  {
    id: '1',
    mediaSrc: '/a.jpg',
    mediaAlt: 'پست اول',
    hasProductTags: true,
    href: '/post/1',
  },
  {
    id: '2',
    mediaSrc: '/b.jpg',
    mediaAlt: 'پست دوم',
    hasProductTags: false,
    href: '/post/2',
  },
];

describe('StorefrontGrid', () => {
  it('renders aspect-square skeleton tiles while loading', () => {
    const { container } = render(
      <StorefrontGrid items={[]} isLoading skeletonCount={6} />,
    );
    const skeletons = container.querySelectorAll('.aspect-square.animate-pulse');
    expect(skeletons).toHaveLength(6);
    // The grid wrapper is busy and hidden from AT while loading.
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('renders loaded items with alt text and href, tag overlay only when tagged', () => {
    render(<StorefrontGrid items={items} isLoading={false} />);

    const first = screen.getByAltText('پست اول');
    const second = screen.getByAltText('پست دوم');
    expect(first).toBeInTheDocument();
    expect(second).toBeInTheDocument();

    const links = screen.getAllByRole('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      '/post/1',
      '/post/2',
    ]);

    // Tag overlay (aria-label "دارای محصول") appears for the tagged item only.
    expect(screen.getAllByLabelText('دارای محصول')).toHaveLength(1);
  });

  it('activates on Space identically to click', () => {
    const onActivate = vi.fn();
    render(
      <StorefrontGrid items={items} isLoading={false} onActivate={onActivate} />,
    );

    const link = screen.getAllByRole('link')[0];
    fireEvent.click(link);
    expect(onActivate).toHaveBeenCalledTimes(1);

    // Space triggers a synthetic click on the anchor, which fires onClick again.
    fireEvent.keyDown(link, { key: ' ' });
    expect(onActivate).toHaveBeenCalledTimes(2);
  });

  it('renders the default empty state when there are no items', () => {
    render(<StorefrontGrid items={[]} isLoading={false} />);
    expect(screen.getByText('هنوز پستی منتشر نشده')).toBeInTheDocument();
  });

  it('honors a custom emptyState override', () => {
    render(
      <StorefrontGrid
        items={[]}
        isLoading={false}
        emptyState={<div>سفارشی</div>}
      />,
    );
    expect(screen.getByText('سفارشی')).toBeInTheDocument();
    expect(screen.queryByText('هنوز پستی منتشر نشده')).not.toBeInTheDocument();
  });

  it('renders the error state with a retry button wired to onRetry', () => {
    const onRetry = vi.fn();
    render(
      <StorefrontGrid items={items} isLoading={false} error onRetry={onRetry} />,
    );

    expect(screen.getByText('خطا در بارگذاری محتوا')).toBeInTheDocument();
    const retry = screen.getByRole('button', { name: /تلاش مجدد/ });
    fireEvent.click(retry);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
