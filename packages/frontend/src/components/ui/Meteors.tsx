'use client';

import { useEffect, useState } from 'react';

import { cn } from '../../lib/utils';

interface MeteorStyle {
  top: string;
  left: string;
  animationDelay: string;
  animationDuration: string;
}

/**
 * Meteors — shooting-star streaks across a section (Aceternity-style).
 *
 * The random positions are generated on the client only (after mount) to
 * avoid SSR/CSR hydration mismatches — Math.random() would otherwise produce
 * different values on the server and the client.
 */
export default function Meteors({ number = 18, className }: { number?: number; className?: string }) {
  const [styles, setStyles] = useState<MeteorStyle[]>([]);

  useEffect(() => {
    setStyles(
      Array.from({ length: number }, () => ({
        top: `${Math.floor(Math.random() * 100)}%`,
        left: `${Math.floor(Math.random() * 100)}%`,
        animationDelay: `${(Math.random() * 5).toFixed(2)}s`,
        animationDuration: `${(3 + Math.random() * 5).toFixed(2)}s`,
      })),
    );
  }, [number]);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {styles.map((style, idx) => (
        <span
          key={idx}
          className={cn(
            'absolute start-1/2 top-1/2 h-0.5 w-0.5 rounded-full bg-pink-300 shadow-[0_0_0_1px_#ffffff10] rotate-[215deg] animate-meteor',
            'before:absolute before:top-1/2 before:h-px before:w-[60px] before:-translate-y-1/2 before:bg-gradient-to-r before:from-pink-400 before:to-transparent before:content-[""]',
            className,
          )}
          style={style}
        />
      ))}
    </div>
  );
}
