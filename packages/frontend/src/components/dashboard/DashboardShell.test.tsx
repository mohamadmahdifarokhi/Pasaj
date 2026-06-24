/**
 * Unit smoke tests for DashboardShell + DashboardSidebar.
 *
 * Covers:
 * 1. Renders the dashboard navigation landmark with all authenticated sections.
 * 2. Active route gets aria-current="page" (the inline-start accent bar is the
 *    non-color cue).
 * 3. The drawer opens via the top-bar hamburger and closes on backdrop click.
 * 4. `isSidebarItemActive` matches the dashboard root exactly and sub-routes by prefix.
 *
 * Requirements: 3.1, 3.2, 3.3, 3.5, 3.10, 8.5
 */

import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { vi, describe, it, expect } from 'vitest';

import { DashboardShell } from './DashboardShell';
import { DASHBOARD_SIDEBAR_ITEMS, isSidebarItemActive } from './DashboardSidebar';

// next/navigation is mocked so usePathname returns a deterministic route.
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/analytics',
}));

const USER = { displayName: 'مریم' };

describe('DashboardShell', () => {
  it('renders the dashboard nav with every authenticated section', () => {
    render(
      <DashboardShell user={USER}>
        <p>محتوای صفحه</p>
      </DashboardShell>,
    );

    // The docked rail exposes the navigation landmark.
    const nav = screen.getAllByRole('navigation', { name: 'ناوبری داشبورد' })[0];
    for (const item of DASHBOARD_SIDEBAR_ITEMS) {
      expect(within(nav).getByText(item.labelFa)).toBeInTheDocument();
    }
  });

  it('marks the active route with aria-current="page"', () => {
    render(
      <DashboardShell user={USER}>
        <p>محتوای صفحه</p>
      </DashboardShell>,
    );

    const nav = screen.getAllByRole('navigation', { name: 'ناوبری داشبورد' })[0];
    const active = within(nav).getByText('تحلیل‌ها').closest('a');
    expect(active).toHaveAttribute('aria-current', 'page');

    const inactive = within(nav).getByText('محصولات').closest('a');
    expect(inactive).not.toHaveAttribute('aria-current');
  });

  it('opens the drawer from the hamburger and closes it on backdrop click', () => {
    render(
      <DashboardShell user={USER}>
        <p>محتوای صفحه</p>
      </DashboardShell>,
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'باز کردن منو' }));
    expect(screen.getByRole('dialog', { name: 'منوی داشبورد' })).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('dashboard-sidebar-backdrop'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders the children in the main column', () => {
    render(
      <DashboardShell user={USER}>
        <p>محتوای صفحه</p>
      </DashboardShell>,
    );
    expect(screen.getByText('محتوای صفحه')).toBeInTheDocument();
  });
});

describe('isSidebarItemActive', () => {
  it('matches the dashboard root only exactly', () => {
    expect(isSidebarItemActive('/dashboard', '/dashboard')).toBe(true);
    expect(isSidebarItemActive('/dashboard', '/dashboard/analytics')).toBe(false);
  });

  it('matches a section and its nested routes', () => {
    expect(isSidebarItemActive('/dashboard/products', '/dashboard/products')).toBe(true);
    expect(
      isSidebarItemActive('/dashboard/products', '/dashboard/products/123'),
    ).toBe(true);
    expect(isSidebarItemActive('/dashboard/products', '/dashboard/wallet')).toBe(false);
  });
});
