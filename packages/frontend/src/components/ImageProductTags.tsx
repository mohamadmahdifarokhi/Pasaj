'use client';

import { useState, useEffect, useRef } from 'react';

import ProductTag, { ProductTagData } from './ProductTag';

/**
 * Product link with position for images
 */
interface ImageProductLink {
  productId: ProductTagData;
  position?: {
    x: number; // Percentage (0-100)
    y: number; // Percentage (0-100)
  };
}

/**
 * Props for ImageProductTags component
 */
interface ImageProductTagsProps {
  products: ImageProductLink[];
  showPrice?: boolean;
  onProductClick?: (productId: string) => void;
  containerRef?: React.RefObject<HTMLDivElement>;
}

/**
 * ImageProductTags component - displays product tags at specified coordinates
 * Requirements: 6.4 - Position tags at specified coordinates (images)
 */
export default function ImageProductTags({
  products,
  showPrice = true,
  onProductClick,
  containerRef,
}: ImageProductTagsProps) {
  const [expandedTag, setExpandedTag] = useState<string | null>(null);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  // Update container size on mount and resize
  useEffect(() => {
    if (!containerRef?.current) return;

    const updateSize = () => {
      if (containerRef.current) {
        setContainerSize({
          width: containerRef.current.offsetWidth,
          height: containerRef.current.offsetHeight,
        });
      }
    };

    updateSize();

    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
    };
  }, [containerRef]);

  // Filter products that have position data
  const positionedProducts = products.filter((product) => product.position);

  if (positionedProducts.length === 0) {
    return null;
  }

  return (
    <>
      {positionedProducts.map((product) => {
        if (!product.position) return null;

        const { x, y } = product.position;
        const isExpanded = expandedTag === product.productId._id;

        return (
          <div
            key={product.productId._id}
            className="absolute z-10"
            style={{
              left: `${x}%`,
              top: `${y}%`,
              transform: 'translate(-50%, -50%)',
            }}
          >
            {/* Hotspot indicator */}
            <button
              onClick={() => {
                if (isExpanded) {
                  onProductClick?.(product.productId._id);
                } else {
                  setExpandedTag(product.productId._id);
                }
              }}
              onMouseEnter={() => setExpandedTag(product.productId._id)}
              onMouseLeave={() => setExpandedTag(null)}
              className="relative group"
              aria-label={`مشاهده محصول ${product.productId.name}`}
            >
              {/* Pulsing dot */}
              <div className="relative">
                <div className="w-8 h-8 bg-white dark:bg-gray-800 rounded-full shadow-lg flex items-center justify-center border-2 border-blue-500 group-hover:scale-110 transition-transform">
                  <div className="w-3 h-3 bg-blue-500 rounded-full animate-pulse" />
                </div>

                {/* Ripple effect */}
                <div className="absolute inset-0 rounded-full border-2 border-blue-500 animate-ping opacity-75" />
              </div>

              {/* Expanded product tag */}
              {isExpanded && (
                <div
                  className="absolute top-full mt-2 start-1/2 transform -translate-x-1/2 animate-fade-in"
                  style={{
                    minWidth: '200px',
                  }}
                >
                  <ProductTag
                    product={product.productId}
                    showPrice={showPrice}
                    onClick={() => onProductClick?.(product.productId._id)}
                  />
                </div>
              )}
            </button>
          </div>
        );
      })}
    </>
  );
}
