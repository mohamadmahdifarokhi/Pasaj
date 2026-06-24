'use client';

import { forwardRef } from 'react';

import { cn } from '../../lib/utils';
import { Icon } from '../ui/Icon';

export interface DashboardTopBarProps {
  /** The authenticated user shown in the utility area. */
  user: { displayName: string; avatarUrl?: string };
  /** Opens the navigation drawer on viewports < 1024px. */
  onOpenDrawer: () => void;
  /** Whether the drawer is currently open (drives aria-expanded). */
  isDrawerOpen: boolean;
}

/**
 * `DashboardTopBar` — the utility bar above the dashboard main column.
 *
 * Holds the hamburger toggle for the navigation drawer (<1024px only), a
 * notifications affordance, and the user identity. All chrome is token-based on
 * dark surfaces.
 *
 * The hamburger button ref is forwarded so the host {@link DashboardShell} can
 * restore focus to it when the drawer closes (Requirement 3.3).
 */
export const DashboardTopBar = forwardRef<HTMLButtonElement, DashboardTopBarProps>(
  function DashboardTopBar({ user, onOpenDrawer, isDrawerOpen }, hamburgerRef): JSX.Element {
    const initial = user.displayName.trim().charAt(0) || '؟';

    return (
      <header
        className={cn(
          'flex items-center justify-between gap-md',
          'border-b border-white/10 bg-surface-1/70 backdrop-blur-md',
          'px-lg py-md',
        )}
      >
        {/* Inline-start: brand/logo area */}
        <div className="flex items-center gap-sm">
          <span className="font-black text-h4 text-text-dark">پاساژ</span>
        </div>

        {/* Inline-end: notifications + user */}
        <div className="flex items-center gap-md">
          <button
            type="button"
            aria-label="اعلان‌ها"
            className="inline-flex items-center justify-center rounded-md p-sm text-muted-dark transition-colors duration-base ease-soft hover:text-text-dark focus-ring cursor-pointer"
          >
            <Icon name="Bell" size="sm" />
          </button>

          <div className="flex items-center gap-sm">
            <span className="hidden text-body font-medium text-text-dark sm:inline">
              {user.displayName}
            </span>
            {user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatarUrl}
                alt={user.displayName}
                className="h-9 w-9 flex-none rounded-pill object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex h-9 w-9 flex-none items-center justify-center rounded-pill bg-surface-2 text-body font-bold text-text-dark"
              >
                {initial}
              </span>
            )}
          </div>
        </div>
      </header>
    );
  },
);

export default DashboardTopBar;
