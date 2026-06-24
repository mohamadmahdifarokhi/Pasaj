'use client';

import { motion } from 'motion/react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { MagneticButton } from './ui';

/**
 * TopBar — sticky navbar for the landing/explore page.
 * Shows: Logo + site name | search icon | login button
 * Instagram-inspired colorful gradient styling with premium motion.
 *
 * @deprecated Since the UI/UX overhaul (task 11.8 — duplicate-component audit).
 * Public top-navigation is consolidated into the single
 * {@link import('./navigation/FloatingHeader').FloatingHeader} primitive,
 * mounted once by the `(public)` route-group layout
 * (`app/(public)/layout.tsx`). This mobile/landing top bar duplicates that
 * role. It is retained only while the landing page (`app/page.tsx`) still
 * renders the legacy `InstaNav` + `TopBar` pair; migrate the landing page into
 * the `(public)` group and delete this file. Consume `FloatingHeader` instead.
 *
 * Requirements: 8.1, 12.3
 */
export default function TopBar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', h, { passive: true });
    return () => window.removeEventListener('scroll', h);
  }, []);

  return (
    <motion.header
      initial={{ y: -60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${
        scrolled
          ? 'bg-[#0a0a12]/90 backdrop-blur-xl border-b border-white/[0.08] shadow-lg shadow-purple-900/10'
          : 'bg-transparent'
      }`}
      dir="rtl"
    >
      {/* Top rainbow hairline */}
      <div className="h-0.5 w-full bg-insta-gradient-tr" />

      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">

        {/* ── Logo + name ── */}
        <Link href="/" className="flex items-center gap-2.5 flex-none group">
          {/* Logo mark with Instagram gradient */}
          <div className="w-9 h-9 rounded-2xl bg-insta-gradient-tr flex items-center justify-center shadow-glow-pink group-hover:scale-110 group-hover:rotate-3 transition-all duration-300">
            <svg className="text-white" viewBox="0 0 24 24" fill="currentColor" style={{ width: 18, height: 18 }}>
              <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 3c1.93 0 3.5 1.57 3.5 3.5S13.93 13 12 13s-3.5-1.57-3.5-3.5S10.07 6 12 6zm7 13H5v-.23c0-.62.28-1.2.76-1.58C7.47 15.82 9.64 15 12 15s4.53.82 6.24 2.19c.48.38.76.97.76 1.58V19z" />
            </svg>
          </div>
          <span className="font-black text-xl font-iransans tracking-tight text-gradient-insta">پاساژ</span>
        </Link>

        {/* ── Centre: tagline (hidden on small screens) ── */}
        <p className="hidden sm:block text-xs font-vazir flex-1 text-center">
          <span className="text-gradient-aurora font-bold">بازار آنلاین محتوا و محصول</span>
        </p>

        {/* ── Right: actions ── */}
        <div className="flex items-center gap-2 flex-none">
          {/* Search icon */}
          <button
            className="w-9 h-9 flex items-center justify-center rounded-xl text-gray-300 hover:text-white hover:bg-gradient-to-br hover:from-pink-500/30 hover:to-purple-500/30 transition-all"
            aria-label="جستجو"
            onClick={() => {
              document.getElementById('explore')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </button>

          {/* Login */}
          <Link
            href="/login"
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-vazir transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
            </svg>
            ورود
          </Link>

          {/* Register — magnetic gradient button */}
          <MagneticButton className="hidden sm:block">
            <Link
              href="/register"
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl btn-insta text-white text-sm font-vazir font-bold shadow-lg"
            >
              ثبت‌نام
            </Link>
          </MagneticButton>
        </div>
      </div>
    </motion.header>
  );
}
