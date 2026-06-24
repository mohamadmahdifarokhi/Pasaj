'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useState, useCallback, useRef, useEffect, useMemo } from 'react';

import { trackEvent } from '../lib/analytics';
import { searchItems } from '../lib/search';

import ReelsViewer from './ReelsViewer';
import type { ExploreItem } from './landing/ExploreSection';
import { StorefrontGrid, type StorefrontGridItem } from './storefront/StorefrontGrid';
import { Icon } from './ui/Icon';

interface StorefrontExploreProps {
  username: string;
  showViewCounts?: boolean;
  showProductPrices?: boolean;
  enableSearch?: boolean;
  enableFilters?: boolean;
  primaryColor?: string;
}

export default function StorefrontExplore({
  username,
  showViewCounts = true,
  showProductPrices = true,
  enableSearch = true,
}: StorefrontExploreProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [items, setItems] = useState<ExploreItem[]>([]);
  const [filtered, setFiltered] = useState<ExploreItem[]>([]);
  const [activeItem, setActiveItem] = useState<ExploreItem | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'image' | 'video'>('all');
  const [loading, setLoading] = useState(true);

  // Load from API first
  useEffect(() => {
    loadContent();
  }, [username]);

  // Open post from URL param (?post=<id>)
  useEffect(() => {
    const postId = searchParams.get('post');
    if (postId && items.length > 0) {
      const item = items.find(i => i.id === postId);
      if (item) setActiveItem(item);
    }
  }, [searchParams, items]);

  // Update URL when modal opens/closes
  const openPost = (item: ExploreItem) => {
    setActiveItem(item);
    window.history.replaceState({}, '', `${pathname}?post=${item.id}`);
    // Track a storefront content view, attributed to the store owner.
    if (item.ownerId) {
      trackEvent('view', { userId: item.ownerId, contentId: item.id });
    }
  };

  const closePost = () => {
    setActiveItem(null);
    window.history.replaceState({}, '', pathname);
  };

  const onReelChange = (item: ExploreItem) => {
    window.history.replaceState({}, '', `${pathname}?post=${item.id}`);
  };

  const loadContent = async () => {
    setLoading(true);
    try {
      const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
      const res = await fetch(`${API_URL}/content/user/${username}?limit=50&status=ready&visibility=public`);
      if (res.ok) {
        const data = await res.json();
        const apiItems: ExploreItem[] = (data.items || []).map((item: any) => {
          const isVideo = item.type === 'video';
          const playable = item.media?.original?.url || item.media?.original?.cdnUrl || item.sourceMetadata?.videoUrl || '';
          return {
            id: item._id || item.id,
            type: item.type || 'image',
            title: item.title || item.description || '',
            thumbnail: item.media?.thumbnail || item.media?.original?.cdnUrl || '',
            // A post is playable when the backend marks it as a video.
            videoUrl: isVideo ? playable : undefined,
            media: isVideo
              ? [{ type: 'video' as const, url: playable, thumbnail: item.media?.thumbnail || '' }]
              : undefined,
            views: item.analytics?.views || item.sourceMetadata?.instagramViews || 0,
            username,
            ownerId: item.userId?.toString?.() || item.userId || '',
            // Engagement from Instagram
            instagramLikes: item.sourceMetadata?.instagramLikes || 0,
            instagramComments: item.sourceMetadata?.instagramComments || 0,
            instagramUrl: item.sourceMetadata?.instagramUrl || '',
            instagramCommentsData: item.sourceMetadata?.instagramCommentsData || [],
            products: (item.products || []).map((p: any) => ({
              name: p.productId?.name || p.name || 'محصول',
              price: p.productId?.price || p.price || 0,
            })),
          };
        });
        if (apiItems.length > 0) {
          setItems(apiItems);
          setLoading(false);
          return;
        }
      }
    } catch { /* API unavailable */ }
    // No mock fallback — show empty state
    setItems([]);
    setLoading(false);
  };

  // Apply filters
  useEffect(() => {
    let list = [...items];
    if (typeFilter !== 'all') list = list.filter(i => i.type === typeFilter);
    if (search.trim()) {
      // Relevance-ranked, typo-tolerant, Persian-aware search.
      const ranked = searchItems(list, search, { threshold: 0.18 });
      const strong = ranked.filter(r => r.score >= 0.32 || r.coverage >= 0.999);
      list = (strong.length > 0 ? strong : ranked.slice(0, 24)).map(r => r.item);
    }
    setFiltered(list);
  }, [items, search, typeFilter]);

  const fmt = (n: number) => n >= 1000 ? `${(n / 1000).toFixed(0)}K` : String(n);

  // Adapt the rich ExploreItem model onto the design-system StorefrontGridItem
  // shape. This keeps routing/data semantics intact (Requirement 4.9): the href
  // mirrors the existing `?post=<id>` deep-link and activation still opens the
  // post modal via `openPost`.
  const gridItems: StorefrontGridItem[] = useMemo(
    () =>
      filtered.map(item => ({
        id: item.id,
        mediaSrc: item.thumbnail,
        mediaAlt: item.title || `پست ${username}`,
        hasProductTags: item.products.length > 0,
        href: `${pathname}?post=${item.id}`,
        isVideo: item.type === 'video',
        videoSrc: item.videoUrl,
        views: item.views,
        likes: (item as any).instagramLikes || 0,
      })),
    [filtered, pathname, username],
  );

  const itemsById = useMemo(() => {
    const map = new Map<string, ExploreItem>();
    for (const item of filtered) map.set(item.id, item);
    return map;
  }, [filtered]);

  return (
    <div>
      {/* ── Search + filter bar ── */}
      {enableSearch && (
        <div className="flex items-center gap-2 mb-4" dir="rtl">
          <div className="flex-1 flex items-center gap-2 bg-white/[0.06] border border-white/10 rounded-2xl px-4 py-2.5 focus-within:border-blue-500/60 transition-colors">
            <svg className="w-4 h-4 text-gray-500 flex-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={`جستجو در فروشگاه ${username}...`}
              className="flex-1 bg-transparent text-white text-sm font-vazir placeholder-gray-600 outline-none"
            />
            {search && (
              <button onClick={() => setSearch('')} className="text-gray-500 hover:text-white">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
          {/* Type chips */}
          {(['all', 'image', 'video'] as const).map(t => (
            <button key={t}
              onClick={() => setTypeFilter(t)}
              className={`flex-none px-3 py-2 rounded-xl text-xs font-vazir transition-all ${typeFilter === t ? 'bg-white text-black font-bold' : 'bg-white/[0.06] text-gray-400 hover:bg-white/10'}`}>
              {t === 'all' ? 'همه' : t === 'image' ? 'تصویر' : 'ویدیو'}
            </button>
          ))}
        </div>
      )}

      {/* ── Result count ── */}
      {(search || typeFilter !== 'all') && (
        <p className="text-gray-500 text-xs font-vazir mb-3 text-right" dir="rtl">
          {filtered.length.toLocaleString('fa-IR')} نتیجه
        </p>
      )}

      {/* ── Grid (token-based, RTL-aware, skeleton/empty/error states) ── */}
      <StorefrontGrid
        items={gridItems}
        isLoading={loading}
        onActivate={item => {
          const full = itemsById.get(item.id);
          if (full) openPost(full);
        }}
        emptyState={
          <div className="flex flex-col items-center justify-center gap-sm py-3xl text-center text-muted-dark" dir="rtl">
            <Icon name={items.length === 0 ? 'Inbox' : 'SearchX'} size="lg" aria-label={items.length === 0 ? 'خالی' : 'بدون نتیجه'} />
            <p className="font-vazir text-sm">{items.length === 0 ? 'هنوز محتوایی منتشر نشده' : 'نتیجه‌ای یافت نشد'}</p>
            {items.length > 0 && (
              <button onClick={() => { setSearch(''); setTypeFilter('all'); }}
                className="text-xs text-brand-500 hover:text-brand-600 font-vazir">پاک کردن فیلتر</button>
            )}
          </div>
        }
      />

      {/* ── Reels viewer (full-screen, vertical snap-scroll) ── */}
      {activeItem && (
        <ReelsViewer
          items={filtered}
          startIndex={Math.max(0, filtered.findIndex(i => i.id === activeItem.id))}
          onClose={closePost}
          onActiveChange={onReelChange}
        />
      )}
    </div>
  );
}
