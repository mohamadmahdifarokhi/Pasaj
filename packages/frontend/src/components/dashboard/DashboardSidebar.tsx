'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';

import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useScrollLock } from '../../hooks/useScrollLock';
import { cn } from '../../lib/utils';
import { Icon } from '../ui/Icon';
import type { IconName } from '../ui/Icon';

/**
 * A single navigable section in the dashboard sidebar.
 */
export interface DashboardSidebarItem {
  /** Internal route, e.g. "/dashboard/analytics". */
  href: string;
  /** Persian label, e.g. "تحلیل‌ها". */
  labelFa: string;
  /** Lucide icon name. */
  icon: IconName;
  /** Optional notification badge (count or short string). */
  badge?: number | string;
}

export interface DashboardSidebarProps {
  /** The authenticated sections to render. Defaults to {@link DASHBOARD_SIDEBAR_ITEMS}. */
  items?: DashboardSidebarItem[];
  /** Whether the drawer is open on viewports < 1024px. Ignored ≥1024px (always docked). */
  isOpenMobile: boolean;
  /** Called when the drawer requests to close (Escape, backdrop, close button). */
  onCloseMobile: () => void;
  /** Element focus is restored to when the mobile drawer closes (the toggle). */
  restoreFocusTo?: HTMLElement | null;
}

/**
 * The canonical authenticated dashboard sections, in display order.
 * Persian labels + Lucide icons, per the design's initial set.
 */
export const DASHBOARD_SIDEBAR_ITEMS: DashboardSidebarItem[] = [
  { href: '/dashboard', labelFa: 'پیشخوان', icon: 'LayoutDashboard' },
  { href: '/dashboard/analytics', labelFa: 'تحلیل‌ها', icon: 'BarChart3' },
  { href: '/dashboard/content', labelFa: 'محتوا', icon: 'LayoutGrid' },
  { href: '/dashboard/products', labelFa: 'محصولات', icon: 'Package' },
  { href: '/dashboard/branding', labelFa: 'برندینگ', icon: 'Palette' },
  { href: '/dashboard/wallet', labelFa: 'کیف پول', icon: 'Wallet' },
  { href: '/dashboard/shop-settings', labelFa: 'تنظیمات', icon: 'Settings' },
];

/**
 * Active-route predicate. The dashboard root only matches exactly; every other
 * section matches itself and any nested route beneath it.
 */
export function isSidebarItemActive(href: string, pathname: string): boolean {
  if (href === '/dashboard') return pathname === '/dashboard';
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * The shared list of navigation links rendered both in the docked rail and the
 * mobile drawer. Active state is signalled by a 3px inline-start accent bar in
 * `--brand-500` (the non-color cue, Requirement 3.10) plus `bg-surface-2` and
 * `aria-current="page"`.
 */
function SidebarNav({
  items,
  pathname,
  onNavigate,
}: {
  items: DashboardSidebarItem[];
  pathname: string;
  onNavigate?: () => void;
}): JSX.Element {
  return (
    <nav className="flex flex-col gap-xs px-md py-lg" aria-label="ناوبری داشبورد">
      {items.map((item) => {
        const active = isSidebarItemActive(item.href, pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            onClick={onNavigate}
            className={cn(
              'group relative flex items-center gap-md rounded-md py-sm pe-md ps-lg',
              'text-body font-medium transition-colors duration-base ease-soft focus-ring',
              active
                ? 'bg-surface-2 text-text-dark'
                : 'text-muted-dark hover:bg-surface-2/60 hover:text-text-dark',
            )}
          >
            {/* Non-color cue: 3px inline-start accent bar on the active item. */}
            <span
              aria-hidden="true"
              className={cn(
                'absolute w-[3px] rounded-pill bg-brand-500',
                'transition-opacity duration-base ease-soft',
                active ? 'opacity-100' : 'opacity-0',
              )}
              style={{
                insetBlockStart: 0,
                insetBlockEnd: 0,
                insetInlineStart: 0,
              }}
            />
            <Icon name={item.icon} size="sm" className="flex-none" />
            <span className="flex-1 truncate">{item.labelFa}</span>
            {item.badge != null && (
              <span className="inline-flex min-w-5 items-center justify-center rounded-pill bg-brand-500 px-xs text-caption font-bold text-white">
                {item.badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Brand header rendered at the top of the sidebar rail/drawer.
 */
function SidebarBrand({
  withClose,
  onClose,
}: {
  withClose?: boolean;
  onClose?: () => void;
}): JSX.Element {
  return (
    <div className="flex items-center justify-between border-b border-white/10 px-lg py-md">
      <Link
        href="/dashboard"
        className="flex items-center gap-sm rounded-md focus-ring"
        aria-label="پاساژ — پیشخوان"
      >
        <span className="font-black text-h3 text-text-dark">پاساژ</span>
      </Link>
      {withClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="بستن منو"
          className="inline-flex items-center justify-center rounded-md p-sm text-text-dark focus-ring cursor-pointer"
        >
          <Icon name="X" />
        </button>
      )}
    </div>
  );
}

/**
 * `DashboardSidebar` — the authenticated navigation rail.
 *
 * - **≥1024px:** a docked `<aside>` occupying the grid's `[sidebar 280px]`
 *   track (the host {@link DashboardShell} controls the grid).
 * - **<1024px:** removed from layout flow and rendered as a fixed drawer that
 *   slides in from `inset-inline-start` (the right edge under RTL). The drawer
 *   traps focus ({@link useFocusTrap}), locks body scroll ({@link useScrollLock}),
 *   and closes on Escape / backdrop / close-button, restoring focus to the
 *   toggle (`restoreFocusTo`).
 *
 * Active state: 3px inline-start accent bar in `--brand-500` (non-color cue),
 * `bg-surface-2`, and `aria-current="page"`.
 *
 * Requirements: 3.1, 3.2, 3.3, 3.5, 3.10, 8.5
 */
export function DashboardSidebar({
  items = DASHBOARD_SIDEBAR_ITEMS,
  isOpenMobile,
  onCloseMobile,
  restoreFocusTo,
}: DashboardSidebarProps): JSX.Element {
  const pathname = usePathname() ?? '/dashboard';
  const drawerRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => onCloseMobile(), [onCloseMobile]);

  // Lock body scroll + trap focus while the mobile drawer is open. Focus is
  // restored to the toggle on close (Requirement 3.3).
  useScrollLock(isOpenMobile);
  useFocusTrap(drawerRef, {
    isActive: isOpenMobile,
    restoreFocusTo: restoreFocusTo ?? null,
  });

  // Close the drawer on Escape.
  useEffect(() => {
    if (!isOpenMobile) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpenMobile, close]);

  return (
    <>
      {/* Docked rail (≥1024px). Hidden below the breakpoint; the drawer takes over. */}
      <aside
        className="hidden lg:flex lg:flex-col bg-surface-1 border-e border-white/10"
        aria-label="ناوبری داشبورد"
      >
        <SidebarBrand />
        <SidebarNav items={items} pathname={pathname} />
      </aside>

      {/* Mobile drawer (<1024px). */}
      {isOpenMobile && (
        <div className="lg:hidden fixed inset-0 z-50" role="presentation">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={close}
            aria-hidden="true"
            data-testid="dashboard-sidebar-backdrop"
          />

          {/* Panel — slides in from the inline-start edge (right under RTL). */}
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="منوی داشبورد"
            dir="rtl"
            className="absolute flex h-full w-[min(85vw,320px)] flex-col bg-surface-1 shadow-lg"
            style={{
              insetBlockStart: 0,
              insetBlockEnd: 0,
              insetInlineStart: 0,
            }}
          >
            <SidebarBrand withClose onClose={close} />
            <div className="flex-1 overflow-y-auto">
              <SidebarNav items={items} pathname={pathname} onNavigate={close} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default DashboardSidebar;
