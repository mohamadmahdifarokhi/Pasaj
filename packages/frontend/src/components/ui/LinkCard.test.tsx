import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, it, expect, vi } from 'vitest';

import { LinkCard } from './LinkCard';

describe('LinkCard', () => {
  it('renders a button-role element when no href is provided', () => {
    render(<LinkCard>کارت</LinkCard>);
    const card = screen.getByRole('button', { name: 'کارت' });
    expect(card).toHaveAttribute('tabindex', '0');
  });

  it('button mode: Enter and Space both activate identically to click', () => {
    const onClick = vi.fn();
    render(<LinkCard onClick={onClick}>کارت</LinkCard>);
    const card = screen.getByRole('button');
    fireEvent.click(card);
    fireEvent.keyDown(card, { key: 'Enter' });
    fireEvent.keyDown(card, { key: ' ' });
    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it('renders an internal href as a link', () => {
    render(<LinkCard href="/products">محصولات</LinkCard>);
    const card = screen.getByRole('link', { name: 'محصولات' });
    expect(card).toHaveAttribute('href', '/products');
  });

  it('link mode: Space synthesizes a single click matching a mouse click', () => {
    const onClick = vi.fn();
    render(
      <LinkCard href="/products" onClick={onClick}>
        محصولات
      </LinkCard>,
    );
    const card = screen.getByRole('link');
    fireEvent.click(card);
    fireEvent.keyDown(card, { key: ' ' });
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('renders an external href with target and rel', () => {
    render(<LinkCard href="https://example.com">خارجی</LinkCard>);
    const card = screen.getByRole('link', { name: 'خارجی' });
    expect(card).toHaveAttribute('target', '_blank');
    expect(card).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('applies focus-ring and cursor-pointer', () => {
    render(<LinkCard>کارت</LinkCard>);
    const card = screen.getByRole('button');
    expect(card).toHaveClass('focus-ring');
    expect(card).toHaveClass('cursor-pointer');
  });
});
