'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';

import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useScrollLock } from '../../hooks/useScrollLock';
import { cn } from '../../lib/utils';
import { LogoMark } from '../Logo';
import { Icon } from '../ui/Icon';

/**
 * Scroll-state predicate threshold constants. The condensed state engages once
 * the page is scrolled past 24px and only reverts to expanded once scroll drops
 * back below 20px — a symmetric 4px hysteresis buffer that prevents the header
 * from flickering when the user hovers right around the boundary.
 */
const CONDENSE_ABOVE = 24;
const REVERT_BELOW = 20;

/**
 * Pure scroll-state predicate for the FloatingHeader.
 *
 * Given the *previous* condensed state and the current `scrollY`, returns the
 * next condensed state applying a 4px hysteresis buffer:
 *
 * - From **expanded** (`prevCondensed === false`): condense only when
 *   `scrollY > 24`.
 * - From **condensed** (`prevCondensed === true`): revert to expanded only when
 *   `scrollY < 20`; otherwise stay condensed.
 *
 * This means: condensed iff `scrollY > 24`, with the boundary "sticky" between
 * 20 and 24 so small jitters never toggle the state. Exported so the predicate
 * can be exercised directly by Property 8 (`FloatingHeader.scroll.property.test`).
 *
 * Requirements: 8.2
 */
export function computeCondensed(prevCondensed: boolean, scrollY: number): boolean {
  if (prevCondensed) {
    // Stay condensed until we drop strictly below the revert threshold.
    return scrollY >= REVERT_BELOW;
  }
  // Expanded → condense only once we pass the upper threshold.
  return scrollY > CONDENSE_ABOVE;
}

/**
 * Smooth-scrolls to an in-page anchor, offsetting by the live header height so
 * the target is not hidden behind the floating header. The offset reads the
 * `--header-h` CSS custom property, which the responsive `@media` rule shrinks
 * on mobile, so the offset is correct at every breakpoint.
 *
 * Honors `prefers-reduced-motion` by snapping instead of animating.
 *
 * Requirements: 8.7
 */
export function scrollToAnchor(hash: string): void {
  if (typeof document === 'undefined') return;
  if (!hash || !hash.startsWith('#') || hash.length < 2) return;

  const el = document.querySelector(hash);
  if (!el) return;

  const headerHeight =
    parseInt(
      getComputedStyle(document.documentElement).getPropertyValue('--header-h'),
      10,
    ) || 72;

  const top =
    el.getBoundingClientRect().top + window.scrollY - headerHeight - 8;

  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  window.scrollTo({ top, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
}

export interface NavLink {
  /** Persian label shown to the user. */
  label: string;
  /** Internal route or in-page anchor (`#section`). */
  href: string;
}

/**
 * Default primary navigation for the Public_Surfaces. Persian labels, internal
 * routes only. Callers may override via the `links` prop.
 */
const DEFAULT_LINKS: NavLink[] = [
  { label: 'خانه', href: '/' },
  { label: 'فروشگاه‌ها', href: '/products' },
  { label: 'قیمت‌گذاری', href: '/pricing' },
  { label: 'راهنما', href: '/help' },
  { label: 'تماس', href: '/contact' },
];

export interface FloatingHeaderProps {
  /** Optional active-route override. Defaults to usePathname(). */
  activeHref?: string;
  /** Optional navigation links override. Defaults to the platform public nav. */
  links?: NavLink[];
}

/**
 * `FloatingHeader` — the single top-navigation chrome for every Public_Surface
 * (Landing, Storefront, Marketplace, Info pages, Auth). The Dashboard renders
 * `DashboardShell` instead; the App Router route-group split guarantees the two
 * never coexist (Requirement 8.5/8.6).
 *
 * Behavior:
 * - Edge-spaced `top-md inset-x-md`, `rounded-2xl`, translucent `bg-surface-1/70`
 *   with `backdrop-blur-md`.
 * - Two scroll states (expanded / condensed) selected by `computeCondensed`
 *   with a 4px hysteresis buffer; the transition runs over `--motion-base` with
 *   `--ease-soft`.
 * - Active route gets a 2px brand underline (the non-color cue) plus
 *   `aria-current="page"`.
 * - Below 768px the desktop links collapse into a hamburger that opens an
 *   accessible sheet sliding from the inline-end edge, with body-scroll lock,
 *   focus trapping, and Escape / backdrop / close-button dismissal that restores
 *   focus to the hamburger trigger.
 * - In-page anchor links smooth-scroll with a header-height offset.
 *
 * Requirements: 8.1, 8.2, 8.3, 8.4, 8.7, 9.1, 10.1, 10.8
 */
export function FloatingHeader({
  activeHref,
  links = DEFAULT_LINKS,
}: FloatingHeaderProps): JSX.Element {
  const pathname = usePathname();
  const current = activeHref ?? pathname ?? '/';

  const [condensed, setCondensed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const sheetRef = useRef<HTMLDivElement>(null);
  const hamburgerRef = useRef<HTMLButtonElement>(null);

  // Scroll-state machine: feed the live scrollY through the hysteresis predicate.
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const onScroll = () => {
      setCondensed((prev) => computeCondensed(prev, window.scrollY));
    };

    onScroll(); // initialize from the current position
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  // Lock body scroll + trap focus while the mobile sheet is open. Focus is
  // restored to the hamburger trigger on close (Requirement 10.8).
  useScrollLock(menuOpen);
  useFocusTrap(sheetRef, {
    isActive: menuOpen,
    restoreFocusTo: hamburgerRef.current,
  });

  // Close the sheet on Escape (Requirement 8.4).
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        closeMenu();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen, closeMenu]);

  const isActive = (href: string): boolean => {
    if (href === '/') return current === '/';
    if (href.startsWith('#')) return false;
    return current === href || current.startsWith(`${href}/`);
  };

  const handleLinkClick = (
    event: MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    if (href.startsWith('#')) {
      event.preventDefault();
      scrollToAnchor(href);
    }
    closeMenu();
  };

  return (
    <header
      dir="rtl"
      className="fixed top-md inset-x-md z-50"
      data-condensed={condensed ? 'true' : 'false'}
    >
      <div
        className={cn(
          'mx-auto flex max-w-6xl items-center justify-between rounded-2xl',
          'bg-surface-1/70 backdrop-blur-md border border-white/10',
          'transition-all duration-base ease-soft',
          condensed
            ? 'px-md py-sm shadow-lg backdrop-blur-lg'
            : 'px-lg py-md shadow-md',
        )}
      >
        {/* Brand */}
        <Link
          href="/"
          className="flex items-center gap-sm focus-ring rounded-md"
          aria-label="پاساژ — خانه"
        >
          <LogoMark size={condensed ? 32 : 40} className="flex-none transition-all duration-base ease-soft" />
          <span className="font-black text-h3 text-text-dark">پاساژ</span>
        </Link>

        {/* Desktop links (≥ md) */}
        <nav className="hidden md:flex items-center gap-lg" aria-label="ناوبری اصلی">
          {links.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={(e) => handleLinkClick(e, link.href)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'focus-ring rounded-sm border-b-2 pb-0.5 text-body font-medium transition-colors duration-base ease-soft',
                  active
                    ? 'border-brand-500 text-text-dark'
                    : 'border-transparent text-muted-dark hover:text-text-dark',
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop CTA (≥ md) */}
        <Link
          href="/register"
          className="hidden md:inline-flex items-center rounded-pill bg-brand-500 px-lg py-sm text-body font-bold text-white transition-colors duration-base ease-soft hover:bg-brand-600 focus-ring"
        >
          ثبت‌نام رایگان
        </Link>

        {/* Hamburger (< md) */}
        <button
          ref={hamburgerRef}
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="باز کردن منو"
          aria-expanded={menuOpen}
          aria-haspopup="dialog"
          className="md:hidden inline-flex items-center justify-center rounded-md p-sm text-text-dark focus-ring cursor-pointer"
        >
          <Icon name="Menu" />
        </button>
      </div>

      {/* Mobile sheet (< md) */}
      {menuOpen && (
        <div className="md:hidden fixed inset-0 z-50" role="presentation">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={closeMenu}
            aria-hidden="true"
            data-testid="floating-header-backdrop"
          />

          {/* Panel — slides from the inline-end edge under RTL */}
          <div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label="منوی ناوبری"
            dir="rtl"
            className="absolute flex h-full w-[min(85vw,360px)] flex-col bg-surface-1 shadow-lg"
            style={{
              insetBlockStart: 0,
              insetBlockEnd: 0,
              insetInlineEnd: 0,
            }}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-lg py-md">
              <span className="font-black text-h3 text-text-dark">پاساژ</span>
              <button
                type="button"
                onClick={closeMenu}
                aria-label="بستن منو"
                className="inline-flex items-center justify-center rounded-md p-sm text-text-dark focus-ring cursor-pointer"
              >
                <Icon name="X" />
              </button>
            </div>

            <nav
              className="flex flex-col gap-xs px-lg py-md"
              aria-label="ناوبری اصلی"
            >
              {links.map((link) => {
                const active = isActive(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={(e) => handleLinkClick(e, link.href)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'focus-ring rounded-md px-md py-sm text-body font-medium transition-colors duration-base ease-soft',
                      active
                        ? 'border-b-2 border-brand-500 text-text-dark'
                        : 'border-b-2 border-transparent text-muted-dark hover:text-text-dark',
                    )}
                  >
                    {link.label}
                  </Link>
                );
              })}

              <Link
                href="/register"
                onClick={closeMenu}
                className="mt-md inline-flex items-center justify-center rounded-pill bg-brand-500 px-lg py-sm text-body font-bold text-white transition-colors duration-base ease-soft hover:bg-brand-600 focus-ring"
              >
                ثبت‌نام رایگان
              </Link>
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}

export default FloatingHeader;
