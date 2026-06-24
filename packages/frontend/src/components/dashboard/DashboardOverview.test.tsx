/**
 * Unit smoke tests for DashboardOverview (Bento grid + card states).
 *
 * Covers:
 * 1. Renders all five Bento cards (revenue, recent content, product count,
 *    wallet balance, quick actions) in their idle state.
 * 2. The loading state renders skeleton placeholders, not final content.
 * 3. The error state renders the message + a retry button that invokes onRetry.
 * 4. Numeric prose values render in Persian numerals via <Num>.
 *
 * Requirements: 3.4, 3.5, 3.8, 3.9
 */

import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { vi, describe, it, expect } from 'vitest';

import { DashboardOverview } from './DashboardOverview';
import type { DashboardOverviewProps } from './DashboardOverview';

function makeProps(overrides: Partial<DashboardOverviewProps> = {}): DashboardOverviewProps {
  return {
    revenue: { state: 'idle', payload: { amountToman: 1234567, deltaPct: 12.5 } },
    recentContent: {
      state: 'idle',
      payload: { items: [{ id: '1', titleFa: 'پست اول' }] },
    },
    productCount: { state: 'idle', payload: { count: 42 } },
    wallet: { state: 'idle', payload: { balanceToman: 5000 } },
    ...overrides,
  };
}

describe('DashboardOverview', () => {
  it('renders all five Bento cards in idle state', () => {
    render(<DashboardOverview {...makeProps()} />);
    expect(screen.getByText('درآمد کل')).toBeInTheDocument();
    expect(screen.getByText('محتوای اخیر')).toBeInTheDocument();
    expect(screen.getByText('تعداد محصولات')).toBeInTheDocument();
    expect(screen.getByText('موجودی کیف پول')).toBeInTheDocument();
    expect(screen.getByText('اقدامات سریع')).toBeInTheDocument();
  });

  it('renders Persian numerals in summary-card prose', () => {
    render(<DashboardOverview {...makeProps()} />);
    // Product count 42 → Persian ۴۲.
    expect(screen.getByText('۴۲')).toBeInTheDocument();
    // Revenue + wallet use formatCurrencyIRR (Persian digits + تومان suffix).
    expect(screen.getAllByText(/تومان$/).length).toBeGreaterThanOrEqual(2);
  });

  it('renders skeletons (not final content) while loading', () => {
    render(
      <DashboardOverview
        {...makeProps({ productCount: { state: 'loading', payload: null } })}
      />,
    );
    // The card title still renders, but the count value does not.
    expect(screen.getByText('تعداد محصولات')).toBeInTheDocument();
    expect(screen.queryByText('۴۲')).not.toBeInTheDocument();
  });

  it('renders an error message + working retry button', () => {
    const onRetry = vi.fn();
    render(
      <DashboardOverview
        {...makeProps({
          wallet: { state: 'error', errorFa: 'خطا در دریافت موجودی', onRetry },
        })}
      />,
    );
    expect(screen.getByText('خطا در دریافت موجودی')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /تلاش مجدد/ }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
