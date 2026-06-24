'use client';

import { useInView, useMotionValue, useSpring } from 'motion/react';
import { useEffect, useRef } from 'react';

/**
 * NumberTicker — animates a number from 0 to value when it scrolls into view,
 * formatted with Persian digits (Magic UI number-ticker pattern).
 */
export default function NumberTicker({
  value,
  className,
  suffix = '',
}: {
  value: number;
  className?: string;
  suffix?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '0px' });
  const motionValue = useMotionValue(0);
  const spring = useSpring(motionValue, { damping: 30, stiffness: 100 });

  useEffect(() => {
    if (inView) motionValue.set(value);
  }, [inView, value, motionValue]);

  useEffect(() => {
    return spring.on('change', (latest) => {
      if (ref.current) {
        ref.current.textContent =
          Math.round(latest).toLocaleString('fa-IR') + suffix;
      }
    });
  }, [spring, suffix]);

  return <span ref={ref} className={className}>۰{suffix}</span>;
}
