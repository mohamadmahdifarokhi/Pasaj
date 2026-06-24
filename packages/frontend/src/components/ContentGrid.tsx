'use client';

import axios from 'axios';
import Image from 'next/image';
import { useState, useEffect, useRef, useCallback } from 'react';

import ContentModal from './ContentModal';

// Types
interface ContentItem {
  _id: string;
  type: 'video' | 'image';
  title: string;
  description?: string;
  source?: 'upload' | 'instagram' | 'scrape';
  sourceMetadata?: {
    instagramUrl?: string;
    instagramId?: string;
    instagramLikes?: number;
    instagramComments?: number;
    instagramViews?: number;
    instagramSaves?: number;
    externalPlatform?: string;
    externalLikes?: number;
    externalComments?: number;
    externalViews?: number;
    externalSaves?: number;
    externalShares?: number;
  };
  media: {
    thumbnail: string;
    original: {
      cdnUrl: string;
    };
  };
  metadata: {
    duration?: number;
    resolution: {
      width: number;
      height: number;
    };
  };
  analytics: {
    views: number;
    likes?: number;
    comments?: number;
    saves?: number;
    shares?: number;
  };
  products: Array<{
    productId: {
      _id: string;
      name: string;
      price: number;
      currency: 'IRR' | 'USD';
      images: string[];
    };
    timestamp?: number;
    position?: {
      x: number;
      y: number;
    };
  }>;
  createdAt: string;
}

interface ContentGridProps {
  username: string;
  layout?: 'grid' | 'masonry' | 'list';
  gridColumns?: 2 | 3 | 4;
  showViewCounts?: boolean;
  showProductPrices?: boolean;
}

const API_URL = typeof window === 'undefined'
  ? (process.env.API_URL_INTERNAL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api')
  : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api');

/**
 * ContentGrid component with infinite scroll
 * Requirements:
 * - 6.2: Display all Content_Items in reverse chronological order
 * - 6.6: Implement infinite scroll loading 20 Content_Items per page
 */
export default function ContentGrid({
  username,
  layout = 'grid',
  gridColumns = 3,
  showViewCounts = true,
  showProductPrices = true,
}: ContentGridProps) {
  const [items, setItems] = useState<ContentItem[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedContent, setSelectedContent] = useState<ContentItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const observerTarget = useRef<HTMLDivElement>(null);

  // Fetch content from API
  const fetchContent = useCallback(
    async (pageNum: number) => {
      if (loading || !hasMore) return;

      setLoading(true);
      setError(null);

      // TODO: Remove mock data when backend is ready
      const useMockData = true;

      if (useMockData) {
        try {
          // Simulate API delay
          await new Promise(resolve => setTimeout(resolve, 300));

          // Mock content items
          const mockItems: ContentItem[] = [
            {
              _id: 'content-1',
              type: 'image',
              title: 'محصول جدید - کفش اسپرت',
              description: 'کفش اسپرت با کیفیت عالی و قیمت مناسب',
              source: 'instagram',
              sourceMetadata: {
                instagramUrl: 'https://instagram.com/p/abc123',
                instagramId: 'abc123',
                instagramLikes: 1842,
                instagramComments: 94,
                instagramViews: 12400,
                instagramSaves: 320,
              },
              media: {
                thumbnail: '/icons/icon-192x192.png',
                original: {
                  cdnUrl: '/icons/icon-512x512.png',
                },
              },
              metadata: {
                resolution: { width: 800, height: 800 },
              },
              analytics: { views: 1234, likes: 87, comments: 12, saves: 45 },
              products: [
                {
                  productId: {
                    _id: 'prod-1',
                    name: 'کفش اسپرت نایک',
                    price: 2500000,
                    currency: 'IRR',
                    images: ['/icons/icon-192x192.png'],
                  },
                },
              ],
              createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
            },
            {
              _id: 'content-2',
              type: 'video',
              title: 'معرفی کیف چرمی',
              description: 'کیف چرمی دست‌دوز با طراحی منحصر به فرد',
              source: 'instagram',
              sourceMetadata: {
                instagramUrl: 'https://instagram.com/p/def456',
                instagramId: 'def456',
                instagramLikes: 3210,
                instagramComments: 187,
                instagramViews: 28900,
                instagramSaves: 640,
              },
              media: {
                thumbnail: '/icons/icon-192x192.png',
                original: {
                  cdnUrl: '/icons/icon-512x512.png',
                },
              },
              metadata: {
                duration: 45,
                resolution: { width: 1920, height: 1080 },
              },
              analytics: { views: 856, likes: 134, comments: 28, saves: 67 },
              products: [
                {
                  productId: {
                    _id: 'prod-2',
                    name: 'کیف چرمی دست‌دوز',
                    price: 1800000,
                    currency: 'IRR',
                    images: ['/icons/icon-192x192.png'],
                  },
                },
              ],
              createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
            },
            {
              _id: 'content-3',
              type: 'image',
              title: 'ساعت هوشمند',
              description: 'ساعت هوشمند با امکانات پیشرفته',
              source: 'upload',
              media: {
                thumbnail: '/icons/icon-192x192.png',
                original: {
                  cdnUrl: '/icons/icon-512x512.png',
                },
              },
              metadata: {
                resolution: { width: 800, height: 800 },
              },
              analytics: { views: 2341, likes: 210, comments: 43, saves: 98 },
              products: [
                {
                  productId: {
                    _id: 'prod-3',
                    name: 'ساعت هوشمند اپل',
                    price: 8500000,
                    currency: 'IRR',
                    images: ['/icons/icon-192x192.png'],
                  },
                },
              ],
              createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
            },
            {
              _id: 'content-4',
              type: 'image',
              title: 'عینک آفتابی',
              description: 'عینک آفتابی با فریم فلزی',
              source: 'upload',
              media: {
                thumbnail: '/icons/icon-192x192.png',
                original: {
                  cdnUrl: '/icons/icon-512x512.png',
                },
              },
              metadata: {
                resolution: { width: 800, height: 800 },
              },
              analytics: { views: 567, likes: 34, comments: 7, saves: 19 },
              products: [
                {
                  productId: {
                    _id: 'prod-4',
                    name: 'عینک آفتابی ری‌بن',
                    price: 950000,
                    currency: 'IRR',
                    images: ['/icons/icon-192x192.png'],
                  },
                },
              ],
              createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
            },
            {
              _id: 'content-5',
              type: 'video',
              title: 'کوله پشتی ورزشی',
              description: 'کوله پشتی مناسب برای ورزش و سفر',
              source: 'instagram',
              sourceMetadata: {
                instagramUrl: 'https://instagram.com/p/ghi789',
                instagramId: 'ghi789',
                instagramLikes: 892,
                instagramComments: 41,
                instagramViews: 7600,
                instagramSaves: 178,
              },
              media: {
                thumbnail: '/icons/icon-192x192.png',
                original: {
                  cdnUrl: '/icons/icon-512x512.png',
                },
              },
              metadata: {
                duration: 32,
                resolution: { width: 1920, height: 1080 },
              },
              analytics: { views: 1456, likes: 76, comments: 15, saves: 38 },
              products: [
                {
                  productId: {
                    _id: 'prod-5',
                    name: 'کوله پشتی نورث فیس',
                    price: 3200000,
                    currency: 'IRR',
                    images: ['/icons/icon-192x192.png'],
                  },
                },
              ],
              createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
            },
            {
              _id: 'content-6',
              type: 'image',
              title: 'هدفون بی‌سیم',
              description: 'هدفون بی‌سیم با کیفیت صدای عالی',
              source: 'upload',
              media: {
                thumbnail: '/icons/icon-192x192.png',
                original: {
                  cdnUrl: '/icons/icon-512x512.png',
                },
              },
              metadata: {
                resolution: { width: 800, height: 800 },
              },
              analytics: { views: 3421, likes: 298, comments: 67, saves: 145 },
              products: [
                {
                  productId: {
                    _id: 'prod-6',
                    name: 'هدفون سونی WH-1000XM4',
                    price: 6500000,
                    currency: 'IRR',
                    images: ['/icons/icon-192x192.png'],
                  },
                },
              ],
              createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 4).toISOString(),
            },
          ];

          // Simulate pagination
          const startIndex = (pageNum - 1) * 20;
          const endIndex = startIndex + 20;
          const paginatedItems = mockItems.slice(startIndex, endIndex);
          const more = endIndex < mockItems.length;

          setItems((prev) => (pageNum === 1 ? paginatedItems : [...prev, ...paginatedItems]));
          setHasMore(more);
          setPage(pageNum);
          setIsOffline(false);
        } catch (err) {
          console.error('Error with mock data:', err);
          setError('خطا در بارگذاری داده‌های آزمایشی');
        } finally {
          setLoading(false);
        }
        return;
      }

      // Real API call
      try {
        const response = await axios.get(`${API_URL}/content/user/${username}`, {
          params: {
            page: pageNum,
            limit: 20, // Requirement 6.6: 20 items per page
          },
        });

        const { items: newItems, hasMore: more } = response.data;

        setItems((prev) => (pageNum === 1 ? newItems : [...prev, ...newItems]));
        setHasMore(more);
        setPage(pageNum);
        setIsOffline(false);
      } catch (err: any) {
        console.error('Error fetching content:', err);

        // Check if error is due to offline status
        if (!navigator.onLine || err.message === 'Network Error') {
          setIsOffline(true);
          // If we have cached items, don't show error
          if (items.length === 0) {
            setError('اتصال اینترنت قطع شده است. لطفاً اتصال خود را بررسی کنید.');
          }
        } else {
          setError(err.response?.data?.message || 'خطا در بارگذاری محتوا');
        }
      } finally {
        setLoading(false);
      }
    },
    [username, loading, hasMore, items.length],
  );

  // Initial load
  useEffect(() => {
    fetchContent(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  // Listen for online/offline events
  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      // Refresh content when coming back online
      if (items.length === 0) {
        fetchContent(1);
      }
    };

    const handleOffline = () => {
      setIsOffline(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Set initial offline status
    setIsOffline(!navigator.onLine);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  // Infinite scroll observer
  // Task 7.9: Optimized intersection observer for better performance
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading) {
          fetchContent(page + 1);
        }
      },
      {
        threshold: 0.1,
        // Task 7.9: Add rootMargin to trigger loading earlier for smoother experience
        rootMargin: '100px', // Start loading 100px before reaching the target
      },
    );

    const currentTarget = observerTarget.current;
    if (currentTarget) {
      observer.observe(currentTarget);
    }

    return () => {
      if (currentTarget) {
        observer.unobserve(currentTarget);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, hasMore, loading]);

  // Format duration for videos
  const formatDuration = (seconds?: number) => {
    if (!seconds) return '';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Format view count in Persian
  const formatViews = (views: number) => {
    return views.toLocaleString('fa-IR');
  };

  // Handle content click to open modal
  const handleContentClick = (item: ContentItem) => {
    setSelectedContent(item);
    setIsModalOpen(true);
  };

  // Handle modal close
  const handleModalClose = () => {
    setIsModalOpen(false);
    // Delay clearing selected content to allow modal animation
    setTimeout(() => setSelectedContent(null), 300);
  };

  // Handle product click from modal
  const handleProductClick = (productId: string) => {
    // Navigate to product detail page
    window.location.href = `/products/${productId}`;
  };

  // Grid layout classes - Mobile-first responsive
  const gridClasses = {
    grid: `grid gap-3 sm:gap-4 ${
      gridColumns === 2
        ? 'grid-cols-2'
        : gridColumns === 3
        ? 'grid-cols-2 lg:grid-cols-3'
        : 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4'
    }`,
    masonry: 'columns-2 md:columns-3 lg:columns-4 gap-3 sm:gap-4',
    list: 'flex flex-col gap-3 sm:gap-4',
  };

  if (error && items.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600 mb-4">{error}</p>
        <button
          onClick={() => fetchContent(1)}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          تلاش مجدد
        </button>
      </div>
    );
  }

  if (items.length === 0 && !loading) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500 text-lg">هنوز محتوایی منتشر نشده است</p>
      </div>
    );
  }

  return (
    <div>
      {/* Offline mode indicator */}
      {isOffline && items.length > 0 && (
        <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-yellow-800 text-sm">
          <div className="flex items-center gap-2">
            <svg
              className="w-5 h-5 flex-shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span>شما در حالت آفلاین هستید. محتوای ذخیره شده نمایش داده می‌شود.</span>
          </div>
        </div>
      )}

      <div className={gridClasses[layout]}>
        {items.map((item, index) => (
          <div
            key={item._id}
            className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden hover:shadow-lg cursor-pointer active:scale-95 transition-all touch-manipulation"
            onClick={() => handleContentClick(item)}
          >
            {/* Thumbnail with Next.js Image optimization */}
            {/* Task 7.9: Enhanced lazy loading for images below fold */}
            {/* Requirements: 6.5 - Lazy load images below fold for performance */}
            <div className="relative aspect-square overflow-hidden bg-gray-200 dark:bg-gray-700">
              <Image
                src={item.media.thumbnail}
                alt={item.title}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className="object-cover"
                // Task 7.9: Load first 6 images eagerly (above fold), rest lazy
                loading={index < 6 ? 'eager' : 'lazy'}
                priority={index < 6}
                quality={75}
                // Task 7.9: Add placeholder for better perceived performance
                placeholder="blur"
                blurDataURL="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=="
              />

              {/* Integration source badge (Instagram, YouTube, TikTok) */}
              {item.source && item.source !== 'upload' && (
                <div className={`absolute bottom-1.5 sm:bottom-2 right-1.5 sm:right-2 flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold backdrop-blur-sm ${
                  item.source === 'instagram'
                    ? 'bg-gradient-to-r from-pink-600/90 to-purple-600/90 text-white'
                    : 'bg-black/70 text-white'
                }`}>
                  {item.source === 'instagram' && (
                    <svg className="w-2.5 h-2.5 sm:w-3 sm:h-3 flex-none" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                    </svg>
                  )}
                  <span>
                    {item.source === 'instagram' ? 'اینستاگرام' : item.source === 'scrape' ? 'اسکرپ' : item.source}
                  </span>
                </div>
              )}

              {/* Video duration badge - Mobile-optimized */}
              {item.type === 'video' && item.metadata.duration && (
                <div className="absolute bottom-1.5 sm:bottom-2 start-1.5 sm:start-2 bg-black bg-opacity-75 text-white text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5 sm:py-1 rounded">
                  {formatDuration(item.metadata.duration)}
                </div>
              )}

              {/* View count badge - Mobile-optimized */}
              {showViewCounts && (
                <div className="absolute top-1.5 sm:top-2 end-1.5 sm:end-2 bg-black bg-opacity-75 text-white text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5 sm:py-1 rounded flex items-center gap-1">
                  <svg
                    className="w-2.5 h-2.5 sm:w-3 sm:h-3"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                    />
                  </svg>
                  <span>{formatViews(item.analytics.views)}</span>
                </div>
              )}
            </div>

            {/* Content info - Mobile-optimized padding and text */}
            <div className="p-2.5 sm:p-3 md:p-4">
              <h3 className="font-semibold text-sm sm:text-base md:text-lg mb-1 sm:mb-2 line-clamp-2">
                {item.title}
              </h3>

              {item.description && (
                <p className="text-gray-600 dark:text-gray-400 text-xs sm:text-sm mb-2 sm:mb-3 line-clamp-2">
                  {item.description}
                </p>
              )}

              {/* Engagement stats row */}
              <div className="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-3 flex-wrap">
                {/* Internal platform stats */}
                {(item.analytics.likes !== undefined || item.analytics.saves !== undefined) && (
                  <div className="flex items-center gap-2 text-[10px] sm:text-xs text-gray-500 dark:text-gray-400">
                    {item.analytics.likes !== undefined && item.analytics.likes > 0 && (
                      <span className="flex items-center gap-0.5">
                        <svg className="w-3 h-3 text-red-400" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                        </svg>
                        {formatViews(item.analytics.likes)}
                      </span>
                    )}
                    {item.analytics.saves !== undefined && item.analytics.saves > 0 && (
                      <span className="flex items-center gap-0.5">
                        <svg className="w-3 h-3 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z" />
                        </svg>
                        {formatViews(item.analytics.saves)}
                      </span>
                    )}
                  </div>
                )}

                {/* Instagram external stats */}
                {item.source === 'instagram' && item.sourceMetadata && (
                  <div className="flex items-center gap-1 text-[9px] sm:text-[10px] text-pink-400/80 bg-pink-500/10 px-1.5 py-0.5 rounded-full">
                    <svg className="w-2.5 h-2.5 flex-none" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                    </svg>
                    {item.sourceMetadata.instagramLikes !== undefined && (
                      <span>{formatViews(item.sourceMetadata.instagramLikes)} ❤️</span>
                    )}
                    {item.sourceMetadata.instagramComments !== undefined && (
                      <span className="me-1">{formatViews(item.sourceMetadata.instagramComments)} 💬</span>
                    )}
                  </div>
                )}
              </div>

              {/* Products - Mobile-optimized */}
              {item.products && item.products.length > 0 && (
                <div className="flex flex-wrap gap-1.5 sm:gap-2 mt-2 sm:mt-3">
                  {item.products.slice(0, 2).map((product) => (
                    <div
                      key={product.productId._id}
                      className="flex items-center gap-1 sm:gap-1.5 bg-gray-100 dark:bg-gray-700 rounded-full px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-xs"
                    >
                      {product.productId.images[0] && (
                        <div className="relative w-4 h-4 sm:w-5 sm:h-5 rounded-full overflow-hidden">
                          <Image
                            src={product.productId.images[0]}
                            alt={product.productId.name}
                            fill
                            sizes="20px"
                            className="object-cover"
                            loading="lazy"
                            quality={60}
                            placeholder="blur"
                            blurDataURL="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=="
                          />
                        </div>
                      )}
                      <span className="line-clamp-1 max-w-[60px] sm:max-w-none">
                        {product.productId.name}
                      </span>
                      {showProductPrices && (
                        <span className="font-semibold hidden sm:inline">
                          {product.productId.price.toLocaleString('fa-IR')} تومان
                        </span>
                      )}
                    </div>
                  ))}
                  {item.products.length > 2 && (
                    <div className="bg-gray-100 dark:bg-gray-700 rounded-full px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-xs">
                      +{item.products.length - 2}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Loading indicator - Mobile-optimized */}
      {loading && (
        <div className="text-center py-6 sm:py-8">
          <div className="inline-block animate-spin rounded-full h-6 w-6 sm:h-8 sm:w-8 border-b-2 border-blue-600"></div>
          <p className="text-gray-600 text-sm sm:text-base mt-2">در حال بارگذاری...</p>
        </div>
      )}

      {/* Intersection observer target */}
      {hasMore && !loading && !isOffline && <div ref={observerTarget} className="h-10" />}

      {/* End of content message - Mobile-optimized */}
      {!hasMore && items.length > 0 && (
        <div className="text-center py-6 sm:py-8 text-gray-500 text-sm sm:text-base">
          <p>همه محتوا نمایش داده شد</p>
        </div>
      )}

      {/* Content Modal */}
      <ContentModal
        content={selectedContent}
        isOpen={isModalOpen}
        onClose={handleModalClose}
        showPrice={showProductPrices}
        onProductClick={handleProductClick}
      />
    </div>
  );
}
