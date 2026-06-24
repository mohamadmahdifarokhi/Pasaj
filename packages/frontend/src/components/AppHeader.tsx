'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { LogoMark } from './Logo';

/**
 * AppHeader — a clean, web-app style sticky top bar for public surfaces.
 *
 * Shows the brand on the inline-start and the login / signup actions on the
 * inline-end. No sidebar, no footer — just the minimal chrome needed to reach
 * authentication.
 */
export default function AppHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      dir="rtl"
      className={`sticky top-0 z-40 transition-colors duration-300 ${
        scrolled
          ? 'bg-[#0a0a12]/90 backdrop-blur-xl border-b border-white/[0.08]'
          : 'bg-transparent border-b border-transparent'
      }`}
    >
      <div className="h-0.5 w-full bg-insta-gradient-tr" />

      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5 flex-none group">
          <div className="w-9 h-9 flex-none group-hover:scale-110 group-hover:rotate-3 transition-transform duration-300">
            <LogoMark size={36} className="w-full h-full" />
          </div>
          <span className="font-black text-xl font-iransans tracking-tight text-gradient-insta">
            پاساژ
          </span>
        </Link>

        {/* Actions */}
        <div className="flex items-center gap-2 flex-none">
          <Link
            href="/login"
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-vazir transition-colors"
          >
            ورود
          </Link>
          <Link
            href="/register"
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl btn-insta text-white text-sm font-vazir font-bold shadow-lg"
          >
            ثبت‌نام رایگان
          </Link>
        </div>
      </div>
    </header>
  );
}
