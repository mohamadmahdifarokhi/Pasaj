'use client';

import { useId } from 'react';

/**
 * Pasaj brand logo.
 *
 * The mark is a stylised **arcade passage** — the literal meaning of
 * «پاساژ» (passage / shopping arcade) — drawn as two concentric portal arches
 * that give the entrance real depth, with the three dots of the Persian letter
 * «پ» beneath it. The three dots double as products on display inside the
 * passage. The signature Instagram-spectrum gradient (orange→red→magenta→
 * purple→indigo, matching `.text-gradient-insta`) ties the mark to the
 * platform's aesthetic while staying unique.
 */
interface LogoProps {
  /** Size of the square mark in pixels. Default 40. */
  size?: number;
  /** Show the «پاساژ» wordmark + PASAJ subtitle next to the mark. */
  withWordmark?: boolean;
  /** Render wordmark text in white instead of the gradient (for tight/colored headers). */
  solidText?: boolean;
  /** Extra classes for the outer wrapper. */
  className?: string;
  /** Optional accessible label. */
  title?: string;
}

export function LogoMark({ size = 40, className = '', title = 'پاساژ' }: { size?: number; className?: string; title?: string }) {
  const id = useId().replace(/:/g, '');
  const bg = `pasaj-bg-${id}`;
  const sheen = `pasaj-sheen-${id}`;
  const arch = `pasaj-arch-${id}`;
  const glow = `pasaj-glow-${id}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={title}
      className={className}
    >
      <defs>
        {/* Signature Instagram-spectrum gradient (matches .text-gradient-insta) */}
        <linearGradient id={bg} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f09433" />
          <stop offset="22%" stopColor="#e6683c" />
          <stop offset="44%" stopColor="#dc2743" />
          <stop offset="64%" stopColor="#cc2366" />
          <stop offset="82%" stopColor="#bc1888" />
          <stop offset="100%" stopColor="#4f5bd5" />
        </linearGradient>
        {/* Top sheen for a glossy app-tile finish */}
        <linearGradient id={sheen} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="46%" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.12" />
        </linearGradient>
        {/* Subtle vertical gradient on the arch strokes for depth */}
        <linearGradient id={arch} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.82" />
        </linearGradient>
        <radialGradient id={glow} cx="50%" cy="34%" r="60%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Rounded-square container (Instagram-style app tile) */}
      <rect width="100" height="100" rx="28" fill={`url(#${bg})`} />
      <rect width="100" height="100" rx="28" fill={`url(#${glow})`} />

      {/* Outer passage arch — the entrance to the «پاساژ» / arcade */}
      <path
        d="M26 70 L26 46 A24 24 0 0 1 74 46 L74 70"
        fill="none"
        stroke={`url(#${arch})`}
        strokeWidth="9.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Middle arch — adds perspective depth to the arcade */}
      <path
        d="M38 70 L38 49 A12 12 0 0 1 62 49 L62 70"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.62"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Inner arch — the vanishing point of the passage */}
      <path
        d="M47 70 L47 52 A3 3 0 0 1 53 52 L53 70"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.35"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Three dots of «پ» (and products on display) */}
      <circle cx="37" cy="82" r="4.4" fill="#ffffff" />
      <circle cx="50" cy="82" r="4.4" fill="#ffffff" />
      <circle cx="63" cy="82" r="4.4" fill="#ffffff" />

      {/* Glossy top sheen drawn last so it sits over the marks */}
      <rect width="100" height="100" rx="28" fill={`url(#${sheen})`} />
    </svg>
  );
}

export default function Logo({
  size = 40,
  withWordmark = true,
  solidText = false,
  className = '',
  title = 'پاساژ',
}: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span className="relative inline-flex shrink-0">
        {/* Soft glow */}
        <span
          aria-hidden
          className="absolute inset-0 rounded-[26%] blur-lg opacity-50"
          style={{ background: 'linear-gradient(135deg,#f09433,#dc2743,#bc1888,#4f5bd5)' }}
        />
        <span className="relative inline-flex rounded-[26%] shadow-lg shadow-fuchsia-900/30">
          <LogoMark size={size} title={title} />
        </span>
      </span>

      {withWordmark && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-black font-iransans ${solidText ? 'text-white' : 'text-gradient-insta'}`}
            style={{ fontSize: size * 0.5 }}
          >
            پاساژ
          </span>
          <span
            className="font-vazir text-fuchsia-300/70"
            style={{ fontSize: Math.max(8, size * 0.22), letterSpacing: '0.28em', marginTop: size * 0.05 }}
          >
            PASAJ
          </span>
        </span>
      )}
    </span>
  );
}
