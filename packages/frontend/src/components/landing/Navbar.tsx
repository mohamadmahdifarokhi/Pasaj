'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

import { trapFocus } from '../../lib/landing/focusTrap';
import { prefersReducedMotion } from '../../lib/landing/motion';
import { LogoMark } from '../Logo';

const navLinks = [
  { href: '#features', label: 'ویژگی‌ها' },
  { href: '#how-it-works', label: 'نحوه کار' },
  { href: '#mall', label: 'پاساژ مجازی' },
  { href: '#pricing', label: 'تعرفه‌ها' },
  { href: '#contact', label: 'تماس' },
];

/**
 * @deprecated Since the UI/UX overhaul (task 11.8 — duplicate-component audit).
 * Public top-navigation is consolidated into the single
 * {@link import('../navigation/FloatingHeader').FloatingHeader} primitive,
 * mounted once by the `(public)` route-group layout
 * (`app/(public)/layout.tsx`). This landing-specific navbar duplicates that
 * role and must not be used on new surfaces. It is retained only while the
 * landing page (`app/page.tsx`) is migrated into the `(public)` group; once the
 * landing migration lands, delete this file. Consume `FloatingHeader` instead.
 *
 * Requirements: 8.1, 12.3
 */
export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('');

  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const asideRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 30);

      // Update active section
      const sections = navLinks.map(l => l.href.substring(1));
      let current = '';
      for (const id of sections) {
        const el = document.getElementById(id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 120 && rect.bottom >= 120) {
            current = id;
            break;
          }
        }
      }
      setActiveSection(current);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Lock body scroll when sidebar is open
  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [sidebarOpen]);

  // Focus trap + focus restoration for sidebar
  useEffect(() => {
    if (!sidebarOpen) {
      // Restore focus to hamburger when closing
      hamburgerRef.current?.focus();
      return;
    }
    const container = asideRef.current;
    if (!container) return;
    return trapFocus(container);
  }, [sidebarOpen]);

  // Close sidebar on Escape
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  // Header-aware smooth scroll for hash anchors
  const handleNavClick = useCallback((e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!href.startsWith('#')) return;
    const id = href.slice(1);
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    const headerH = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-h') || '72', 10);
    const top = target.getBoundingClientRect().top + window.scrollY - headerH;
    window.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, []);

  return (
    <>
      {/* Header — outer height always equals --header-h to prevent layout shift */}
      <header
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
          scrolled
            ? 'bg-black/60 backdrop-blur-2xl border-b border-white/[0.08] shadow-[0_4px_32px_rgba(0,0,0,0.5)]'
            : 'bg-gradient-to-b from-black/40 to-transparent backdrop-blur-sm border-b border-transparent'
        }`}
        style={{ height: 'var(--header-h, 72px)' }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full">
          <div className={`flex items-center justify-between h-full transition-all duration-300 ${scrolled ? 'py-1' : 'py-0'}`}>

            {/* Logo */}
            <a href="/" className="flex items-center gap-3 group shrink-0 z-10">
              <div className="relative">
                {/* Glow */}
                <div className="absolute inset-0 bg-gradient-to-br from-indigo-500 via-fuchsia-500 to-pink-500 rounded-2xl blur-xl opacity-40 group-hover:opacity-70 transition-opacity duration-500" />
                {/* Container */}
                <div className="relative w-10 h-10 lg:w-11 lg:h-11 transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3">
                  <LogoMark size={44} className="w-full h-full" />
                </div>
              </div>
              <div className="flex flex-col leading-none">
                <span className="text-lg lg:text-xl font-black text-white font-iransans">
                  پاساژ
                </span>
                <span className="text-[9px] lg:text-[10px] text-fuchsia-400/70 font-vazir tracking-[3px] mt-0.5">
                  PASAJ
                </span>
              </div>
            </a>

            {/* Desktop Nav - Pill */}
            <nav className="hidden lg:flex items-center gap-0.5 bg-white/[0.04] border border-white/[0.08] rounded-full px-1.5 py-1.5 backdrop-blur-md shadow-inner">
              {navLinks.map((link) => {
                const id = link.href.substring(1);
                const isActive = activeSection === id;
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={(e) => handleNavClick(e, link.href)}
                    className={`relative px-4 py-2 rounded-full text-sm font-vazir transition-all duration-300 ${
                      isActive
                        ? 'text-white bg-gradient-to-r from-sky-500/30 to-blue-600/30 shadow-inner'
                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {isActive && (
                      <span className="absolute inset-0 rounded-full bg-gradient-to-r from-sky-500/20 to-blue-600/20 -z-0" />
                    )}
                    <span className="relative">{link.label}</span>
                  </a>
                );
              })}
            </nav>

            {/* Right side: CTAs and mobile menu trigger */}
            <div className="flex items-center gap-2 sm:gap-3 z-10">
              {/* Login - hidden on mobile */}
              <a
                href="/login"
                className="hidden sm:inline-flex items-center text-gray-300 hover:text-white transition-colors duration-200 text-sm font-vazir px-3 py-2"
              >
                ورود
              </a>

              {/* Register CTA */}
              <a
                href="/register"
                className="group relative inline-flex items-center gap-1.5 bg-gradient-to-r from-sky-500 to-blue-600 hover:shadow-lg hover:shadow-sky-500/40 text-white px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold font-iransans transition-all duration-300 overflow-hidden"
              >
                <span className="absolute inset-0 bg-gradient-to-r from-sky-400 to-blue-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <span className="relative">شروع رایگان</span>
                <svg className="relative w-3.5 h-3.5 sm:w-4 sm:h-4 rtl:rotate-180 group-hover:-translate-x-0.5 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </a>

              {/* Hamburger - mobile/tablet only (lg screens use the pill nav above) */}
              <button
                ref={hamburgerRef}
                onClick={() => setSidebarOpen(true)}
                className="relative w-10 h-10 lg:hidden flex items-center justify-center text-white rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 transition-colors group"
                aria-label="باز کردن منو"
                aria-expanded={sidebarOpen}
                aria-controls="mobile-nav"
              >
                <span className="sr-only">باز کردن منو</span>
                <div className="space-y-1.5">
                  <span className="block w-5 h-0.5 bg-white/90 rounded-full group-hover:bg-sky-400 transition-colors" />
                  <span className="block w-5 h-0.5 bg-white/90 rounded-full group-hover:bg-sky-400 transition-colors" />
                  <span className="block w-3 h-0.5 bg-white/90 rounded-full me-auto group-hover:bg-sky-400 transition-colors" />
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom progress line - shows scroll progress */}
        <ScrollProgress />
      </header>

      {/* Sidebar Overlay */}
      {sidebarOpen && (
      <div
        className="fixed inset-0 z-[60]"
        aria-hidden={!sidebarOpen}
      >
        {/* Backdrop */}
        <div
          className="absolute inset-0 bg-black/70 backdrop-blur-md"
          onClick={() => setSidebarOpen(false)}
        />

        {/* Sidebar Panel */}
        <aside
          ref={asideRef}
          id="mobile-nav"
          className="absolute top-0 end-0 bottom-0 w-full max-w-sm bg-gradient-to-b from-gray-950 via-gray-950 to-black border-s border-white/10 shadow-2xl flex flex-col"
          dir="rtl"
        >
          {/* Sidebar Header */}
          <div className="flex items-center justify-between p-5 border-b border-white/10 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10">
                <LogoMark size={40} className="w-full h-full" />
              </div>
              <div>
                <div className="text-lg font-black text-white font-iransans leading-none">پاساژ</div>
                <div className="text-[10px] text-fuchsia-400/70 font-vazir tracking-[3px] mt-1">PASAJ</div>
              </div>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="w-9 h-9 flex items-center justify-center rounded-lg bg-white/5 border border-white/10 text-gray-300 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="بستن منو"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Sidebar Nav */}
          <nav className="flex-1 overflow-y-auto p-4 space-y-1.5">
            {navLinks.map((link, index) => {
              const id = link.href.substring(1);
              const isActive = activeSection === id;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => { handleNavClick(e, link.href); setSidebarOpen(false); }}
                  className={`flex items-center justify-between px-4 py-3.5 rounded-xl text-base font-vazir transition-all duration-300 group ${
                    isActive
                      ? 'bg-gradient-to-l from-sky-500/20 to-blue-600/20 text-white border border-sky-500/30'
                      : 'bg-white/[0.02] border border-transparent text-gray-300 hover:bg-white/[0.06] hover:text-white hover:border-white/10'
                  }`}
                  style={{
                    animationDelay: `${index * 60}ms`,
                    animation: sidebarOpen ? 'fade-in-up 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards' : 'none',
                    opacity: sidebarOpen ? undefined : 0,
                  }}
                >
                  <span className="flex items-center gap-3">
                    <span className={`w-1.5 h-1.5 rounded-full transition-colors ${
                      isActive ? 'bg-sky-400' : 'bg-gray-600 group-hover:bg-gray-400'
                    }`} />
                    {link.label}
                  </span>
                  <svg className="w-4 h-4 text-gray-600 rtl:rotate-180 group-hover:text-gray-400 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </a>
              );
            })}

            {/* Section divider */}
            <div className="h-px bg-white/10 my-4" />

            {/* Quick links */}
            <p className="px-4 text-[10px] uppercase tracking-[2px] text-gray-500 font-vazir font-bold mb-2">
              لینک‌های سریع
            </p>
            {[
              { href: '/dashboard', label: 'داشبورد', icon: '📊' },
              { href: '/admin', label: 'پنل مدیریت', icon: '⚙️' },
            ].map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setSidebarOpen(false)}
                className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-vazir text-gray-400 hover:text-white hover:bg-white/5 transition-all duration-200"
              >
                <span className="text-base">{link.icon}</span>
                <span>{link.label}</span>
              </a>
            ))}
          </nav>

          {/* Sidebar Footer */}
          <div className="p-4 border-t border-white/10 space-y-3 shrink-0">
            <a
              href="/login"
              onClick={() => setSidebarOpen(false)}
              className="block w-full text-center py-3 rounded-xl bg-white/5 border border-white/10 text-white text-sm font-vazir hover:bg-white/10 transition-colors"
            >
              ورود به حساب
            </a>
            <a
              href="/register"
              onClick={() => setSidebarOpen(false)}
              className="block w-full text-center py-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-sm font-bold font-iransans shadow-lg shadow-sky-500/30 hover:shadow-sky-500/50 transition-shadow"
            >
              شروع رایگان
            </a>

            {/* Social */}
            <div className="flex items-center justify-center gap-2 pt-2">
              {[
                { label: 'اینستاگرام', icon: 'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z' },
                { label: 'تلگرام', icon: 'M11.944 0A12 12 0 000 12a12 12 0 0012 12 12 12 0 0012-12A12 12 0 0012 0a12 12 0 00-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 01.171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z' },
                { label: 'توییتر', icon: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z' },
              ].map((s) => (
                <a
                  key={s.label}
                  href="#"
                  className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
                  aria-label={s.label}
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d={s.icon} />
                  </svg>
                </a>
              ))}
            </div>

            <p className="text-center text-[10px] text-gray-600 font-vazir pt-1">
              ساخته شده با ❤️ در ایران
            </p>
          </div>
        </aside>
      </div>
      )}
    </>
  );
}

/**
 * Page scroll progress indicator (thin line at the bottom of the header)
 */
function ScrollProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      const current = window.scrollY;
      setProgress(total > 0 ? (current / total) * 100 : 0);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="absolute bottom-0 inset-x-0 h-px bg-white/[0.05]">
      <div
        className="h-full bg-gradient-to-r from-sky-400 via-blue-500 to-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.6)] transition-[width] duration-150"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}
