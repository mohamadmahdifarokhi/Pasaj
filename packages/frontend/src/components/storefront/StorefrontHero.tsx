'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import type { JSX } from 'react';
import { preload } from 'react-dom';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import { cn } from '../../lib/utils';
import { ArrowEnd } from '../ui/Icon';

/**
 * Intrinsic dimensions used for the hero media. These are deliberate
 * width/height attributes (not display sizes) whose only job is to give the
 * browser an aspect ratio so the hero reserves space and no cumulative layout
 * shift occurs while the poster/video/image loads (Requirement 11.7).
 */
const HERO_MEDIA_WIDTH = 1280;
const HERO_MEDIA_HEIGHT = 720;

export interface StorefrontHeroProps {
  shop: {
    username: string;
    nameFa: string;
    bioFa: string;
    heroMedia:
      | { kind: 'video'; src: string; posterSrc: string }
      | { kind: 'image'; src: string; alt: string };
  };
  primaryCtaHref: string;
}

/**
 * `StorefrontHero` — the Video-First Hero at the top of a public Storefront.
 *
 * Behavior:
 * - Video media: `<video autoPlay muted playsInline loop poster=…>` driven by an
 *   IntersectionObserver (threshold 0.5) that `pause()`s when the visible ratio
 *   drops below 0.5 and `play()`s when it rises to/above 0.5, so off-screen
 *   video does not burn cycles (Requirement 4.2). The poster is preloaded as the
 *   LCP candidate and the `<video>` carries explicit width/height to prevent CLS
 *   (Requirement 11.7).
 * - Image media: `next/image` with explicit width/height and `priority` so it is
 *   the preloaded LCP candidate.
 * - Honors `prefers-reduced-motion`: when reduced motion is requested the video
 *   does not autoplay and is left paused on its poster frame (Requirement 10.7).
 * - RTL-first: text uses `text-align: start` and all spacing uses logical
 *   inline properties (`ps-*`/`pe-*`) so nothing leaks LTR padding/alignment
 *   (Requirement 4.7, 9.1). Chrome is fully token-based — no literal colors
 *   (Requirement 4.6).
 *
 * Requirements: 4.1, 4.2, 7 (RTL), 9.3, 11.7
 */
export function StorefrontHero({
  shop,
  primaryCtaHref,
}: StorefrontHeroProps): JSX.Element {
  const { nameFa, bioFa, heroMedia } = shop;
  const prefersReducedMotion = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);

  // Preload the LCP candidate. For video heroes the poster is the largest
  // above-the-fold paint; for image heroes `next/image priority` handles the
  // preload itself, so we only preload the poster here.
  if (heroMedia.kind === 'video') {
    preload(heroMedia.posterSrc, { as: 'image' });
  }

  useEffect(() => {
    if (heroMedia.kind !== 'video') return;
    const video = videoRef.current;
    if (!video) return;

    // Respect reduced-motion: keep the video paused on its poster frame and do
    // not attach the autoplay/visibility observer.
    if (prefersReducedMotion) {
      video.pause();
      return;
    }

    if (typeof IntersectionObserver === 'undefined') {
      // Environments without IntersectionObserver fall back to the native
      // autoPlay attribute; nothing to wire up.
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.intersectionRatio >= 0.5) {
            // play() may reject (e.g. not yet interacted); swallow safely.
            void video.play().catch(() => {});
          } else {
            video.pause();
          }
        }
      },
      { threshold: 0.5 },
    );

    observer.observe(video);
    return () => observer.disconnect();
  }, [heroMedia.kind, prefersReducedMotion]);

  return (
    <section
      dir="rtl"
      className={cn(
        'relative isolate flex min-h-[60vh] flex-col justify-end overflow-hidden md:min-h-[50vh]',
        'rounded-b-lg bg-surface-1',
      )}
    >
      {/* Media layer */}
      <div className="absolute inset-0 -z-10">
        {heroMedia.kind === 'video' ? (
          <video
            ref={videoRef}
            className="h-full w-full object-cover"
            width={HERO_MEDIA_WIDTH}
            height={HERO_MEDIA_HEIGHT}
            poster={heroMedia.posterSrc}
            autoPlay={!prefersReducedMotion}
            muted
            playsInline
            loop
            // Content-bearing media: the shop name conveys the same context, so
            // the looping muted background video is decorative for AT.
            aria-hidden="true"
          />
        ) : (
          <Image
            className="h-full w-full object-cover"
            src={heroMedia.src}
            alt={heroMedia.alt}
            width={HERO_MEDIA_WIDTH}
            height={HERO_MEDIA_HEIGHT}
            priority
          />
        )}
        {/* Readability scrim — token-based, fades from the bottom edge up. */}
        <div className="absolute inset-0 bg-gradient-to-t from-surface-0 via-surface-0/50 to-transparent" />
      </div>

      {/* Content layer */}
      <div className="flex flex-col gap-md p-lg ps-lg pe-lg text-start md:p-2xl">
        <h1 className="text-h1 font-black text-text-dark">{nameFa}</h1>
        {bioFa && (
          <p className="max-w-2xl text-body leading-7 text-muted-dark">{bioFa}</p>
        )}
        <div>
          <Link
            href={primaryCtaHref}
            className={cn(
              'inline-flex cursor-pointer items-center gap-sm rounded-pill bg-brand-500 px-lg py-sm',
              'text-body font-bold text-text-dark shadow-md',
              'transition-colors duration-base ease-soft hover:bg-brand-600',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1',
            )}
          >
            <span>مشاهده محصولات</span>
            <ArrowEnd size="sm" />
          </Link>
        </div>
      </div>
    </section>
  );
}

export default StorefrontHero;
