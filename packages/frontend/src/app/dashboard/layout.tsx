'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

import { DashboardShell } from '../../components/dashboard';
import { isDashboardRoute } from '../../lib/navigation/surfaceChrome';

/**
 * Dashboard layout (Tasks 3.6 + 7.3).
 *
 * The Dashboard keeps its real `/dashboard` URL segment (no route group). This
 * layout anchors the mutual-exclusion guarantee (Requirements 8.5, 8.6): it
 * renders the Dashboard's own {@link DashboardShell} (Sidebar + TopBar) and
 * explicitly NEVER imports or renders `FloatingHeader`. The `(public)` group
 * owns `FloatingHeader`; this tree owns the dashboard chrome, and the App
 * Router never instantiates both in the same tree.
 *
 * Task 7.3: `DashboardShell` (task 7.1) now provides the navigation, replacing
 * the deprecated per-page `DashboardNav`. The shell is mounted once here so the
 * sidebar/top-bar are not duplicated across pages.
 *
 * Routing nuance: `/dashboard/verify` is an Auth_Flow (it uses the AuthLayout
 * shape, see `surfaceChrome.ts`), so it must NOT receive the dashboard shell.
 * We classify with {@link isDashboardRoute} (which already excludes the auth
 * routes) and pass those routes through untouched.
 *
 * User identity: dashboard pages authenticate client-side via `sessionStorage`
 * (`loggedIn` + a `user` JSON blob). The shell's top bar needs a display name,
 * so we read that same store on mount. This keeps the layout consistent with
 * the existing auth mechanism without introducing a new provider. Until the
 * value is hydrated we fall back to a neutral Persian placeholder.
 *
 * Requirements: 3.1, 8.5, 8.6
 * Design: App Router route-group strategy, Mutual exclusion guarantee,
 * DashboardShell
 */
export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}): JSX.Element {
  const pathname = usePathname() ?? '/dashboard';
  const [displayName, setDisplayName] = useState('کاربر');

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('user');
      if (raw) {
        const user = JSON.parse(raw) as { username?: string; displayName?: string };
        const name = user.displayName || user.username;
        if (name) setDisplayName(name);
      }
    } catch {
      /* sessionStorage unavailable or malformed — keep the placeholder. */
    }
  }, [pathname]);

  // Auth flows nested under /dashboard (currently /dashboard/verify) use the
  // AuthLayout shape and must not get the dashboard shell. They pass through.
  if (!isDashboardRoute(pathname)) {
    return <>{children}</>;
  }

  return <DashboardShell user={{ displayName }}>{children}</DashboardShell>;
}
