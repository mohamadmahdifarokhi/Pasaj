'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';

import { trackEvent } from '../../lib/analytics';
import { searchItems } from '../../lib/search';
import BrandLoader from '../BrandLoader';
import ExploreGrid from '../ExploreGrid';
import ReelsViewer from '../ReelsViewer';

export interface ExploreItem {
  id: string;
  type: 'video' | 'image';
  title: string;
  thumbnail: string;
  videoUrl?: string;
  media?: Array<{ type: 'image' | 'video'; url: string; thumbnail?: string }>;
  views: number;
  username: string;
  ownerId?: string;
  userAvatar?: string;
  products: Array<{ name: string; price: number; image?: string }>;
  category?: string;
  span?: 'normal' | 'wide' | 'tall' | 'large';
  instagramLikes?: number;
  instagramComments?: number;
  instagramUrl?: string;
  instagramDate?: string;
  publishedAt?: string;
  instagramCommentsData?: Array<{ username: string; text: string; likes: number; timestamp: string; source: string }>;
}

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export default function ExploreSection() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Read filters from URL params
  const urlCategory = searchParams.get('cat') || 'همه';
  const urlSort = searchParams.get('sort') || 'newest';
  const urlType = (searchParams.get('type') || 'all') as 'all' | 'video' | 'image';
  const urlSearch = searchParams.get('q') || '';

  const [items, setItems] = useState<ExploreItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeItem, setActiveItem] = useState<ExploreItem | null>(null);
  const [searchText, setSearchText] = useState(urlSearch);
  const fetchRef = useRef(false);

  // Live, debounced search — push the query into the URL as the user types so
  // results update instantly (relevance-ranked) without needing Enter/blur.
  useEffect(() => {
    const handle = setTimeout(() => {
      if (searchText !== urlSearch) updateParams({ q: searchText });
    }, 220);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  // Keep the input in sync when the URL query changes externally (back/forward).
  useEffect(() => {
    setSearchText(urlSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlSearch]);

  // Fetch real content from API
  useEffect(() => {
    if (fetchRef.current) return;
    fetchRef.current = true;
    loadExploreContent();
  }, []);

  // Open post from URL param (?post=<id>)
  useEffect(() => {
    const postId = searchParams.get('post');
    if (postId && items.length > 0) {
      const item = items.find(i => i.id === postId);
      if (item) setActiveItem(item);
    }
  }, [searchParams, items]);

  const openPost = (item: ExploreItem) => {
    setActiveItem(item);
    const params = new URLSearchParams(searchParams.toString());
    params.set('post', item.id);
    window.history.replaceState({}, '', `${pathname}?${params.toString()}`);
    if (item.ownerId) {
      trackEvent('view', { userId: item.ownerId, contentId: item.id });
    }
  };

  const closePost = () => {
    setActiveItem(null);
    const params = new URLSearchParams(searchParams.toString());
    params.delete('post');
    const qs = params.toString();
    window.history.replaceState({}, '', qs ? `${pathname}?${qs}` : pathname);
  };

  // Sync the URL as the user scrolls between reels (no view double-count —
  // ReelsViewer already tracks the view).
  const onReelChange = (item: ExploreItem) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('post', item.id);
    window.history.replaceState({}, '', `${pathname}?${params.toString()}`);
  };

  // Map a raw API content object → ExploreItem.
  const mapApiItem = useCallback((item: any): ExploreItem => {
    const isVideo = item.type === 'video';
    const playable = item.media?.original?.url || item.media?.original?.cdnUrl || item.sourceMetadata?.videoUrl || '';
    return {
      id: item._id || item.id,
      type: item.type || 'image',
      title: item.title || item.description || '',
      thumbnail: item.media?.thumbnail || item.media?.original?.cdnUrl || '',
      videoUrl: isVideo ? playable : undefined,
      media: isVideo
        ? [{ type: 'video' as const, url: playable, thumbnail: item.media?.thumbnail || '' }]
        : undefined,
      views: item.analytics?.views || item.sourceMetadata?.instagramViews || 0,
      username: item.username || '',
      ownerId: item.userId?.toString?.() || item.userId || '',
      category: item.category || '',
      instagramLikes: item.sourceMetadata?.instagramLikes || 0,
      instagramComments: item.sourceMetadata?.instagramComments || 0,
      instagramUrl: item.sourceMetadata?.instagramUrl || '',
      instagramDate: item.sourceMetadata?.originalDate || '',
      publishedAt: item.publishedAt || item.createdAt || '',
      instagramCommentsData: item.sourceMetadata?.instagramCommentsData || [],
      products: (item.products || []).map((p: any) => ({
        name: p.productId?.name || p.name || 'محصول',
        price: p.productId?.price || p.price || 0,
      })),
    };
  }, []);

  const loadExploreContent = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/content/explore?limit=50`);
      if (res.ok) {
        const data = await res.json();
        setItems((data.items || []).map(mapApiItem));
      } else {
        setItems([]);
      }
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  // Server-side search: when a query is present, pull matching content from
  // across the WHOLE catalogue (not just the first page) and merge it into the
  // corpus, deduped by id. The client-side ranker then orders by relevance.
  // This keeps search instant for the loaded feed while scaling to large data.
  useEffect(() => {
    const q = urlSearch.trim();
    if (q.length < 2) return;
    let cancelled = false;
    const handle = setTimeout(async () => {
      try {
        const res = await fetch(`${API}/content/explore?limit=50&q=${encodeURIComponent(q)}`);
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const fetched: ExploreItem[] = (data.items || []).map(mapApiItem);
        if (fetched.length === 0) return;
        setItems(prev => {
          const seen = new Set(prev.map(i => i.id));
          const merged = [...prev];
          for (const it of fetched) if (!seen.has(it.id)) merged.push(it);
          return merged;
        });
      } catch { /* ignore — client-side ranking still works on loaded items */ }
    }, 300);
    return () => { cancelled = true; clearTimeout(handle); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlSearch]);

  // Update URL when filters change
  const updateParams = useCallback((updates: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([k, v]) => {
      if (v && v !== 'همه' && v !== 'all' && v !== 'newest' && v !== '') {
        params.set(k, v);
      } else {
        params.delete(k);
      }
    });
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }, [searchParams, router, pathname]);

  // Filtered + sorted items
  // Strategy:
  //  1. Apply hard filters (category, type) first.
  //  2. If there's a text query, rank by relevance using the fuzzy,
  //     Persian-aware search engine. The closest / most similar content
  //     surfaces first; typos and partial words still match.
  //  3. Otherwise apply the chosen sort order.
  const { list: filteredItems, isFuzzy } = useMemo(() => {
    let list = [...items];

    // Category filter
    if (urlCategory && urlCategory !== 'همه') {
      list = list.filter(i => i.category === urlCategory);
    }

    // Type filter
    if (urlType === 'video') list = list.filter(i => i.type === 'video');
    if (urlType === 'image') list = list.filter(i => i.type === 'image');

    // Text search → relevance ranking
    if (urlSearch.trim()) {
      const ranked = searchItems(list, urlSearch, { threshold: 0.18 });
      const strong = ranked.filter(r => r.score >= 0.32 || r.coverage >= 0.999);

      if (strong.length > 0) {
        // Strong, directly-relevant matches.
        return { list: strong.map(r => r.item), isFuzzy: false };
      }
      if (ranked.length > 0) {
        // No strong hits — surface the most *similar* content instead of
        // showing nothing. Capped so we don't dump the whole catalogue.
        return { list: ranked.slice(0, 24).map(r => r.item), isFuzzy: true };
      }
      return { list: [], isFuzzy: false };
    }

    // No text query → apply explicit sort
    if (urlSort === 'popular') list.sort((a, b) => b.views - a.views);
    else if (urlSort === 'price_asc') list.sort((a, b) => (a.products[0]?.price || 0) - (b.products[0]?.price || 0));
    else if (urlSort === 'price_desc') list.sort((a, b) => (b.products[0]?.price || 0) - (a.products[0]?.price || 0));

    return { list, isFuzzy: false };
  }, [items, urlCategory, urlType, urlSearch, urlSort]);

  return (
    <section className="min-h-screen" id="explore">
      <div className="max-w-screen-xl mx-auto px-2 sm:px-4 py-4" dir="rtl">

        {/* ── Instagram-style search bar ── */}
        <div className="mb-4 flex justify-center">
          <div className="group relative flex w-full max-w-md items-center gap-2 rounded-xl bg-white/[0.06] px-3.5 py-2.5 transition-colors focus-within:bg-white/[0.09] hover:bg-white/[0.08]">
            <svg className="h-4 w-4 flex-none text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={searchText}
              onChange={e => setSearchText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') updateParams({ q: searchText }); }}
              placeholder="جستجو"
              className="flex-1 bg-transparent text-sm font-vazir text-white placeholder-gray-500 outline-none"
            />
            {searchText && (
              <button
                onClick={() => { setSearchText(''); updateParams({ q: '' }); }}
                aria-label="پاک کردن"
                className="flex-none rounded-full bg-white/15 p-0.5 text-gray-300 transition-colors hover:bg-white/25 hover:text-white"
              >
                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* ── Result count ── */}
        {(urlSearch || urlCategory !== 'همه' || urlType !== 'all') && (
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <p className="text-gray-400 text-xs font-vazir">
              <span className="text-white font-bold">{filteredItems.length.toLocaleString('fa-IR')}</span> نتیجه
              {urlSearch && <span className="text-gray-500"> برای «{urlSearch}»</span>}
            </p>
            {isFuzzy && filteredItems.length > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] font-vazir text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-full px-2 py-0.5">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                نتیجه دقیقی نبود؛ نزدیک‌ترین محتوا را نشان می‌دهیم
              </span>
            )}
          </div>
        )}

        {/* ── Grid ── */}
        {loading ? (
          <BrandLoader label="در حال بارگذاری..." fullscreen={false} size={48} />
        ) : filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-gray-400">
            <div className="text-6xl mb-3">{items.length === 0 ? '📭' : '🔍'}</div>
            <p className="font-vazir text-sm">{items.length === 0 ? 'هنوز محتوایی در پاساژ منتشر نشده' : 'نتیجه‌ای یافت نشد'}</p>
            <p className="font-vazir text-xs text-gray-600 mt-2">
              {items.length === 0 ? 'فروشندگان می‌توانند محتوای اینستاگرام خود را سینک کنند' : ''}
            </p>
            {items.length > 0 && (
              <button onClick={() => { setSearchText(''); router.replace(pathname, { scroll: false }); }}
                className="mt-3 text-xs text-pink-400 hover:text-pink-300 font-vazir">پاک کردن فیلترها</button>
            )}
          </div>
        ) : (
          <ExploreGrid
            items={filteredItems}
            loading={false}
            hasMore={false}
            onItemClick={openPost}
          />
        )}
      </div>

      {/* ── Reels viewer (full-screen, vertical snap-scroll) ── */}
      {activeItem && (
        <ReelsViewer
          items={filteredItems}
          startIndex={Math.max(0, filteredItems.findIndex(i => i.id === activeItem.id))}
          onClose={closePost}
          onActiveChange={onReelChange}
        />
      )}
    </section>
  );
}
