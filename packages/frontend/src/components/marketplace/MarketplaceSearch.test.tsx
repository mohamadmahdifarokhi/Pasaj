/**
 * Smoke tests for MarketplaceSearch.
 *
 * Covers:
 * 1. Renders a type="search" input as the topmost interactive element.
 * 2. Submitting the form calls onSubmit with the trimmed query.
 * 3. Clicking a popular-search chip fills the input and submits that term.
 * 4. At least 6 chips render (desktop cap) and ≥4 are always visible.
 * 5. Trust signals (verified badge / shop count / featured row) render when provided.
 *
 * Requirements: 5.1, 5.2, 5.4, 5.5, 5.7
 */

import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { describe, it, expect, vi } from 'vitest';

import { MarketplaceSearch } from './MarketplaceSearch';

// next/link (via SmartLink in the featured row) renders a plain anchor in tests.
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

const popularSearches = [
  'کفش',
  'لباس',
  'کیف',
  'ساعت',
  'عینک',
  'لوازم آرایشی',
  'کتاب', // 7th — beyond the desktop cap, should not render
];

describe('MarketplaceSearch', () => {
  it('renders a type="search" input', () => {
    render(
      <MarketplaceSearch popularSearches={popularSearches} onSubmit={vi.fn()} />,
    );
    const input = screen.getByRole('searchbox');
    expect(input).toHaveAttribute('type', 'search');
  });

  it('pre-fills the input from initialQuery', () => {
    render(
      <MarketplaceSearch
        initialQuery="کفش ورزشی"
        popularSearches={popularSearches}
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.getByRole('searchbox')).toHaveValue('کفش ورزشی');
  });

  it('submits the trimmed query on form submit', () => {
    const onSubmit = vi.fn();
    render(
      <MarketplaceSearch popularSearches={popularSearches} onSubmit={onSubmit} />,
    );
    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: '  کفش  ' } });
    fireEvent.submit(input);
    expect(onSubmit).toHaveBeenCalledWith('کفش');
  });

  it('fills the input and submits when a popular chip is clicked', () => {
    const onSubmit = vi.fn();
    render(
      <MarketplaceSearch popularSearches={popularSearches} onSubmit={onSubmit} />,
    );
    fireEvent.click(screen.getByRole('button', { name: /لباس/ }));
    expect(onSubmit).toHaveBeenCalledWith('لباس');
    expect(screen.getByRole('searchbox')).toHaveValue('لباس');
  });

  it('caps chips at 6 (desktop) and renders at least 4', () => {
    render(
      <MarketplaceSearch popularSearches={popularSearches} onSubmit={vi.fn()} />,
    );
    // The 7th term is sliced off entirely.
    expect(screen.queryByRole('button', { name: /کتاب/ })).toBeNull();
    // The first 6 render.
    expect(screen.getByRole('button', { name: /عینک/ })).toBeInTheDocument();
    expect(screen.getAllByRole('button').length).toBe(6);
  });

  it('renders trust signals (verified badge, shop count, featured row) when provided', () => {
    render(
      <MarketplaceSearch
        popularSearches={popularSearches}
        onSubmit={vi.fn()}
        trustSignals={{
          verifiedShopCount: 128,
          totalShopCount: 540,
          featuredShops: [
            { id: '1', nameFa: 'فروشگاه سرنیتی', href: '/serenity' },
          ],
        }}
      />,
    );
    expect(screen.getByLabelText('فروشگاه تأییدشده')).toBeInTheDocument();
    expect(screen.getByText('فروشگاه تأییدشده')).toBeInTheDocument();
    expect(screen.getByText('فروشگاه فعال')).toBeInTheDocument();
    const featured = screen.getByRole('link', { name: /فروشگاه سرنیتی/ });
    expect(featured).toHaveAttribute('href', '/serenity');
  });

  it('omits the trust-signal section when no signals are provided', () => {
    render(
      <MarketplaceSearch popularSearches={popularSearches} onSubmit={vi.fn()} />,
    );
    expect(screen.queryByLabelText('نشان‌های اعتماد')).toBeNull();
  });
});
