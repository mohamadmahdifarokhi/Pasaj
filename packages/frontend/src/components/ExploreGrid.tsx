'use client';

import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

import { Icon } from './ui/Icon';

interface ExploreItem {
  id: string;
  type: 'video' | 'image';
  title: string;
  thumbnail: string;
  videoUrl?: string;
  views: number;
  username: string;
  userAvatar?: string;
  products: Array<{ name: string; price: number }>;
  span?: 'normal' | 'wide' | 'tall' | 'large';
}

interface ExploreGridProps {
  items?: ExploreItem[];
  loading?: boolean;
  onItemClick?: (item: ExploreItem) => void;
  onLoadMore?: () => void;
  hasMore?: boolean;
}

/**
 * Pinterest-style masonry grid.
 *
 * Cards keep varied aspect ratios and flow naturally into 2 columns on mobile,
 * 3 on tablet and 4 on desktop, with rounded edges and comfortable gaps.
 */
export default function ExploreGrid({
  items = [],
  loading = false,
  onItemClick,
  onLoadMore,
  hasMore = false,
}: ExploreGridProps) {
  const observerRef = useRef<HTMLDivElement>(null);

  // Pinterest-style varied aspect ratios for a natural masonry layout
  const RATIOS = ['1 / 1', '3 / 4', '4 / 5', '1 / 1', '3 / 4', '5 / 6', '4 / 5', '1 / 1'];
  const getRatio = (index: number) => RATIOS[index % RATIOS.length];

  // Infinite scroll
  useEffect(() => {
    if (!onLoadMore || !hasMore) return;
    const observer = new IntersectionObserver(
      entries => { if (entries[0].isIntersecting) onLoadMore(); },
      { rootMargin: '300px' },
    );
    if (observerRef.current) observer.observe(observerRef.current);
    return () => observer.disconnect();
  }, [onLoadMore, hasMore]);

  const formatViews = (n: number) => {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
    return n.toString();
  };

  if (items.length === 0 && !loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-gray-400">
        <div className="text-6xl mb-3"><Icon name="Palette" aria-hidden /></div>
        <p className="font-vazir text-sm">محتوایی برای نمایش وجود ندارد</p>
      </div>
    );
  }

  return (
    <div>
      {/* ── Masonry grid (Pinterest-style) ── */}
      <div className="columns-2 sm:columns-3 lg:columns-4 gap-2 sm:gap-3">
        {items.map((item, index) => (
          <GridCard
            key={item.id}
            item={item}
            index={index}
            ratio={getRatio(index)}
            formatViews={formatViews}
            onClick={() => onItemClick?.(item)}
          />
        ))}
      </div>

      {/* ── Loading skeleton ── */}
      {loading && (
        <div className="columns-2 sm:columns-3 lg:columns-4 gap-2 sm:gap-3 mt-2 sm:mt-3">
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="mb-2 sm:mb-3 break-inside-avoid rounded-2xl bg-white/[0.05] animate-pulse"
              style={{ aspectRatio: RATIOS[i % RATIOS.length] }}
            />
          ))}
        </div>
      )}

      {/* ── Infinite scroll trigger ── */}
      {hasMore && !loading && <div ref={observerRef} className="h-4" />}

      {/* ── End of feed ── */}
      {!hasMore && items.length > 0 && (
        <p className="text-center text-xs font-vazir py-8">
          <span className="text-gray-500 font-bold">— پایان محتوا —</span>
        </p>
      )}
    </div>
  );
}

interface GridCardProps {
  item: ExploreItem;
  index: number;
  ratio: string;
  formatViews: (n: number) => string;
  onClick: () => void;
}

/**
 * A single masonry card. Shows the thumbnail at rest and, for videos, plays a
 * muted preview inline when hovered (desktop) — without leaving the grid.
 */
function GridCard({ item, index, ratio, formatViews, onClick }: GridCardProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hovering, setHovering] = useState(false);
  const [muted, setMuted] = useState(true);
  const isVideo = item.type === 'video' && !!item.videoUrl;

  const onEnter = () => {
    setHovering(true);
    if (isVideo) {
      const v = videoRef.current;
      if (v) { v.currentTime = 0; void v.play().catch(() => {}); }
    }
  };
  const onLeave = () => {
    setHovering(false);
    const v = videoRef.current;
    if (v) { v.pause(); v.currentTime = 0; v.muted = true; }
    setMuted(true); // reset to muted when leaving
  };

  const toggleMuted = (e: React.MouseEvent) => {
    e.stopPropagation(); // don't open the reel
    const v = videoRef.current;
    if (!v) return;
    const next = !v.muted;
    v.muted = next;
    setMuted(next);
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.03, 0.4), ease: [0.16, 1, 0.3, 1] }}
      className="relative overflow-hidden cursor-pointer group bg-gray-900 rounded-2xl ring-1 ring-white/5 hover:ring-2 hover:ring-white/25 transition-all duration-300 mb-2 sm:mb-3 break-inside-avoid"
      style={{ aspectRatio: ratio }}
      onClick={onClick}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
    >
      {/* Photo / thumbnail */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={item.thumbnail}
        alt={item.title}
        className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        loading={index < 9 ? 'eager' : 'lazy'}
        decoding="async"
        onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
      />

      {/* Hover-to-play muted video preview */}
      {isVideo && (
        <video
          ref={videoRef}
          src={item.videoUrl}
          muted
          loop
          playsInline
          preload="none"
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${hovering ? 'opacity-100' : 'opacity-0'}`}
        />
      )}

      {/* Sound toggle — appears while hovering a video preview */}
      {isVideo && hovering && (
        <button
          onClick={toggleMuted}
          aria-label={muted ? 'صدا روشن' : 'بی‌صدا'}
          className="absolute bottom-1.5 end-1.5 z-30 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/75"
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

      {/* Neutral placeholder shown while image loads / on error */}
      <div className="absolute inset-0 bg-white/[0.04] -z-10" />

      {/* Hover overlay — neutral dark */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-all duration-300 flex items-center justify-center z-10">
        <div className="flex items-center gap-4 text-white text-sm font-bold drop-shadow-lg">
          <span className="flex items-center gap-1">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z" />
            </svg>
            {formatViews(item.views)}
          </span>
          {item.products.length > 0 && (
            <span className="flex items-center gap-1">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M19 6h-2c0-2.76-2.24-5-5-5S7 3.24 7 6H5c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-7-3c1.66 0 3 1.34 3 3H9c0-1.66 1.34-3 3-3zm0 10c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3z" />
              </svg>
              {item.products.length}
            </span>
          )}
        </div>
      </div>

      {/* Video glyph — top-end (neutral) */}
      {item.type === 'video' && (
        <div className="absolute top-1.5 end-1.5 z-20 pointer-events-none text-white drop-shadow-md">
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M8 5v14l11-7z" />
          </svg>
        </div>
      )}

      {/* Product tag — bottom-start (neutral glass) */}
      {item.products.length > 0 && (
        <div className="absolute bottom-1.5 start-1.5 z-20 bg-black/50 backdrop-blur-md rounded-full px-2 py-0.5 flex items-center gap-1 pointer-events-none">
          <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 24 24">
            <path d="M17.63 5.84C17.27 5.33 16.67 5 16 5L5 5.01C3.9 5.01 3 5.9 3 7v10c0 1.1.9 1.99 2 1.99L16 19c.67 0 1.27-.33 1.63-.84L22 12l-4.37-6.16z" />
          </svg>
          <span className="text-[10px] font-bold text-white leading-none">{item.products.length}</span>
        </div>
      )}

      {/* Product name tooltip on hover — bottom */}
      {item.products.length > 0 && (
        <div className="absolute bottom-0 inset-x-0 z-20 bg-gradient-to-t from-black/90 to-transparent px-2 pb-2 pt-6 translate-y-full group-hover:translate-y-0 transition-transform duration-300">
          <p className="text-white text-[11px] font-iransans truncate">{item.products[0].name}</p>
          <p className="text-white/70 text-[10px] font-vazir font-bold">{item.products[0].price.toLocaleString('fa-IR')} ریال</p>
        </div>
      )}
    </motion.div>
  );
}
