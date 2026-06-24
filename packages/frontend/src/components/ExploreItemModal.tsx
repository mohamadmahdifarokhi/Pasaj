'use client';
// ExploreItemModal — Instagram-style post popup
// Fixes: like +2 bug, real video player, carousel, back-to-explore button, dark mode

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useCallback, useState } from 'react';


import { trackEvent } from '../lib/analytics';
import { isLoggedIn, requireLogin, getDisplayName, getCsrfToken } from '../lib/auth';

import InstaVideoPlayer from './InstaVideoPlayer';
import type { ExploreItem } from './landing/ExploreSection';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface Comment {
  id: string; username: string; text: string; time: string; liked: boolean; likes: number;
}
interface Props {
  item: ExploreItem | null;
  items: ExploreItem[];
  onClose: () => void;
  onNavigate: (item: ExploreItem) => void;
}

function ls_get(id: string) {
  if (typeof window === 'undefined') return null;
  try { return JSON.parse(localStorage.getItem(`post_${id}`) || 'null'); } catch { return null; }
}
function ls_set(id: string, d: object) {
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(`post_${id}`, JSON.stringify(d)); } catch {}
}

export default function ExploreItemModal({ item, items, onClose, onNavigate }: Props) {
  const router = useRouter();
  const bodyRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const touchX = useRef(0);
  const lastTap = useRef(0);
  const videoRef = useRef<HTMLVideoElement>(null);

  // ── per-post state ──────────────────────────────────────────────────────────
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [saved, setSaved] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [text, setText] = useState('');
  const [heart, setHeart] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  // carousel
  const [mediaIdx, setMediaIdx] = useState(0);
  // Instagram comments from API
  const [igComments, setIgComments] = useState<Array<{username:string;text:string;likes:number;timestamp:string}>>([]);
  // On mobile the comments are collapsed by default so they don't eat the
  // screen; the user expands them on demand. Desktop always shows them.
  // We auto-open them once we know there are comments to read.
  const [commentsOpen, setCommentsOpen] = useState(true);

  const idx = item ? items.findIndex(i => i.id === item.id) : -1;
  const hasPrev = idx > 0;
  const hasNext = idx < items.length - 1;

  // media list for current item
  const mediaList = item?.media && item.media.length > 0
    ? item.media
    : item
      ? [{ type: item.type, url: item.videoUrl || item.thumbnail, thumbnail: item.thumbnail }]
      : [];
  const currentMedia = mediaList[mediaIdx];

  // ── Merged engagement (Pasaj site + Instagram integration) ──────────────────
  // A post on Pasaj shows the TOTAL across both sources; the per-source
  // breakdown is shown underneath as detail.
  const igLikes = (item as any)?.instagramLikes || 0;
  const igCommentCount = Math.max(
    (item as any)?.instagramComments || 0,
    igComments.length,
  );
  const siteLikes = likeCount;             // likes made on Pasaj (localStorage)
  const siteComments = comments.length;    // comments made on Pasaj
  const totalLikes = igLikes + siteLikes;
  const totalCommentCount = igCommentCount + siteComments;

  // Post publish date (from Instagram import or platform publish time).
  const postDate = (item as any)?.instagramDate || (item as any)?.publishedAt || null;

  // ── load / save state ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!item) return;
    setMediaIdx(0);
    setCommentsOpen(true);
    const s = ls_get(item.id);
    if (s) {
      setLiked(s.liked ?? false);
      setLikeCount(s.likeCount ?? 0);
      setSaved(s.saved ?? false);
      setComments(s.comments ?? []);
    } else {
      setLiked(false); setLikeCount(0); setSaved(false); setComments([]);
    }
    setText('');
    // Load Instagram comments + existing Pasaj comments from the API.
    const igData = (item as any).instagramCommentsData;
    if (igData && igData.length > 0) {
      setIgComments(igData);
    } else {
      setIgComments([]);
    }
    fetch(`${API_BASE}/content/${item.id}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data) return;
        if (data.sourceMetadata?.instagramCommentsData?.length) {
          setIgComments(data.sourceMetadata.instagramCommentsData);
        }
        if (Array.isArray(data.siteComments) && data.siteComments.length > 0) {
          // Merge server-side Pasaj comments with any local optimistic ones.
          setComments(data.siteComments.map((c: any, i: number) => ({
            id: `s-${i}-${c.createdAt || ''}`,
            username: c.username || 'کاربر',
            text: c.text || '',
            time: c.createdAt ? new Date(c.createdAt).toLocaleDateString('fa-IR') : '',
            liked: false,
            likes: 0,
          })));
        }
      })
      .catch(() => {});
  }, [item?.id]);

  // persist whenever state changes (but NOT on first mount before item loads)
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (!item) return;
    if (isFirstRender.current) { isFirstRender.current = false; return; }
    ls_set(item.id, { liked, likeCount, saved, comments });
  }, [liked, likeCount, saved, comments]);
  useEffect(() => { isFirstRender.current = true; }, [item?.id]);

  // ── navigation ──────────────────────────────────────────────────────────────
  const goPrev = useCallback(() => { if (hasPrev) onNavigate(items[idx - 1]); }, [hasPrev, idx, items, onNavigate]);
  const goNext = useCallback(() => { if (hasNext) onNavigate(items[idx + 1]); }, [hasNext, idx, items, onNavigate]);

  useEffect(() => {
    if (!item) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') goNext();
      if (e.key === 'ArrowRight') goPrev();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [item, onClose, goPrev, goNext]);

  // scroll lock
  useEffect(() => {
    if (!item) { document.body.style.overflow = ''; document.body.style.paddingRight = ''; return; }
    const w = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    document.body.style.paddingRight = `${w}px`;
    return () => { document.body.style.overflow = ''; document.body.style.paddingRight = ''; };
  }, [item]);

  // swipe
  const onTS = (e: React.TouchEvent) => { touchX.current = e.touches[0].clientX; };
  const onTE = (e: React.TouchEvent) => {
    const d = touchX.current - e.changedTouches[0].clientX;
    if (Math.abs(d) > 60) { if (d > 0) goNext(); else goPrev(); }
  };

  // double-tap like — requires login, persists to backend
  const onImgTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      if (!requireLogin()) return;
      setLiked(prev => {
        if (!prev) {
          setLikeCount(c => c + 1); // only +1 if not already liked
          if (item) {
            fetch(`${API_BASE}/content/${item.id}/like`, { method: 'POST', credentials: 'include' }).catch(() => {});
          }
        }
        return true;
      });
      setHeart(true);
      setTimeout(() => setHeart(false), 800);
    }
    lastTap.current = now;
  };

  // like toggle — requires login; persists to backend on like
  const toggleLike = () => {
    if (!requireLogin()) return;
    setLiked(prev => {
      const next = !prev;
      setLikeCount(c => prev ? c - 1 : c + 1);
      if (next && item) {
        fetch(`${API_BASE}/content/${item.id}/like`, { method: 'POST', credentials: 'include' }).catch(() => {});
      }
      return next;
    });
  };

  // save/bookmark — requires login; persists to backend
  const toggleSave = () => {
    if (!requireLogin()) return;
    setSaved(prev => {
      const next = !prev;
      if (next && item) {
        fetch(`${API_BASE}/content/${item.id}/save`, { method: 'POST', credentials: 'include' }).catch(() => {});
      }
      return next;
    });
  };

  // share — copies link / uses native share; records a share on the backend
  const onShare = async () => {
    if (!item) return;
    const shareUrl = `${window.location.origin}/?post=${item.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: item.title || 'پاساژ', url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 1800);
      }
      fetch(`${API_BASE}/content/${item.id}/share`, { method: 'POST', credentials: 'include' }).catch(() => {});
    } catch { /* user cancelled share — ignore */ }
  };

  const toggleCLike = (id: string) => {
    if (!requireLogin()) return;
    setComments(prev => prev.map(c =>
      c.id === id ? { ...c, liked: !c.liked, likes: c.liked ? c.likes - 1 : c.likes + 1 } : c
    ));
  };

  const submit = () => {
    if (!requireLogin()) return;
    const t = text.trim(); if (!t) return;
    setCommentsOpen(true);
    setComments(prev => [...prev, { id:`u-${Date.now()}`, username: getDisplayName(), text:t, time:'همین الان', liked:false, likes:0 }]);
    setText('');
    if (item) {
      fetch(`${API_BASE}/content/${item.id}/comment`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': getCsrfToken() },
        body: JSON.stringify({ text: t }),
      }).catch(() => {});
    }
    requestAnimationFrame(() => { if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight; });
  };

  const goShop = () => {
    if (item?.username) {
      // Attribute a product click to the store owner before navigating.
      if ((item as any).ownerId) {
        trackEvent('product_click', { userId: (item as any).ownerId, contentId: item.id });
      }
      router.push(`/${item.username}`);
    }
  };
  const fmt = (n: number) => n >= 1000 ? `${(n/1000).toFixed(1)}K` : String(n);

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center"
      onClick={e => { if (e.currentTarget === e.target) onClose(); }}
      onTouchStart={onTS} onTouchEnd={onTE}
      role="dialog" aria-modal="true"
    >
      {/* ── fixed controls outside modal (desktop only) ── */}
      {/* Back to explore */}
      <button onClick={onClose}
        className="hidden md:flex fixed top-4 end-4 z-[60] items-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-vazir transition-colors shadow-xl">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
        </svg>
        <div className="w-5 h-5 rounded-md bg-insta-gradient-tr flex items-center justify-center">
          <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 24 24">
            <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 3c1.93 0 3.5 1.57 3.5 3.5S13.93 13 12 13s-3.5-1.57-3.5-3.5S10.07 6 12 6zm7 13H5v-.23c0-.62.28-1.2.76-1.58C7.47 15.82 9.64 15 12 15s4.53.82 6.24 2.19c.48.38.76.97.76 1.58V19z" />
          </svg>
        </div>
        پاساژ
      </button>

      {hasPrev && (
        <button onClick={e => { e.stopPropagation(); goPrev(); }}
          className="hidden md:flex fixed end-4 top-1/2 -translate-y-1/2 z-[60] w-11 h-11 items-center justify-center rounded-full bg-white/15 hover:bg-white/30 text-white shadow-xl transition-colors">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      )}
      {hasNext && (
        <button onClick={e => { e.stopPropagation(); goNext(); }}
          className="hidden md:flex fixed start-4 top-1/2 -translate-y-1/2 z-[60] w-11 h-11 items-center justify-center rounded-full bg-white/15 hover:bg-white/30 text-white shadow-xl transition-colors">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
      )}

      {/* ── modal shell ── */}
      <div
        className="flex flex-col md:flex-row w-full h-full md:w-[92vw] md:max-w-[1140px] md:h-[88vh] md:rounded-2xl overflow-hidden bg-[#0a0a0a] shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        {/* ══ MOBILE TOP BAR — fixed, consistent position ══ */}
        <div className="md:hidden flex-none flex items-center justify-between gap-2 px-3 h-12 bg-[#0a0a0a] border-b border-white/[0.07]"
          style={{ paddingTop: 'env(safe-area-inset-top)' }} dir="rtl">
          <button onClick={onClose}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 active:bg-white/20 text-white text-sm font-vazir transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
            </svg>
            پاساژ
          </button>

          <div className="flex items-center gap-2">
            <button onClick={e => { e.stopPropagation(); goPrev(); }} disabled={!hasPrev}
              aria-label="پست قبلی"
              className="w-9 h-9 flex items-center justify-center rounded-full bg-white/10 active:bg-white/25 text-white transition-colors disabled:opacity-30 disabled:pointer-events-none">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            <button onClick={e => { e.stopPropagation(); goNext(); }} disabled={!hasNext}
              aria-label="پست بعدی"
              className="w-9 h-9 flex items-center justify-center rounded-full bg-white/10 active:bg-white/25 text-white transition-colors disabled:opacity-30 disabled:pointer-events-none">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          </div>
        </div>

        {/* ══ MEDIA SIDE ══ */}
        <div className="relative flex-none w-full h-[42vh] md:h-auto md:w-[58%] bg-black flex items-center justify-center select-none overflow-hidden"
          onClick={onImgTap}>

          {currentMedia?.type === 'video' && currentMedia?.url ? (
            /* ── Instagram-style video player ── */
            <InstaVideoPlayer
              key={currentMedia.url}
              videoRef={videoRef}
              src={currentMedia.url}
              poster={currentMedia.thumbnail || item.thumbnail}
              className="w-full h-full"
            />
          ) : (
            /* ── Image (or a video with no playable source yet) ── */
            <div className="relative w-full h-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={currentMedia?.url || item.thumbnail}
                src={currentMedia?.thumbnail || currentMedia?.url || item.thumbnail}
                alt={item.title}
                className="w-full h-full object-contain md:object-cover"
                style={{ maxHeight: '88vh' }}
                draggable={false}
              />
              {/* Play button overlay for video posts without a resolved source */}
              {item.type === 'video' && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-20 h-20 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center">
                    <svg className="w-9 h-9 text-white ms-1 opacity-70" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* double-tap heart */}
          {heart && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <svg className="w-32 h-32 text-white drop-shadow-2xl animate-bounce" fill="currentColor" viewBox="0 0 24 24"
                style={{ animationDuration:'0.4s', animationIterationCount:2 }}>
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
            </div>
          )}

          {/* carousel dots */}
          {mediaList.length > 1 && (
            <div className="absolute bottom-3 inset-x-0 flex justify-center gap-1.5 pointer-events-none">
              {mediaList.map((_, i) => (
                <div key={i} className={`rounded-full transition-all ${i === mediaIdx ? 'w-4 h-1.5 bg-white' : 'w-1.5 h-1.5 bg-white/40'}`} />
              ))}
            </div>
          )}

          {/* carousel prev/next inside image */}
          {mediaList.length > 1 && (
            <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-between px-2 pointer-events-none">
              {mediaIdx > 0 && (
                <button onClick={e => { e.stopPropagation(); setMediaIdx(i => i - 1); }}
                  className="pointer-events-auto w-8 h-8 flex items-center justify-center rounded-full bg-black/50 text-white">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              )}
              {mediaIdx < mediaList.length - 1 && (
                <button onClick={e => { e.stopPropagation(); setMediaIdx(i => i + 1); }}
                  className="pointer-events-auto w-8 h-8 flex items-center justify-center rounded-full bg-black/50 text-white me-auto">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
              )}
            </div>
          )}
        </div>

        {/* ══ SIDEBAR ══ */}
        <div className="flex flex-col flex-1 w-full md:w-[42%] md:flex-none bg-[#111] border-e border-white/[0.07] min-h-0" dir="rtl">

          {/* user header */}
          <div className="flex-none flex items-center gap-2.5 md:gap-3 px-3 md:px-4 py-2 md:py-3 border-b border-white/[0.07]">
            <button onClick={goShop} className="flex-none p-0.5 rounded-full bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600">
              <div className="w-8 h-8 md:w-9 md:h-9 rounded-full bg-[#222] flex items-center justify-center text-white font-bold text-sm">
                {item.username[0].toUpperCase()}
              </div>
            </button>
            <div className="flex-1 min-w-0">
              <button onClick={goShop} className="text-white text-sm font-bold font-iransans hover:underline block text-right truncate">{item.username}</button>
              <p className="text-gray-500 text-[11px] font-vazir truncate">{item.category || 'فروشگاه پاساژ'}</p>
            </div>
            <button onClick={goShop} className="flex-none text-xs font-vazir font-bold text-white btn-insta px-3 md:px-4 py-1.5 rounded-lg transition-colors shadow-md">
              مشاهده فروشگاه
            </button>
          </div>

          {/* scrollable body */}
          <div ref={bodyRef} className="flex-1 overflow-y-auto overscroll-contain min-h-0">

            {/* caption */}
            <div className="px-3 md:px-4 pt-2 md:pt-3 pb-1.5 md:pb-2 flex gap-2.5">
              <button onClick={goShop} className="hidden md:flex flex-none p-0.5 rounded-full bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 mt-0.5">
                <div className="w-7 h-7 rounded-full bg-[#222] flex items-center justify-center text-white text-xs font-bold">{item.username[0].toUpperCase()}</div>
              </button>
              <div className="min-w-0">
                <p className="text-sm text-white font-vazir leading-relaxed line-clamp-2 md:line-clamp-none">
                  <button onClick={goShop} className="font-bold font-iransans hover:underline ms-1">{item.username}</button>
                  {item.title}
                </p>
                <p className="text-gray-500 text-[11px] font-vazir mt-1">{fmt(item.views)} بازدید · {item.type === 'video' ? 'ویدیو' : 'تصویر'}{mediaList.length > 1 ? ` · ${mediaList.length} رسانه` : ''}</p>
              </div>
            </div>

            {/* products */}
            {item.products.length > 0 && (
              <div className="px-3 md:px-4 pb-2 md:pb-3">
                <p className="text-gray-500 text-[11px] font-vazir mb-1.5 md:mb-2">محصولات این پست</p>
                {item.products.map((p, i) => (
                  <button key={i} onClick={goShop}
                    className="w-full flex items-center gap-2.5 md:gap-3 p-2 md:p-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] transition-colors text-right mb-1.5 group/p">
                    {p.image
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={p.image} alt={p.name} className="w-9 h-9 md:w-11 md:h-11 rounded-xl object-cover flex-none" />
                      : <div className="w-9 h-9 md:w-11 md:h-11 rounded-xl bg-gradient-to-br from-pink-500/20 to-purple-600/20 flex-none flex items-center justify-center border border-white/[0.06]">
                          <svg className="w-5 h-5 text-pink-400" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M19 6h-2c0-2.76-2.24-5-5-5S7 3.24 7 6H5c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-7-3c1.66 0 3 1.34 3 3H9c0-1.66 1.34-3 3-3zm0 10c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3z" />
                          </svg>
                        </div>
                    }
                    <div className="flex-1 min-w-0 text-right">
                      <p className="text-white text-xs font-iransans truncate group-hover/p:text-pink-300 transition-colors">{p.name}</p>
                      <p className="text-amber-400 text-xs font-bold font-iransans mt-0.5">{p.price.toLocaleString('fa-IR')} <span className="text-gray-500 font-normal text-[10px]">ریال</span></p>
                    </div>
                    <svg className="w-4 h-4 text-gray-600 group-hover/p:text-gray-300 flex-none rotate-180 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                ))}
              </div>
            )}

            <div className="border-t border-white/[0.06] mx-4" />

            {/* comments toggle — mobile only (keeps the sheet compact) */}
            {(() => {
              const totalComments = totalCommentCount;
              return (
                <button
                  onClick={() => setCommentsOpen(v => !v)}
                  className="md:hidden w-full flex items-center justify-between px-4 py-3 text-right active:bg-white/[0.03] transition-colors"
                  aria-expanded={commentsOpen}
                >
                  <span className="flex items-center gap-2 text-sm font-vazir text-gray-300">
                    <svg className="w-4 h-4 text-pink-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                    {totalComments > 0
                      ? `مشاهده ${totalComments.toLocaleString('fa-IR')} نظر`
                      : 'نظرات'}
                  </span>
                  <svg className={`w-4 h-4 text-gray-500 transition-transform ${commentsOpen ? 'rotate-180' : ''}`}
                    fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              );
            })()}

            {/* comments — collapsed on mobile (toggle), always open on desktop */}
            <div className={`${commentsOpen ? 'block' : 'hidden'} md:block px-4 py-3 space-y-4`}>
              {/* Instagram comments (from integration) — read from item directly */}
              {igComments.length > 0 && (
                <div className="mb-3">
                  <div className="flex items-center gap-1.5 mb-3">
                    <svg className="w-3 h-3 text-pink-400" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069z" />
                    </svg>
                    <span className="text-[10px] text-pink-300 font-vazir">کامنت‌های اینستاگرام</span>
                  </div>
                  {igComments.map((c: any, i: number) => (
                    <div key={`ig-${i}`} className="flex gap-2.5 mb-3">
                      <div className="flex-none w-7 h-7 rounded-full bg-gradient-to-br from-pink-500/30 to-purple-500/30 flex items-center justify-center text-pink-300 text-xs font-bold mt-0.5">
                        {c.username?.[0]?.toUpperCase() || '?'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-white font-vazir leading-relaxed">
                          <span className="font-bold font-iransans ms-1.5 text-pink-200">{c.username}</span>{c.text}
                        </p>
                        <div className="flex items-center gap-3 mt-1">
                          <span className="text-gray-600 text-[10px] font-vazir">
                            {c.timestamp ? new Date(c.timestamp).toLocaleDateString('fa-IR') : ''}
                          </span>
                          {c.likes > 0 && <span className="text-gray-600 text-[10px] font-vazir">{c.likes} ❤️</span>}
                          <span className="text-pink-500/50 text-[9px] font-vazir">IG</span>
                        </div>
                      </div>
                    </div>
                  ))}
                  {comments.length > 0 && (
                    <div className="border-t border-white/[0.06] mt-2 pt-2">
                      <span className="text-[10px] text-gray-600 font-vazir">کامنت‌های سایت (پاساژ):</span>
                    </div>
                  )}
                </div>
              )}
              {/* Site comments (Pasaj) */}
              {comments.length === 0 && igComments.length === 0 && (
                <div className="text-center py-6 text-gray-600">
                  {igCommentCount > 0 ? (
                    <p className="font-vazir text-xs">
                      {igCommentCount.toLocaleString('fa-IR')} نظر در اینستاگرام · متن نظرها در دسترس نیست
                    </p>
                  ) : (
                    <p className="font-vazir text-xs">هنوز نظری ثبت نشده</p>
                  )}
                </div>
              )}
              {comments.map(c => (
                <div key={c.id} className="flex gap-2.5 group/c">
                  <div className="flex-none w-7 h-7 rounded-full bg-gradient-to-br from-gray-600 to-gray-800 flex items-center justify-center text-white text-xs font-bold mt-0.5">
                    {c.username[0].toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white font-vazir leading-relaxed">
                      <span className="font-bold font-iransans ms-1.5">{c.username}</span>{c.text}
                    </p>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-gray-500 text-[11px] font-vazir">{c.time}</span>
                      {c.likes > 0 && <span className="text-gray-500 text-[11px] font-vazir">{c.likes} پسند</span>}
                      <button className="text-gray-500 hover:text-white text-[11px] font-vazir transition-colors">پاسخ</button>
                    </div>
                  </div>
                  <button onClick={() => toggleCLike(c.id)} className="flex-none mt-1 opacity-0 group-hover/c:opacity-100 transition-opacity">
                    <svg className={`w-3.5 h-3.5 ${c.liked ? 'text-red-500' : 'text-gray-500'}`}
                      fill={c.liked ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* actions bar */}
          <div className="flex-none border-t border-white/[0.07] bg-[#111]">
            <div className="flex items-center gap-1 px-3 md:px-4 pt-2 md:pt-3 pb-1">
              <button onClick={toggleLike} className="p-1.5 rounded-lg hover:bg-white/5 transition-colors group/lk">
                <svg className={`w-6 h-6 transition-all duration-150 ${liked ? 'text-red-500 scale-110' : 'text-white group-hover/lk:text-red-400'}`}
                  fill={liked ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={liked ? 0 : 2}
                    d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
              </button>
              <button onClick={() => { setCommentsOpen(true); inputRef.current?.focus(); }} className="p-1.5 rounded-lg hover:bg-white/5 text-white transition-colors">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </button>
              <button onClick={onShare} className="p-1.5 rounded-lg hover:bg-white/5 text-white transition-colors relative">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                </svg>
                {shareCopied && (
                  <span className="absolute -top-7 start-1/2 -translate-x-1/2 whitespace-nowrap bg-black/80 text-white text-[10px] font-vazir rounded-md px-2 py-1">لینک کپی شد</span>
                )}
              </button>
              <div className="flex-1" />
              <button onClick={toggleSave} className="p-1.5 rounded-lg hover:bg-white/5 transition-colors">
                <svg className={`w-6 h-6 transition-colors ${saved ? 'text-white' : 'text-white/50 hover:text-white'}`}
                  fill={saved ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                </svg>
              </button>
            </div>
            <p className="px-3 md:px-4 pb-1 text-white text-sm font-bold font-iransans">{totalLikes.toLocaleString('fa-IR')} پسند</p>

            {/* Engagement breakdown — merged total above, per-source detail here */}
            {(igLikes > 0 || igCommentCount > 0 || postDate) && (
              <div className="px-3 md:px-4 pb-2 flex items-center gap-2 flex-wrap">
                {igLikes > 0 && (
                  <span className="inline-flex items-center gap-1 bg-gradient-to-r from-pink-500/10 to-purple-500/10 border border-pink-500/20 rounded-full px-2.5 py-1 text-[10px] text-pink-300 font-vazir">
                    <svg className="w-3 h-3 text-pink-400" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069z" />
                    </svg>
                    اینستاگرام: {igLikes.toLocaleString('fa-IR')} ❤️ · {igCommentCount.toLocaleString('fa-IR')} 💬
                  </span>
                )}
                {(siteLikes > 0 || siteComments > 0) && (
                  <span className="inline-flex items-center gap-1 bg-white/[0.05] border border-white/10 rounded-full px-2.5 py-1 text-[10px] text-gray-300 font-vazir">
                    پاساژ: {siteLikes.toLocaleString('fa-IR')} ❤️ · {siteComments.toLocaleString('fa-IR')} 💬
                  </span>
                )}
                {postDate && (
                  <span className="text-[10px] text-gray-500 font-vazir">
                    {new Date(postDate).toLocaleDateString('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' })}
                  </span>
                )}
              </div>
            )}
            <div className="flex items-center gap-2 px-3 md:px-4 py-2 md:py-2.5 border-t border-white/[0.05]"
              style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}>
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-gray-600 to-gray-800 flex-none flex items-center justify-center text-white text-xs font-bold">ش</div>
              <input ref={inputRef} type="text" value={text} onChange={e => setText(e.target.value)}
                onFocus={() => { if (!isLoggedIn()) { requireLogin(); return; } setCommentsOpen(true); }}
                onKeyDown={e => { if (e.key === 'Enter') submit(); }}
                enterKeyHint="send"
                placeholder={isLoggedIn() ? 'نظر خود را بنویسید...' : 'برای ثبت نظر وارد شوید...'}
                className="flex-1 bg-white/[0.04] rounded-full px-4 py-2.5 text-white text-sm font-vazir placeholder-gray-600 outline-none focus:bg-white/[0.07] focus:ring-1 focus:ring-pink-500/40 transition-all min-w-0" dir="rtl" />
              <button onClick={submit} disabled={!text.trim()}
                className="flex-none text-gradient-candy text-sm font-bold font-vazir transition-opacity disabled:opacity-30 disabled:pointer-events-none px-1 py-2">
                ارسال
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
