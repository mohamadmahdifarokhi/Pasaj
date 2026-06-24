'use client';

import { LogoMark } from './Logo';

export interface BrandLoaderProps {
  /** Optional caption shown under the mark. */
  label?: string;
  /** Logo size in px. Default 56. */
  size?: number;
  /** Fill the parent (min-h-screen) vs. inline. Default true. */
  fullscreen?: boolean;
  /** Extra classes. */
  className?: string;
}

/**
 * BrandLoader — the canonical Pasaj loading indicator.
 *
 * A pulsing brand logo inside a slowly-rotating Instagram-gradient ring, with
 * an orbiting dot and a soft glow. Used for full-page loads and section
 * placeholders so every loading state feels on-brand and consistent.
 */
export default function BrandLoader({
  label = 'در حال بارگذاری...',
  size = 56,
  fullscreen = true,
  className = '',
}: BrandLoaderProps) {
  const ring = size + 28;

  return (
    <div
      className={`flex flex-col items-center justify-center ${
        fullscreen ? 'min-h-screen' : 'py-16'
      } ${className}`}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      {/* Frosted glass card holding the loader */}
      <div className="relative flex flex-col items-center gap-4 rounded-3xl border border-white/10 bg-white/[0.04] px-10 py-8 shadow-[0_8px_40px_rgba(0,0,0,0.45)] backdrop-blur-2xl">
        <div className="relative flex items-center justify-center" style={{ width: ring, height: ring }}>
          {/* Soft neutral glow */}
          <span
            aria-hidden
            className="absolute inset-0 rounded-full blur-2xl opacity-30 animate-glow-pulse bg-white/20"
          />

          {/* Rotating ring (monochrome) */}
          <span
            aria-hidden
            className="absolute inset-0 rounded-full animate-spin-slow"
            style={{
              background: 'conic-gradient(from 0deg, rgba(255,255,255,0) 0deg, rgba(255,255,255,0.15) 200deg, rgba(255,255,255,0.85) 340deg, #ffffff 360deg)',
              WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px))',
              mask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px))',
            }}
          />

          {/* Orbiting dot */}
          <span aria-hidden className="absolute inset-0 animate-spin-slow">
            <span className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]" />
          </span>

          {/* Pulsing brand mark */}
          <span className="relative animate-pulse-soft">
            <LogoMark size={size} />
          </span>
        </div>

        {label && (
          <p className="relative text-sm font-vazir text-white/70">{label}</p>
        )}
      </div>
    </div>
  );
}
