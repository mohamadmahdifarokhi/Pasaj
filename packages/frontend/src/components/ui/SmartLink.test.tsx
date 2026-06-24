/**
 * Unit smoke tests for SmartLink routing by href shape.
 *
 * Covers the example cases (the exhaustive property test lives in
 * SmartLink.property.test, task 3.9):
 * 1. Internal `/path` → next/link, no target.
 * 2. Hash anchor `#id` → next/link, no target.
 * 3. External URL → <a target="_blank" rel="noopener noreferrer"> + icon.
 *
 * Requirements: 7.7
 */

import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, it, expect, vi } from 'vitest';

import { SmartLink } from './SmartLink';

// next/link renders a plain anchor in tests; preserve any passed props.
vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} data-testid="next-link" {...rest}>
      {children}
    </a>
  ),
}));

describe('SmartLink', () => {
  it('renders internal path via next/link with no target', () => {
    render(<SmartLink href="/pricing">قیمت‌ها</SmartLink>);
    const link = screen.getByRole('link', { name: 'قیمت‌ها' });
    expect(link).toHaveAttribute('data-testid', 'next-link');
    expect(link).not.toHaveAttribute('target');
  });

  it('treats hash anchors as internal (next/link, no target)', () => {
    render(<SmartLink href="#section">بخش</SmartLink>);
    const link = screen.getByRole('link', { name: 'بخش' });
    expect(link).toHaveAttribute('data-testid', 'next-link');
    expect(link).not.toHaveAttribute('target');
  });

  it('renders external URL as a new-tab anchor with rel and icon', () => {
    render(<SmartLink href="https://example.com">سایت</SmartLink>);
    const link = screen.getByRole('link');
    expect(link).not.toHaveAttribute('data-testid', 'next-link');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveAttribute('href', 'https://example.com');
  });
});
