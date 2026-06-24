'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

import { LogoMark } from './Logo';

/**
 * InstaNav — Instagram-style primary navigation.
 *
 *   • Mobile  (< lg): a fixed BOTTOM tab bar, exactly like the Instagram app.
 *   • Desktop (≥ lg): a fixed VERTICAL rail pinned to the right edge (the site
 *                     is RTL, so "start" is the right side — matching where
 *                     Instagram puts its sidebar relative to reading order).
 *
 * The rail collapses to icons on lg and expands with labels on xl, mirroring
 * Instagram's responsive sidebar behaviour.
 *
 * @deprecated Since the UI/UX overhaul (task 11.8 — duplicate-component audit).
 * Public top-navigation is consolidated into the single
 * {@link import('./navigation/FloatingHeader').FloatingHeader} primitive,
 * mounted once by the `(public)` route-group layout
 * (`app/(public)/layout.tsx`). This Instagram-style rail/tab-bar duplicates the
 * public-navigation role and must not be used on new surfaces. It is retained
 * only while the landing (`app/page.tsx`) and storefront (`app/[username]`)
 * pages are migrated into the `(public)` group; once migrated, delete this
 * file. Consume `FloatingHeader` instead.
 *
 * Requirements: 8.1, 12.3
 */

type IconProps = { className?: string; active?: boolean };

const HomeIcon = ({ className, active }: IconProps) => (
  <svg className={className} viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l9-9 9 9M5 10v10a1 1 0 001 1h4v-6h4v6h4a1 1 0 001-1V10" />
  </svg>
);

const SearchIcon = ({ className }: IconProps) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
  </svg>
);

const CompassIcon = ({ className, active }: IconProps) => (
  <svg className={className} viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M16.24 7.76l-2.12 6.36-6.36 2.12 2.12-6.36 6.36-2.12z" />
  </svg>
);

const DashIcon = ({ className, active }: IconProps) => (
  <svg className={className} viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 5a1 1 0 011-1h5v7H4V5zm0 9h6v6H5a1 1 0 01-1-1v-5zm10-10h5a1 1 0 011 1v5h-6V4zm0 9h6v6a1 1 0 01-1 1h-5v-7z" />
  </svg>
);

const LoginIcon = ({ className }: IconProps) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
  </svg>
);

interface NavItem {
  label: string;
  href?: string;
  /** Optional custom action instead of navigation (e.g. focus search). */
  action?: () => void;
  icon: (p: IconProps) => JSX.Element;
  /** Active when the pathname exactly matches href. */
  match?: (pathname: string) => boolean;
}

/** Scrolls to the explore search field and focuses it. */
function focusSearch() {
  if (typeof document === 'undefined') return;
  document.getElementById('explore')?.scrollIntoView({ behavior: 'smooth' });
  // The search input is the first text input inside the explore section.
  setTimeout(() => {
    const input = document.querySelector<HTMLInputElement>('#explore input[type="text"]');
    input?.focus();
  }, 350);
}

export default function InstaNav() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', h, { passive: true });
    h();
    return () => window.removeEventListener('scroll', h);
  }, []);

  const items: NavItem[] = [
    { label: 'خانه', href: '/', icon: HomeIcon, match: (p) => p === '/' },
    { label: 'جستجو', action: focusSearch, icon: SearchIcon },
    { label: 'کشف', action: () => document.getElementById('explore')?.scrollIntoView({ behavior: 'smooth' }), icon: CompassIcon },
    { label: 'داشبورد', href: '/dashboard', icon: DashIcon, match: (p) => p.startsWith('/dashboard') },
    { label: 'ورود', href: '/login', icon: LoginIcon, match: (p) => p.startsWith('/login') },
  ];

  const isActive = (it: NavItem) => (it.match ? it.match(pathname) : false);

  return (
    <>
      {/* ════════════════ DESKTOP — right-side vertical rail (RTL), Instagram-style ════════════════
          FIXED position so it stays pinned to the right while the page scrolls,
          exactly like Instagram. The content area uses `lg:me-[245px]` to leave
          room for it. */}
      <aside
        className="hidden lg:flex fixed top-4 bottom-4 right-4 left-auto z-40 flex-col items-stretch
                   w-[240px] rounded-3xl px-3 py-6 overflow-hidden
                   bg-gradient-to-b from-white/[0.12] via-white/[0.05] to-white/[0.02]
                   backdrop-blur-2xl border border-white/15
                   shadow-[0_8px_40px_rgba(0,0,0,0.45)] ring-1 ring-white/5"
        dir="rtl"
        aria-label="ناوبری اصلی"
      >
        {/* Cool ambient glow accents behind the glass */}
        <div className="pointer-events-none absolute -top-16 -right-10 w-48 h-48 rounded-full bg-fuchsia-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-10 w-48 h-48 rounded-full bg-sky-500/20 blur-3xl" />

        {/* Brand */}
        <Link href="/" className="relative flex items-center justify-center gap-3 px-3 mb-6 mt-1 group">
          <div className="w-10 h-10 flex-none group-hover:scale-110 group-hover:rotate-3 transition-transform">
            <LogoMark size={40} className="w-full h-full" />
          </div>
          <span className="font-black text-2xl font-iransans text-gradient-insta">پاساژ</span>
        </Link>

        {/* Buttons centered vertically within the rail */}
        <nav className="relative flex flex-col gap-2 flex-1 justify-center">
          {items.map((it) => {
            const active = isActive(it);
            const content = (
              <span
                className={`flex items-center justify-center gap-3 rounded-2xl px-3 py-3 transition-colors group w-full
                  ${active ? 'text-white bg-white/[0.15] ring-1 ring-white/10' : 'text-gray-100 hover:bg-white/[0.08]'}`}
              >
                <it.icon className="w-6 h-6 flex-none group-hover:scale-110 transition-transform" active={active} />
                <span className={`text-base font-vazir ${active ? 'font-bold' : ''}`}>{it.label}</span>
              </span>
            );
            return it.href ? (
              <Link key={it.label} href={it.href} title={it.label} aria-label={it.label} className="block w-full">
                {content}
              </Link>
            ) : (
              <button key={it.label} onClick={it.action} title={it.label} aria-label={it.label} className="block w-full">
                {content}
              </button>
            );
          })}
        </nav>

        {/* Register CTA at the bottom of the rail */}
        <Link
          href="/register"
          className="relative mt-2 flex items-center justify-center gap-2 rounded-2xl btn-insta text-white
                     font-bold font-vazir shadow-lg px-3 py-3"
          title="ثبت‌نام"
        >
          <span>ثبت‌نام رایگان</span>
        </Link>
      </aside>

      {/* ════════════════ MOBILE — bottom tab bar ════════════════ */}
      <nav
        className={`lg:hidden fixed bottom-0 inset-x-0 z-40 flex items-center justify-around
                    bg-[#0a0a12]/95 backdrop-blur-xl border-t border-white/[0.08] transition-shadow
                    ${scrolled ? 'shadow-[0_-4px_24px_rgba(0,0,0,0.4)]' : ''}`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        dir="rtl"
        aria-label="ناوبری اصلی"
      >
        {/* top rainbow hairline */}
        <div className="absolute top-0 inset-x-0 h-0.5 bg-insta-gradient-tr" />

        {items.map((it) => {
          const active = isActive(it);
          const inner = (
            <span className="flex flex-col items-center justify-center gap-0.5">
              <it.icon
                className={`w-6 h-6 transition-transform ${active ? 'scale-110 text-white' : 'text-gray-400'}`}
                active={active}
              />
              <span className={`text-[10px] font-vazir ${active ? 'text-white font-bold' : 'text-gray-500'}`}>
                {it.label}
              </span>
            </span>
          );
          return it.href ? (
            <Link
              key={it.label}
              href={it.href}
              aria-label={it.label}
              className="flex-1 flex items-center justify-center h-14 active:scale-95 transition-transform"
            >
              {inner}
            </Link>
          ) : (
            <button
              key={it.label}
              onClick={it.action}
              aria-label={it.label}
              className="flex-1 flex items-center justify-center h-14 active:scale-95 transition-transform"
            >
              {inner}
            </button>
          );
        })}
      </nav>
    </>
  );
}
