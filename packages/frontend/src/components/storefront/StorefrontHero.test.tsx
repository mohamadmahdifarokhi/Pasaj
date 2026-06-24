/**
 * Smoke tests for StorefrontHero.
 *
 * Covers:
 * 1. Renders the shop name, bio, and primary CTA pointing at the given href.
 * 2. Video hero renders a <video> with autoPlay/muted/playsInline/loop + poster
 *    and explicit width/height (CLS guard), and wires an IntersectionObserver
 *    (threshold 0.5) that pauses when out of view and plays when in view.
 * 3. Image hero renders content-bearing media with its alt text.
 *
 * Requirements: 4.1, 4.2, 7 (RTL), 9.3, 11.7
 */

import { render, screen } from '@testing-library/react';
import React from 'react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';

import { StorefrontHero } from './StorefrontHero';

// Capture the IntersectionObserver instances created during render so the test
// can drive their callbacks deterministically.
type IOEntryLike = { intersectionRatio: number };
let observerCallback: ((entries: IOEntryLike[]) => void) | null = null;
let observedThreshold: number | number[] | undefined;

class TestIntersectionObserver {
  constructor(
    cb: (entries: IOEntryLike[]) => void,
    options?: { threshold?: number | number[] },
  ) {
    observerCallback = cb;
    observedThreshold = options?.threshold;
  }
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

const videoProps = {
  shop: {
    username: 'serenity',
    nameFa: 'فروشگاه سرنیتی',
    bioFa: 'بهترین محصولات مراقبت از پوست',
    heroMedia: {
      kind: 'video' as const,
      src: '/media/hero.mp4',
      posterSrc: '/media/hero-poster.jpg',
    },
  },
  primaryCtaHref: '/serenity/products',
};

const imageProps = {
  shop: {
    username: 'serenity',
    nameFa: 'فروشگاه سرنیتی',
    bioFa: 'بهترین محصولات مراقبت از پوست',
    heroMedia: {
      kind: 'image' as const,
      src: '/media/hero.jpg',
      alt: 'ویترین فروشگاه سرنیتی',
    },
  },
  primaryCtaHref: '/serenity/products',
};

describe('StorefrontHero', () => {
  let playSpy: ReturnType<typeof vi.spyOn>;
  let pauseSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    observerCallback = null;
    observedThreshold = undefined;
    vi.stubGlobal('IntersectionObserver', TestIntersectionObserver);
    // Stub the media element play/pause so jsdom does not throw.
    playSpy = vi
      .spyOn(HTMLMediaElement.prototype, 'play')
      .mockImplementation(() => Promise.resolve());
    pauseSpy = vi
      .spyOn(HTMLMediaElement.prototype, 'pause')
      .mockImplementation(() => {});
  });

  afterEach(() => {
    // Restore only our own spies — restoreAllMocks() would also clear the
    // global matchMedia/IO mocks installed by the shared vitest setup.
    vi.unstubAllGlobals();
    playSpy.mockRestore();
    pauseSpy.mockRestore();
  });

  it('renders shop name, bio, and a primary CTA to the given href', () => {
    render(<StorefrontHero {...videoProps} />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'فروشگاه سرنیتی' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('بهترین محصولات مراقبت از پوست'),
    ).toBeInTheDocument();

    const cta = screen.getByRole('link', { name: /مشاهده محصولات/ });
    expect(cta).toHaveAttribute('href', '/serenity/products');
  });

  it('renders an autoplaying muted looping video with poster and explicit size', () => {
    const { container } = render(<StorefrontHero {...videoProps} />);

    const video = container.querySelector('video');
    expect(video).not.toBeNull();
    expect(video).toHaveAttribute('poster', '/media/hero-poster.jpg');
    expect(video).toHaveAttribute('width', '1280');
    expect(video).toHaveAttribute('height', '720');
    expect(video).toHaveAttribute('playsinline');
    expect((video as HTMLVideoElement).muted).toBe(true);
    expect((video as HTMLVideoElement).loop).toBe(true);
    expect((video as HTMLVideoElement).autoplay).toBe(true);
  });

  it('pauses the video when out of view and plays it when in view (threshold 0.5)', () => {
    render(<StorefrontHero {...videoProps} />);

    expect(observedThreshold).toBe(0.5);
    expect(observerCallback).toBeTypeOf('function');

    observerCallback!([{ intersectionRatio: 0.2 }]);
    expect(pauseSpy).toHaveBeenCalled();

    observerCallback!([{ intersectionRatio: 0.8 }]);
    expect(playSpy).toHaveBeenCalled();
  });

  it('renders an image hero with its alt text and no video', () => {
    const { container } = render(<StorefrontHero {...imageProps} />);

    expect(container.querySelector('video')).toBeNull();
    // The shared vitest setup mocks next/image to a string render; assert the
    // content-bearing alt text reaches the markup (Requirement 9.3).
    expect(container.innerHTML).toContain('ویترین فروشگاه سرنیتی');
    expect(container.innerHTML).toContain('/media/hero.jpg');
  });
});
