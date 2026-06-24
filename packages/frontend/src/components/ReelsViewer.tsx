'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { trackEvent } from '../lib/analytics';
import { requireLogin, getDisplayName, getCsrfToken } from '../lib/auth';
import InstaVideoPlayer from './InstaVideoPlayer';
import type { ExploreItem } from './landing/ExploreSection';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface Props {
  items: ExploreItem[];
  /** Index of the item to open at. */
  startIndex: number;
  onClose: () => void;
  /** Called when the active reel changes (to sync the URL / explore state). */
  onActiveChange?: (item: ExploreItem, index: number) => void;
  /** Load more items when the user nears the end (infinite reels). */
  onLoadMore?: () => void;
}

/**
 * ReelsViewer — full-screen, vertically-snapping Instagram-Reels experience.
 *
 * Each item fills the viewport. Vertical scroll (wheel / touch / arrow keys)
 * snaps to the next reel. The reel in view autoplays; the rest pause. Side
 * actions (like / comment / save / share) gate behind login and persist to the
 * backend. Works for both video and image posts.
 */
export default function ReelsViewer({ items, startIndex, onClose, onActiveChange, onLoadMore }: Props) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [active, setActive] = useState(startIndex);
  // Global mute shared across all reels — default OFF (sound plays). Once the
  // user mutes/unmutes, it sticks for every subsequent reel.
  const [muted, setMuted] = useState(false);

  // Scroll to the starting reel on mount.
  useEffect(() => {
    const el = itemRefs.current[startIndex];
    if (el) el.scrollIntoView({ behavior: 'auto' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Body scroll lock while the viewer is open.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  // Track which reel is in view via IntersectionObserver and snap state.
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio > 0.6) {
            const idx = Number((entry.target as HTMLElement).dataset.index);
            if (!Number.isNaN(idx)) setActive(idx);
          }
        }
      },
      { root, threshold: [0.6] },
    );
    itemRefs.current.forEach((el) => el && obs.observe(el));
    return () => obs.disconnect();
  }, [items.length]);

  // Notify parent + track a view + prefetch more near the end.
  useEffect(() => {
    const item = items[active];
    if (!item) return;
    onActiveChange?.(item, active);
    if (item.ownerId) trackEvent('view', { userId: item.ownerId, contentId: item.id });
    if (onLoadMore && active >= items.length - 3) onLoadMore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  // Keyboard navigation.
  const scrollToIndex = useCallback((idx: number) => {
    const clamped = Math.max(0, Math.min(items.length - 1, idx));
    itemRefs.current[clamped]?.scrollIntoView({ behavior: 'smooth' });
  }, [items.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowDown') { e.preventDefault(); scrollToIndex(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); scrollToIndex(active - 1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, onClose, scrollToIndex]);

  return (
    <div className="fixed inset-0 z-[120] bg-black" dir="rtl">
      {/* Close */}
      <button
        onClick={onClose}
        aria-label="بستن"
        className="fixed top-4 start-4 z-[130] flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm font-vazir text-white backdrop-blur-md transition-colors hover:bg-white/20"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
        پاساژ
      </button>

      {/* Snap-scroll reels track */}
      <div
        ref={containerRef}
        className="h-full w-full overflow-y-auto snap-y snap-mandatory scroll-smooth scrollbar-hide"
        style={{ scrollbarWidth: 'none' }}
      >
        {items.map((item, i) => (
          <div
            key={item.id}
            data-index={i}
            ref={(el) => { itemRefs.current[i] = el; }}
            className="relative h-full w-full snap-start snap-always flex items-center justify-center"
          >
            <Reel item={item} active={i === active} router={router} muted={muted} onMuteChange={setMuted} />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── A single full-screen reel ──────────────────────────────────────────────── */
function Reel({ item, active, router, muted, onMuteChange }: { item: ExploreItem; active: boolean; router: ReturnType<typeof useRouter>; muted: boolean; onMuteChange: (m: boolean) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [likeCount, setLikeCount] = useState((item as any).instagramLikes || 0);
  const [shareCopied, setShareCopied] = useState(false);
  // Comments sheet
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [igComments, setIgComments] = useState<Array<{ username: string; text: string; likes: number; timestamp: string }>>(
    (item as any).instagramCommentsData || [],
  );
  const [siteComments, setSiteComments] = useState<Array<{ username: string; text: string; createdAt?: string }>>([]);
  const [commentText, setCommentText] = useState('');
  const igCount = Math.max((item as any).instagramComments || 0, igComments.length);
  const totalComments = igCount + siteComments.length;

  // Lazily load comments (IG + Pasaj) the first time the sheet opens.
  const loadComments = useCallback(() => {
    fetch(`${API_BASE}/content/${item.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (data.sourceMetadata?.instagramCommentsData?.length) setIgComments(data.sourceMetadata.instagramCommentsData);
        if (Array.isArray(data.siteComments)) setSiteComments(data.siteComments);
      })
      .catch(() => {});
  }, [item.id]);

  const openComments = () => {
    setCommentsOpen(true);
    loadComments();
  };

  const submitComment = () => {
    if (!requireLogin()) return;
    const t = commentText.trim();
    if (!t) return;
    setSiteComments((prev) => [...prev, { username: getDisplayName(), text: t, createdAt: new Date().toISOString() }]);
    setCommentText('');
    fetch(`${API_BASE}/content/${item.id}/comment`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': getCsrfToken() },
      body: JSON.stringify({ text: t }),
    }).catch(() => {});
  };

  const media = item.media && item.media.length > 0
    ? item.media[0]
    : { type: item.type, url: item.videoUrl || item.thumbnail, thumbnail: item.thumbnail };
  const isVideo = media.type === 'video' && !!media.url;

  // Play when active, pause otherwise. If the browser blocks sound autoplay,
  // fall back to muted playback so the video still plays.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (active) {
      v.muted = muted;
      v.play().catch(() => {
        // Autoplay-with-sound rejected → mute and retry, then flip global mute.
        v.muted = true;
        onMuteChange(true);
        void v.play().catch(() => {});
      });
    } else {
      v.pause();
      v.currentTime = 0;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const goShop = () => {
    if (!item.username) return;
    if (item.ownerId) trackEvent('product_click', { userId: item.ownerId, contentId: item.id });
    router.push(`/${item.username}`);
  };

  const toggleLike = () => {
    if (!requireLogin()) return;
    setLiked((prev) => {
      setLikeCount((c: number) => prev ? c - 1 : c + 1);
      if (!prev) fetch(`${API_BASE}/content/${item.id}/like`, { method: 'POST', credentials: 'include' }).catch(() => {});
      return !prev;
    });
  };

  const toggleSave = () => {
    if (!requireLogin()) return;
    setSaved((prev) => {
      if (!prev) fetch(`${API_BASE}/content/${item.id}/save`, { method: 'POST', credentials: 'include' }).catch(() => {});
      return !prev;
    });
  };

  const onShare = async () => {
    const url = `${window.location.origin}/?post=${item.id}`;
    try {
      if (navigator.share) await navigator.share({ title: item.title || 'پاساژ', url });
      else { await navigator.clipboard.writeText(url); setShareCopied(true); setTimeout(() => setShareCopied(false), 1800); }
      fetch(`${API_BASE}/content/${item.id}/share`, { method: 'POST', credentials: 'include' }).catch(() => {});
    } catch { /* cancelled */ }
  };

  const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n));

  return (
    <>
      {/* Media — portrait, centered, cover */}
      <div className="relative h-full w-full md:w-[min(56vh,480px)] md:mx-auto bg-black">
        {isVideo ? (
          <InstaVideoPlayer
            key={media.url}
            videoRef={videoRef}
            src={media.url}
            poster={media.thumbnail || item.thumbnail}
            autoPlay={active}
            muted={muted}
            onMuteChange={onMuteChange}
            className="h-full w-full"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={media.thumbnail || media.url || item.thumbnail} alt={item.title} className="h-full w-full object-contain" />
        )}

        {/* Bottom gradient + caption + shop */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-4 pb-8">
          <div className="pointer-events-auto flex items-center gap-2.5 mb-3">
            <button onClick={goShop} className="flex-none rounded-full ring-2 ring-white/30">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-sm font-bold text-white">
                {item.username?.[0]?.toUpperCase() || 'P'}
              </span>
            </button>
            <button onClick={goShop} className="text-sm font-bold font-iransans text-white hover:underline">{item.username}</button>
            <button onClick={goShop} className="ms-auto rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-bold font-vazir text-white backdrop-blur-md transition-colors">
              مشاهده فروشگاه
            </button>
          </div>
          {item.title && (
            <p className="pointer-events-auto text-sm font-vazir text-white/90 line-clamp-2">{item.title}</p>
          )}
          {item.products.length > 0 && (
            <button onClick={goShop} className="pointer-events-auto mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-vazir text-white backdrop-blur-md">
              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M19 6h-2c0-2.76-2.24-5-5-5S7 3.24 7 6H5c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2z" /></svg>
              {item.products.length} محصول
            </button>
          )}
        </div>
      </div>

      {/* Side action rail */}
      <div className="absolute bottom-28 end-2 z-20 flex flex-col items-center gap-5 md:end-[max(1rem,calc(50%-min(28vh,240px)-3.5rem))]">
        <ActionButton onClick={toggleLike} active={liked} label={fmt(likeCount)}>
          <svg className={`w-7 h-7 transition-all ${liked ? 'text-white scale-110' : 'text-white'}`} fill={liked ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={liked ? 0 : 2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
          </svg>
        </ActionButton>
        <ActionButton onClick={openComments} label={fmt(totalComments)}>
          <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        </ActionButton>
        <ActionButton onClick={toggleSave} active={saved} label="ذخیره">
          <svg className="w-7 h-7 text-white" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
          </svg>
        </ActionButton>
        <ActionButton onClick={onShare} label={shareCopied ? 'کپی شد' : 'اشتراک'}>
          <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
          </svg>
        </ActionButton>
      </div>

      {/* Scroll hint (first reel only) */}
      {active && (
        <div className="pointer-events-none absolute bottom-4 inset-x-0 z-20 flex justify-center md:hidden">
          <span className="animate-bounce text-white/50 text-[11px] font-vazir">↑ برای بعدی بکشید</span>
        </div>
      )}

      {/* Comments sheet */}
      {commentsOpen && (
        <div className="absolute inset-0 z-30" onClick={(e) => { if (e.currentTarget === e.target) setCommentsOpen(false); }}>
          {/* dim backdrop */}
          <div className="absolute inset-0 bg-black/40" />
          {/* sheet */}
          <div className="absolute inset-x-0 bottom-0 max-h-[68%] rounded-t-2xl bg-[#15151c] border-t border-white/10 flex flex-col animate-slide-up" dir="rtl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <span className="text-sm font-bold font-vazir text-white">{fmt(totalComments)} نظر</span>
              <button onClick={() => setCommentsOpen(false)} aria-label="بستن" className="text-gray-400 hover:text-white">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 scrollbar-hide">
              {totalComments === 0 && (
                <p className="text-center text-gray-500 text-xs font-vazir py-8">هنوز نظری ثبت نشده — اولین نفر باش</p>
              )}
              {/* Pasaj (site) comments first */}
              {siteComments.map((c, i) => (
                <div key={`s-${i}`} className="flex gap-2.5">
                  <span className="flex-none w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white text-xs font-bold">{c.username?.[0]?.toUpperCase() || '?'}</span>
                  <div className="min-w-0">
                    <p className="text-sm text-white font-vazir leading-relaxed"><span className="font-bold font-iransans ms-1.5">{c.username}</span>{c.text}</p>
                    <span className="text-gray-600 text-[10px] font-vazir">{c.createdAt ? new Date(c.createdAt).toLocaleDateString('fa-IR') : 'پاساژ'}</span>
                  </div>
                </div>
              ))}
              {/* Instagram comments */}
              {igComments.map((c, i) => (
                <div key={`ig-${i}`} className="flex gap-2.5">
                  <span className="flex-none w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white text-xs font-bold">{c.username?.[0]?.toUpperCase() || '?'}</span>
                  <div className="min-w-0">
                    <p className="text-sm text-white font-vazir leading-relaxed"><span className="font-bold font-iransans ms-1.5">{c.username}</span>{c.text}</p>
                    <div className="flex items-center gap-3">
                      <span className="text-gray-600 text-[10px] font-vazir">{c.timestamp ? new Date(c.timestamp).toLocaleDateString('fa-IR') : ''}</span>
                      {c.likes > 0 && <span className="text-gray-600 text-[10px] font-vazir">{c.likes} ❤️</span>}
                      <span className="text-gray-600 text-[9px] font-vazir">IG</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* input */}
            <div className="flex items-center gap-2 px-4 py-3 border-t border-white/10" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
              <input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') submitComment(); }}
                placeholder="نظر خود را بنویسید..."
                className="flex-1 bg-white/[0.06] rounded-full px-4 py-2.5 text-white text-sm font-vazir placeholder-gray-600 outline-none focus:bg-white/10 min-w-0"
                dir="rtl"
              />
              <button onClick={submitComment} disabled={!commentText.trim()} className="flex-none text-sm font-bold font-vazir text-white disabled:opacity-30 px-1">ارسال</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function ActionButton({ onClick, active, label, children }: { onClick: () => void; active?: boolean; label?: string; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1 transition-transform active:scale-90">
      <span className={`flex h-11 w-11 items-center justify-center rounded-full backdrop-blur-md transition-colors ${active ? 'bg-white/20' : 'bg-black/30 hover:bg-white/15'}`}>
        {children}
      </span>
      {label && <span className="text-[11px] font-vazir text-white drop-shadow">{label}</span>}
    </button>
  );
}
