'use client';

import { cn } from '../../lib/utils';

/**
 * Aurora — flat dark backdrop.
 * The previous animated colorful gradient has been removed in favour of a
 * solid, Instagram-style dark background (no color). Sits behind page content.
 */
export default function Aurora({ className }: { className?: string }) {
  return (
    <div
      className={cn('pointer-events-none absolute inset-0 bg-[#0a0a12]', className)}
      aria-hidden
    />
  );
}
