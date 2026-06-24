'use client';

import { useState, useEffect, useRef } from 'react';

import ProductTag, { ProductTagData } from './ProductTag';

/**
 * Product link with timestamp for videos
 */
interface VideoProductLink {
  productId: ProductTagData;
  timestamp?: number;
}

/**
 * Props for VideoProductTags component
 */
interface VideoProductTagsProps {
  products: VideoProductLink[];
  videoRef: React.RefObject<HTMLVideoElement>;
  showPrice?: boolean;
  onProductClick?: (productId: string) => void;
}

/**
 * VideoProductTags component - displays product tags at specified timestamps
 * Requirements: 6.4 - Position tags at specified timestamps (videos)
 */
export default function VideoProductTags({
  products,
  videoRef,
  showPrice = true,
  onProductClick,
}: VideoProductTagsProps) {
  const [currentTime, setCurrentTime] = useState(0);
  const [visibleProducts, setVisibleProducts] = useState<VideoProductLink[]>([]);
  const timeUpdateRef = useRef<number>();

  // Time window for showing products (in seconds)
  const VISIBILITY_WINDOW = 5;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => {
      const time = video.currentTime;
      setCurrentTime(time);

      // Find products that should be visible at current time
      const visible = products.filter((product) => {
        if (!product.timestamp) return false;

        // Show product if current time is within the visibility window
        return (
          time >= product.timestamp &&
          time < product.timestamp + VISIBILITY_WINDOW
        );
      });

      setVisibleProducts(visible);
    };

    // Use requestAnimationFrame for smooth updates
    const updateLoop = () => {
      handleTimeUpdate();
      timeUpdateRef.current = requestAnimationFrame(updateLoop);
    };

    // Start update loop when video plays
    const handlePlay = () => {
      timeUpdateRef.current = requestAnimationFrame(updateLoop);
    };

    // Stop update loop when video pauses
    const handlePause = () => {
      if (timeUpdateRef.current) {
        cancelAnimationFrame(timeUpdateRef.current);
      }
    };

    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('seeked', handleTimeUpdate);

    // Initial check
    handleTimeUpdate();

    return () => {
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('seeked', handleTimeUpdate);
      if (timeUpdateRef.current) {
        cancelAnimationFrame(timeUpdateRef.current);
      }
    };
  }, [products, videoRef]);

  if (visibleProducts.length === 0) {
    return null;
  }

  return (
    <div className="absolute bottom-20 start-4 end-4 z-10 flex flex-col gap-2 items-start">
      {visibleProducts.map((product, index) => (
        <div
          key={`${product.productId._id}-${product.timestamp}`}
          className="animate-fade-in"
          style={{
            animationDelay: `${index * 100}ms`,
          }}
        >
          <ProductTag
            product={product.productId}
            showPrice={showPrice}
            onClick={() => onProductClick?.(product.productId._id)}
          />
        </div>
      ))}
    </div>
  );
}
