import { render, screen } from '@testing-library/react';
import React from 'react';

import { LiveRegion } from './LiveRegion';

describe('LiveRegion', () => {
  it('renders a status role with default polite politeness and sr-only', () => {
    render(<LiveRegion message="در حال بارگذاری" />);
    const region = screen.getByRole('status');
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveAttribute('aria-atomic', 'true');
    expect(region).toHaveClass('sr-only');
    expect(region).toHaveTextContent('در حال بارگذاری');
  });

  it('applies assertive politeness when requested', () => {
    render(<LiveRegion politeness="assertive" message="خطا" />);
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'assertive');
  });

  it('prefers children over message when both are provided', () => {
    render(
      <LiveRegion message="ignored">
        <span>۳ نتیجه</span>
      </LiveRegion>
    );
    const region = screen.getByRole('status');
    expect(region).toHaveTextContent('۳ نتیجه');
    expect(region).not.toHaveTextContent('ignored');
  });

  it('appends custom className after sr-only', () => {
    render(<LiveRegion message="x" className="extra" />);
    const region = screen.getByRole('status');
    expect(region).toHaveClass('sr-only');
    expect(region).toHaveClass('extra');
  });
});
