'use client';

import { useEffect, useRef } from 'react';

import ImageProductTags from './ImageProductTags';
import InstaVideoPlayer from './InstaVideoPlayer';
import { ProductTagData } from './ProductTag';
import VideoProductTags from './VideoProductTags';

/**
 * Product link with timestamp for videos or position for images
 */
interface ProductLink {
  productId: ProductTagData;
  timestamp?: number;
  position?: {
    x: number;
    y: number;
  };
}

/**
 * Content item data structure
 */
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
  products: ProductLink[];
  analytics: {
    views: number;
    likes?: number;
    comments?: number;
    saves?: number;
    shares?: number;
  };
}

/**
 * Props for ContentModal component
 */
interface ContentModalProps {
  content: ContentItem | null;
  isOpen: boolean;
  onClose: () => void;
  showPrice?: boolean;
  onProductClick?: (productId: string) => void;
}

/**
 * ContentModal component - displays full content with product tags
 * Requirements: 6.4 - Display clickable product tags on content items
 */
export default function ContentModal({
  content,
  isOpen,
  onClose,
  showPrice = true,
  onProductClick,
}: ContentModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const imageContainerRef = useRef<HTMLDivElement>(null);

  // Close modal on Escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  // Reset video when modal closes
  useEffect(() => {
    if (!isOpen && videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  }, [isOpen]);

  // Handle product click
  const handleProductClick = (productId: string) => {
    if (onProductClick) {
      onProductClick(productId);
    } else {
      // Default behavior: navigate to product detail
      window.location.href = `/products/${productId}`;
    }
  };

  if (!isOpen || !content) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-90 p-0 sm:p-4"
      onClick={onClose}
    >
      {/* Modal Content - Mobile-optimized layout */}
      <div
        className="relative w-full h-full max-w-6xl max-h-screen flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button - Larger touch target on mobile */}
        <button
          onClick={onClose}
          className="absolute top-2 end-2 sm:top-4 sm:end-4 z-20 w-12 h-12 sm:w-10 sm:h-10 flex items-center justify-center bg-black bg-opacity-50 hover:bg-opacity-75 active:bg-opacity-90 rounded-full text-white transition-all touch-manipulation"
          aria-label="بستن"
        >
          <svg
            className="w-7 h-7 sm:w-6 sm:h-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>

        {/* Content Container - Optimized for mobile viewing */}
        <div className="flex-1 flex items-center justify-center overflow-hidden">
          <div className="relative w-full h-full flex items-center justify-center">
            {content.type === 'video' ? (
              /* Video Content - Instagram-style player */
              <div className="relative w-full h-full flex items-center justify-center">
                <InstaVideoPlayer
                  videoRef={videoRef}
                  src={content.media.original.cdnUrl}
                  poster={content.media.thumbnail}
                  className="w-full h-full"
                />

                {/* Video Product Tags */}
                <VideoProductTags
                  products={content.products}
                  videoRef={videoRef}
                  showPrice={showPrice}
                  onProductClick={handleProductClick}
                />
              </div>
            ) : (
              /* Image Content - Pinch-to-zoom friendly */
              <div
                ref={imageContainerRef}
                className="relative w-full h-full flex items-center justify-center"
              >
                <img
                  src={content.media.original.cdnUrl}
                  alt={content.title}
                  className="w-full h-full sm:max-w-full sm:max-h-full object-contain touch-manipulation"
                />

                {/* Image Product Tags */}
                <ImageProductTags
                  products={content.products}
                  showPrice={showPrice}
                  onProductClick={handleProductClick}
                  containerRef={imageContainerRef}
                />
              </div>
            )}
          </div>
        </div>

        {/* Content Info - Collapsible on mobile for better viewing */}
        <div className="bg-black bg-opacity-50 sm:rounded-lg p-3 sm:p-4 text-white max-h-[30vh] sm:max-h-none overflow-y-auto">
          <h2 className="text-lg sm:text-xl font-bold mb-1.5 sm:mb-2 line-clamp-2">{content.title}</h2>
          {content.description && (
            <p className="text-sm sm:text-base text-gray-300 mb-2 sm:mb-3 line-clamp-3 sm:line-clamp-none">{content.description}</p>
          )}

          {/* Source badge */}
          {content.source && content.source !== 'upload' && (
            <div className="flex items-center gap-1.5 mb-2 sm:mb-3">
              {content.source === 'instagram' && (
                <a
                  href={content.sourceMetadata?.instagramUrl || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 bg-gradient-to-r from-pink-600/80 to-purple-600/80 hover:from-pink-500/90 hover:to-purple-500/90 text-white text-xs px-2.5 py-1 rounded-full transition-all"
                >
                  <svg className="w-3 h-3 flex-none" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                  </svg>
                  <span>از اینستاگرام ↗</span>
                </a>
              )}
            </div>
          )}

          {/* Stats section */}
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 mb-2 sm:mb-3">
            {/* Internal platform stats */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Views */}
              <div className="flex items-center gap-1 text-xs sm:text-sm text-gray-400">
                <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                <span>{content.analytics.views.toLocaleString('fa-IR')}</span>
              </div>
              {/* Internal likes */}
              {content.analytics.likes !== undefined && content.analytics.likes > 0 && (
                <div className="flex items-center gap-1 text-xs sm:text-sm text-red-400">
                  <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                  <span>{content.analytics.likes.toLocaleString('fa-IR')}</span>
                </div>
              )}
              {/* Internal saves */}
              {content.analytics.saves !== undefined && content.analytics.saves > 0 && (
                <div className="flex items-center gap-1 text-xs sm:text-sm text-blue-400">
                  <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z" />
                  </svg>
                  <span>{content.analytics.saves.toLocaleString('fa-IR')}</span>
                </div>
              )}
              {/* Internal comments */}
              {content.analytics.comments !== undefined && content.analytics.comments > 0 && (
                <div className="flex items-center gap-1 text-xs sm:text-sm text-gray-400">
                  <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  <span>{content.analytics.comments.toLocaleString('fa-IR')}</span>
                </div>
              )}
            </div>
          </div>

          {/* Instagram external stats */}
          {content.source === 'instagram' && content.sourceMetadata && (
            <div className="bg-gradient-to-r from-pink-500/10 to-purple-500/10 border border-pink-500/20 rounded-xl p-3 mb-3 sm:mb-4">
              <div className="flex items-center gap-1.5 mb-2">
                <svg className="w-3.5 h-3.5 text-pink-400" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                </svg>
                <span className="text-pink-300 text-xs font-bold">آمار اینستاگرام</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {content.sourceMetadata.instagramLikes !== undefined && (
                  <div className="text-center">
                    <p className="text-white font-bold text-sm sm:text-base">{content.sourceMetadata.instagramLikes.toLocaleString('fa-IR')}</p>
                    <p className="text-gray-400 text-[10px] sm:text-xs">❤️ لایک</p>
                  </div>
                )}
                {content.sourceMetadata.instagramComments !== undefined && (
                  <div className="text-center">
                    <p className="text-white font-bold text-sm sm:text-base">{content.sourceMetadata.instagramComments.toLocaleString('fa-IR')}</p>
                    <p className="text-gray-400 text-[10px] sm:text-xs">💬 کامنت</p>
                  </div>
                )}
                {content.sourceMetadata.instagramViews !== undefined && content.sourceMetadata.instagramViews > 0 && (
                  <div className="text-center">
                    <p className="text-white font-bold text-sm sm:text-base">{content.sourceMetadata.instagramViews.toLocaleString('fa-IR')}</p>
                    <p className="text-gray-400 text-[10px] sm:text-xs">👁 بازدید</p>
                  </div>
                )}
                {content.sourceMetadata.instagramSaves !== undefined && content.sourceMetadata.instagramSaves > 0 && (
                  <div className="text-center">
                    <p className="text-white font-bold text-sm sm:text-base">{content.sourceMetadata.instagramSaves.toLocaleString('fa-IR')}</p>
                    <p className="text-gray-400 text-[10px] sm:text-xs">🔖 سیو</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Products List - Touch-optimized buttons */}
          {content.products.length > 0 && (
            <div className="mt-3 sm:mt-4">
              <h3 className="text-xs sm:text-sm font-semibold mb-2">محصولات این محتوا:</h3>
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {content.products.map((product) => (
                  <button
                    key={product.productId._id}
                    onClick={() => handleProductClick(product.productId._id)}
                    className="flex items-center gap-1.5 sm:gap-2 bg-white bg-opacity-10 hover:bg-opacity-20 active:bg-opacity-30 rounded-full px-2.5 sm:px-3 py-1.5 sm:py-1 text-xs sm:text-sm transition-all touch-manipulation min-h-[44px] sm:min-h-0"
                  >
                    {product.productId.images[0] && (
                      <img
                        src={product.productId.images[0]}
                        alt={product.productId.name}
                        className="w-5 h-5 sm:w-6 sm:h-6 rounded-full object-cover flex-shrink-0"
                      />
                    )}
                    <span className="line-clamp-1">{product.productId.name}</span>
                    {showPrice && (
                      <span className="font-semibold whitespace-nowrap">
                        {product.productId.price.toLocaleString('fa-IR')} تومان
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
