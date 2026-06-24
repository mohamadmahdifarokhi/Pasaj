/**
 * Unit smoke tests for FloatingHeader.
 *
 * Covers:
 * 1. Renders the primary nav landmark and the brand link.
 * 2. `computeCondensed` scroll predicate honours the 4px hysteresis buffer.
 * 3. The mobile navigation sheet opens when the hamburger trigger is clicked.
 *
 * Requirements: 8.1, 8.2, 8.4, 9.1, 10.1
 */

import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { vi, describe, it, expect } from 'vitest';

import { FloatingHeader, computeCondensed } from './FloatingHeader';

// next/navigation is mocked so usePathname returns a deterministic route.
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

describe('FloatingHeader', () => {
  it('renders the navigation landmark and brand link', () => {
    render(<FloatingHeader />);

    // The desktop nav exposes an accessible name.
    expect(
      screen.getByRole('navigation', { name: 'ناوبری اصلی' }),
    ).toBeInTheDocument();

    // Brand link routes home.
    const brand = screen.getByRole('link', { name: 'پاساژ — خانه' });
    expect(brand).toHaveAttribute('href', '/');
  });

  it('opens the mobile sheet when the hamburger is clicked', () => {
    render(<FloatingHeader />);

    // No dialog before interaction.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'باز کردن منو' }));

    const sheet = screen.getByRole('dialog', { name: 'منوی ناوبری' });
    expect(sheet).toBeInTheDocument();
    // The sheet exposes a close control.
    expect(
      within(sheet).getByRole('button', { name: 'بستن منو' }),
    ).toBeInTheDocument();
  });
});

describe('computeCondensed scroll predicate', () => {
  it('condenses from expanded only once scrollY passes the upper threshold', () => {
    expect(computeCondensed(false, 30)).toBe(true);
    expect(computeCondensed(false, 10)).toBe(false);
    // Inside the hysteresis band the expanded state is retained.
    expect(computeCondensed(false, 22)).toBe(false);
  });

  it('stays condensed within the hysteresis band and reverts below it', () => {
    expect(computeCondensed(true, 22)).toBe(true);
    expect(computeCondensed(true, 10)).toBe(false);
  });
});
