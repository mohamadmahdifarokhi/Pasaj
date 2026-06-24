'use client';

import { type ReactNode } from 'react';

import { cn } from '../../lib/utils';

/**
 * AnimatedGradientText — flowing multi-color gradient text (Magic UI pattern).
 */
export default function AnimatedGradientText({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-block bg-[length:300%_100%] bg-clip-text text-transparent animate-gradient-shift',
        'bg-[linear-gradient(90deg,#f09433,#dc2743,#cc2366,#bc1888,#962fbf,#4f5bd5,#f09433)]',
        className,
      )}
    >
      {children}
    </span>
  );
}
