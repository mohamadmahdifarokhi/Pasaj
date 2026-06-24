'use client';

import { useRef } from 'react';
import type { ReactNode } from 'react';

import type { DashboardSidebarItem } from './DashboardSidebar';
import { DASHBOARD_SIDEBAR_ITEMS } from './DashboardSidebar';
import { DashboardTopBar } from './DashboardTopBar';

export interface DashboardShellProps {
  /** The authenticated user shown in the top utility bar. */
  user: { displayName: string; avatarUrl?: string };
  /** Optional sidebar section override (kept for API compatibility). */
  items?: DashboardSidebarItem[];
  /** The dashboard page content rendered in the main column. */
  children: ReactNode;
}

/**
 * `DashboardShell` — the authenticated application frame.
 *
 * Full-width single-column layout: top utility bar + scrollable main content.
 * No sidebar. Requirements: 3.1, 3.2, 3.8, 8.5
 */
export function DashboardShell({
  user,
  items = DASHBOARD_SIDEBAR_ITEMS,
  children,
}: DashboardShellProps): JSX.Element {
  const dummyRef = useRef<HTMLButtonElement>(null);

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-surface-0 text-text-dark flex flex-col"
    >
      <DashboardTopBar
        ref={dummyRef}
        user={user}
        onOpenDrawer={() => {}}
        isDrawerOpen={false}
      />
      <main className="flex-1 px-lg py-2xl">{children}</main>
    </div>
  );
}

export default DashboardShell;
