'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import type { JSX, KeyboardEvent, ReactNode } from 'react';

import { cn } from '../../lib/utils';
import { Icon } from '../ui/Icon';

/**
 * A single shoppable tile in the Storefront grid.
 *
 * This is the redesigned, presentation-level shape consumed by `StorefrontGrid`.
 * It deliberately mirrors the existing storefront data semantics (media + a
 * navigable target + a product-tag flag) so the redesign stays purely
 * visual/interaction-level (Requirement 4.9) and the richer `StorefrontExplore`
 * data model can be adapted onto it without changing routing or fetching.
 */
export interface StorefrontGridItem {
  id: string;
  /** Media thumbnail URL. */
  mediaSrc: string;
  /** Content-bearing alt text describing the media (Requirement 4 / a11y). */
  mediaAlt: string;
  /** Whether the item has associated product tags (drives the tag overlay). */
  hasProductTags: boolean;
  /** Product detail route or modal-trigger href. */
  href: string;
  /** Whether this item is a video (shows a reels glyph + enables hover-play). */
  isVideo?: boolean;
  /** Playable video URL — used for hover-to-play preview. */
  videoSrc?: string;
  /** View count shown on hover. */
  views?: number;
  /** Like count shown on hover. */
  likes?: number;
}

export interface StorefrontGridProps {
  /** Items to render once loaded. */
  items: StorefrontGridItem[];
  /** While true, aspect-ratio-preserving skeleton tiles render in place. */
  isLoading: boolean;
  /** Optional override for the empty state node. */
  emptyState?: ReactNode;
  /**
   * When set, the grid renders its error state (centered AlertCircle card with
   * a retry button) instead of items. Accepts a boolean flag or an error value.
   */
  error?: boolean | Error | string | null;
  /** Retry handler wired to the error-state button. */
  onRetry?: () => void;
  /**
   * Optional activation callback for client-side navigation / modal opening.
   * Invoked in addition to the native link navigation so callers can preserve
   * existing SPA routing semantics (e.g. opening a post modal). It receives the
   * activated item. When omitted, the native `<Link>` navigation is used.
   */
  onActivate?: (item: StorefrontGridItem) => void;
  /** Number of skeleton tiles to show while loading. Defaults to 8. */
  skeletonCount?: number;
}

/** Shared grid container classes: 2/3/4 responsive columns with token gaps. */
const GRID_CLASS = 'grid grid-cols-2 gap-sm sm:grid-cols-3 sm:gap-md lg:grid-cols-4';

/**
 * `StorefrontGrid` — the shoppable Instagram-style grid for a public Storefront.
 *
 * Behavior:
 * - Responsive columns: 2 below 640px, 3 at 640–1023px, 4 at 1024px+
 *   (`grid-cols-2 sm:grid-cols-3 lg:grid-cols-4`) per Requirement 4.3.
 * - Each tile is an `aspect-square` media cell that is keyboard-activatable:
 *   it is a real `<a>` (via `next/link`) so Enter navigates natively, and a
 *   Space handler is added so Space activates identically to a click
 *   (Requirement 4.5).
 * - When `hasProductTags` is true, an inline-end-aligned tag badge (Lucide
 *   `Tag`) overlays the media (Requirement 4.4).
 * - While `isLoading`, skeleton tiles render with the *same* `aspect-square`
 *   bounding box as loaded tiles, so the load transition produces zero
 *   cumulative layout shift (Requirement 4.8 — and supports Property 3).
 * - Empty state: Lucide `Inbox` + Persian copy "هنوز پستی منتشر نشده".
 * - Error state: a centered card with Lucide `AlertCircle`, a Persian message,
 *   and a retry button.
 * - RTL-first: `dir="rtl"`, logical inset/padding utilities, and `text-align:
 *   start`. Chrome is fully token-based — no literal colors (Requirement 4.6).
 *
 * Requirements: 4.3, 4.4, 4.5, 4.6, 4.8, 4.9, 7 (RTL logical props)
 */
export function StorefrontGrid({
  items,
  isLoading,
  emptyState,
  error,
  onRetry,
  onActivate,
  skeletonCount = 8,
}: StorefrontGridProps): JSX.Element {
  // Loading takes precedence so skeletons reserve layout before data/errors.
  if (isLoading) {
    return (
      <div dir="rtl" className={GRID_CLASS} aria-busy="true" aria-hidden="true">
        {Array.from({ length: skeletonCount }).map((_, i) => (
          <div
            key={i}
            className="aspect-square animate-pulse rounded-lg bg-surface-2"
          />
        ))}
      </div>
    );
  }

  if (error) {
    return <StorefrontGridError onRetry={onRetry} />;
  }

  if (items.length === 0) {
    return <>{emptyState ?? <StorefrontGridEmpty />}</>;
  }

  return (
    <div dir="rtl" className={GRID_CLASS}>
      {items.map((item) => (
        <StorefrontGridTile key={item.id} item={item} onActivate={onActivate} />
      ))}
    </div>
  );
}

interface StorefrontGridTileProps {
  item: StorefrontGridItem;
  onActivate?: (item: StorefrontGridItem) => void;
}

/**
 * A single keyboard-activatable media tile. Rendered as a `next/link` anchor so
 * Enter and click navigate natively; a Space handler is added so Space
 * activation matches click activation (Requirement 4.5).
 */
function StorefrontGridTile({
  item,
  onActivate,
}: StorefrontGridTileProps): JSX.Element {
  const [mediaFailed, setMediaFailed] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [muted, setMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);

  const handleActivate = () => {
    onActivate?.(item);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLAnchorElement>) => {
    // Anchors activate on Enter natively; mirror that for Space so keyboard
    // activation matches click activation exactly.
    if (event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      event.currentTarget.click();
    }
  };

  // Hover-to-play: start the preview when the pointer enters, reset on leave.
  const onEnter = () => {
    setHovering(true);
    const v = videoRef.current;
    if (v) { v.currentTime = 0; void v.play().catch(() => {}); }
  };
  const onLeave = () => {
    setHovering(false);
    const v = videoRef.current;
    if (v) { v.pause(); v.currentTime = 0; v.muted = true; }
    setMuted(true);
  };

  const toggleMuted = (e: React.MouseEvent) => {
    e.preventDefault();   // don't navigate the <Link>
    e.stopPropagation();
    const v = videoRef.current;
    if (!v) return;
    const next = !v.muted;
    v.muted = next;
    setMuted(next);
  };

  const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n));
  const hasStats = (item.views ?? 0) > 0 || (item.likes ?? 0) > 0;

  return (
    <Link
      href={item.href}
      onClick={handleActivate}
      onKeyDown={handleKeyDown}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      className={cn(
        'group relative block aspect-square overflow-hidden rounded-lg bg-surface-2',
        'cursor-pointer ring-1 ring-surface-2 transition-shadow duration-base ease-soft',
        'hover:shadow-md',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-0',
      )}
    >
      {mediaFailed ? (
        // Per the error policy, a failed media load is replaced with a broken-
        // media placeholder while the grid keeps rendering its siblings.
        <span className="flex h-full w-full items-center justify-center bg-surface-2 text-muted-dark">
          <Icon name="ImageOff" size="md" aria-label={item.mediaAlt} />
        </span>
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.mediaSrc}
            alt={item.mediaAlt}
            loading="lazy"
            decoding="async"
            onError={() => setMediaFailed(true)}
            className="h-full w-full object-cover transition-opacity duration-base ease-soft"
          />
          {/* Hover-to-play muted video preview (videos only) */}
          {item.isVideo && item.videoSrc && (
            <video
              ref={videoRef}
              src={item.videoSrc}
              muted
              loop
              playsInline
              preload="none"
              className={cn(
                'absolute inset-0 h-full w-full object-cover transition-opacity duration-base ease-soft',
                hovering ? 'opacity-100' : 'opacity-0',
              )}
            />
          )}
        </>
      )}

      {/* Video glyph (top-start) so videos are identifiable at rest */}
      {item.isVideo && (
        <span className="pointer-events-none absolute start-sm top-sm text-white drop-shadow-md">
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
        </span>
      )}

      {/* Sound toggle — appears while hovering a video preview */}
      {item.isVideo && item.videoSrc && hovering && (
        <button
          onClick={toggleMuted}
          aria-label={muted ? 'صدا روشن' : 'بی‌صدا'}
          className="absolute bottom-sm end-sm z-30 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/75"
        >
          {muted ? (
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
            </svg>
          ) : (
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
            </svg>
          )}
        </button>
      )}

      {item.hasProductTags && (
        <span
          className={cn(
            'pointer-events-none absolute end-sm top-sm inline-flex items-center justify-center',
            'rounded-pill bg-surface-0/70 p-xs text-text-dark shadow-sm backdrop-blur',
          )}
        >
          <Icon name="Tag" size="xs" aria-label="دارای محصول" />
        </span>
      )}

      {/* Stats overlay — visible on hover (and always on touch where hover n/a) */}
      {hasStats && (
        <span className="pointer-events-none absolute inset-0 flex items-end justify-center gap-4 bg-gradient-to-t from-black/70 via-black/10 to-transparent pb-2 text-white opacity-0 transition-opacity duration-base ease-soft group-hover:opacity-100">
          {(item.views ?? 0) > 0 && (
            <span className="flex items-center gap-1 text-xs font-bold drop-shadow">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5C21.27 7.61 17 4.5 12 4.5zm0 12a4.5 4.5 0 110-9 4.5 4.5 0 010 9zm0-7a2.5 2.5 0 100 5 2.5 2.5 0 000-5z" /></svg>
              {fmt(item.views ?? 0)}
            </span>
          )}
          {(item.likes ?? 0) > 0 && (
            <span className="flex items-center gap-1 text-xs font-bold drop-shadow">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" /></svg>
              {fmt(item.likes ?? 0)}
            </span>
          )}
        </span>
      )}
    </Link>
  );
}

/** Default empty state: Inbox icon + Persian copy. */
function StorefrontGridEmpty(): JSX.Element {
  return (
    <div
      dir="rtl"
      className="flex flex-col items-center justify-center gap-sm py-3xl text-center text-muted-dark"
    >
      <Icon name="Inbox" size="lg" aria-label="خالی" />
      <p className="text-body">هنوز پستی منتشر نشده</p>
    </div>
  );
}

interface StorefrontGridErrorProps {
  onRetry?: () => void;
}

/** Error state: centered card with AlertCircle, Persian message, retry button. */
function StorefrontGridError({ onRetry }: StorefrontGridErrorProps): JSX.Element {
  return (
    <div
      dir="rtl"
      role="alert"
      className={cn(
        'mx-auto flex max-w-md flex-col items-center justify-center gap-md',
        'rounded-lg border border-danger bg-surface-1 p-xl text-center',
      )}
    >
      <Icon name="AlertCircle" size="lg" aria-label="خطا" className="text-danger" />
      <p className="text-body text-text-dark">خطا در بارگذاری محتوا</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className={cn(
            'inline-flex cursor-pointer items-center gap-xs rounded-md bg-brand-500 px-lg py-sm',
            'text-body font-bold text-text-dark shadow-sm',
            'transition-colors duration-base ease-soft hover:bg-brand-600',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-0',
          )}
        >
          <Icon name="RotateCw" size="sm" />
          <span>تلاش مجدد</span>
        </button>
      )}
    </div>
  );
}

export default StorefrontGrid;
