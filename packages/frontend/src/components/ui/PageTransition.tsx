'use client';

import { motion, useReducedMotion } from 'motion/react';
import { type ReactNode } from 'react';

/**
 * PageTransition — subtle fade + rise applied to page content on mount,
 * giving every route a smooth, premium entrance.
 */
export default function PageTransition({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}
