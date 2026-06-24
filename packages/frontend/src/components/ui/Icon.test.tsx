import { render } from '@testing-library/react';
import React from 'react';

import {
  Icon,
  ChevronStart,
  ChevronEnd,
  ArrowStart,
  ArrowEnd,
} from './Icon';

describe('Icon', () => {
  describe('Rendering', () => {
    it('renders an SVG for a valid lucide icon name', () => {
      const { container } = render(<Icon name="ShoppingCart" />);
      const svg = container.querySelector('svg');
      expect(svg).toBeInTheDocument();
    });

    it('renders nothing for an invalid icon name', () => {
      // @ts-expect-error — intentionally passing a non-icon export name
      const { container } = render(<Icon name="thisIsNotAnIcon" />);
      expect(container.querySelector('svg')).not.toBeInTheDocument();
    });
  });

  describe('Accessibility (Req 2.7)', () => {
    it('is decorative (aria-hidden) when no aria-label is provided', () => {
      const { container } = render(<Icon name="Search" />);
      const svg = container.querySelector('svg')!;
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).not.toHaveAttribute('aria-label');
      expect(svg).not.toHaveAttribute('role', 'img');
    });

    it('is labelled (role=img + aria-label) when an aria-label is provided', () => {
      const { container } = render(<Icon name="Search" aria-label="جستجو" />);
      const svg = container.querySelector('svg')!;
      expect(svg).toHaveAttribute('role', 'img');
      expect(svg).toHaveAttribute('aria-label', 'جستجو');
      expect(svg).not.toHaveAttribute('aria-hidden');
    });

    it('treats an empty aria-label as decorative', () => {
      const { container } = render(<Icon name="Search" aria-label="" />);
      const svg = container.querySelector('svg')!;
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).not.toHaveAttribute('role', 'img');
    });
  });

  describe('Sizing (Req 2.4)', () => {
    it.each([
      ['xs', 'w-4', 'h-4'],
      ['sm', 'w-5', 'h-5'],
      ['md', 'w-6', 'h-6'],
      ['lg', 'w-7', 'h-7'],
    ] as const)('size=%s resolves to %s %s', (size, w, h) => {
      const { container } = render(<Icon name="Search" size={size} />);
      const svg = container.querySelector('svg')!;
      expect(svg).toHaveClass(w, h);
    });

    it('defaults to md (w-6 h-6) when size is omitted', () => {
      const { container } = render(<Icon name="Search" />);
      expect(container.querySelector('svg')!).toHaveClass('w-6', 'h-6');
    });

    it('merges a custom className', () => {
      const { container } = render(<Icon name="Search" className="text-danger" />);
      expect(container.querySelector('svg')!).toHaveClass('text-danger');
    });
  });

  describe('Directional mirroring (Req 2.5, 9.2)', () => {
    it('applies rtl mirror class when directional', () => {
      const { container } = render(<Icon name="ChevronRight" directional />);
      expect(container.querySelector('svg')!).toHaveClass('rtl:-scale-x-100');
    });

    it('does not apply rtl mirror class by default', () => {
      const { container } = render(<Icon name="ChevronRight" />);
      expect(container.querySelector('svg')!).not.toHaveClass('rtl:-scale-x-100');
    });
  });

  describe('Directional aliases', () => {
    it.each([
      [ChevronStart, 'ChevronStart'],
      [ChevronEnd, 'ChevronEnd'],
      [ArrowStart, 'ArrowStart'],
      [ArrowEnd, 'ArrowEnd'],
    ])('%s renders a mirrored SVG', (Alias) => {
      const Component = Alias as React.FC;
      const { container } = render(<Component />);
      const svg = container.querySelector('svg')!;
      expect(svg).toBeInTheDocument();
      expect(svg).toHaveClass('rtl:-scale-x-100');
    });

    it('forwards aria-label through an alias for a meaningful icon', () => {
      const { container } = render(<ChevronEnd aria-label="بعدی" />);
      const svg = container.querySelector('svg')!;
      expect(svg).toHaveAttribute('role', 'img');
      expect(svg).toHaveAttribute('aria-label', 'بعدی');
    });
  });
});
