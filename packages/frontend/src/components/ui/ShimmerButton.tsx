'use client';

import { motion } from 'motion/react';
import { type ReactNode } from 'react';

import { cn } from '../../lib/utils';

/**
 * ShimmerButton — gradient pill button with an animated light sweep and a
 * spring tap/hover (Magic UI shimmer-button pattern, Instagram palette).
 */
export default function ShimmerButton({
  children,
  className,
  onClick,
  type = 'button',
  disabled,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
}) {
  return (
    <motion.button
      type={type}
      onClick={onClick}
      disabled={disabled}
      whileHover={{ scale: disabled ? 1 : 1.03 }}
      whileTap={{ scale: disabled ? 1 : 0.97 }}
      transition={{ type: 'spring', stiffness: 400, damping: 17 }}
      className={cn(
        'group relative inline-flex items-center justify-center overflow-hidden rounded-xl px-6 py-3 font-iransans font-bold text-white shadow-lg shadow-pink-500/30 disabled:opacity-50 disabled:cursor-not-allowed',
        'bg-[length:200%_100%] bg-gradient-to-r from-[#f09433] via-[#dc2743] to-[#bc1888]',
        className,
      )}
    >
      {/* light sweep */}
      <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
      <span className="relative z-10 flex items-center gap-2">{children}</span>
    </motion.button>
  );
}
