'use client';

import { useState } from 'react';

/**
 * Product information for display in tags
 */
export interface ProductTagData {
  _id: string;
  name: string;
  price: number;
  currency: 'IRR' | 'USD';
  images: string[];
}

/**
 * Props for ProductTag component
 */
interface ProductTagProps {
  product: ProductTagData;
  showPrice?: boolean;
  onClick?: () => void;
  className?: string;
}

/**
 * ProductTag component - displays a clickable product tag
 * Requirements: 6.4 - Display clickable product tags on content items
 */
export default function ProductTag({
  product,
  showPrice = true,
  onClick,
  className = '',
}: ProductTagProps) {
  const [imageError, setImageError] = useState(false);

  const formatPrice = (price: number, currency: string) => {
    if (currency === 'IRR') {
      return `${price.toLocaleString('fa-IR')} تومان`;
    }
    return `$${price.toLocaleString('en-US')}`;
  };

  return (
    <button
      onClick={onClick}
      className={`
        flex items-center gap-2 bg-white dark:bg-gray-800
        rounded-full px-3 py-2 shadow-lg hover:shadow-xl
        transition-all duration-200 hover:scale-105
        border border-gray-200 dark:border-gray-700
        ${className}
      `}
      aria-label={`مشاهده محصول ${product.name}`}
    >
      {/* Product Image */}
      {product.images[0] && !imageError && (
        <img
          src={product.images[0]}
          alt={product.name}
          className="w-8 h-8 rounded-full object-cover"
          onError={() => setImageError(true)}
        />
      )}

      {/* Product Info */}
      <div className="flex flex-col items-start text-right">
        <span className="text-sm font-semibold text-gray-900 dark:text-white line-clamp-1">
          {product.name}
        </span>
        {showPrice && (
          <span className="text-xs text-gray-600 dark:text-gray-400">
            {formatPrice(product.price, product.currency)}
          </span>
        )}
      </div>

      {/* Arrow Icon */}
      <svg
        className="w-4 h-4 text-gray-500 dark:text-gray-400"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M15 19l-7-7 7-7"
        />
      </svg>
    </button>
  );
}
