import type { ReactNode } from 'react';

/**
 * Auth route-group layout (Task 3.6).
 *
 * Renders auth surfaces (login/register/claim) in a centered column with NO
 * header chrome — neither `FloatingHeader` nor `DashboardShell` (Requirement
 * 8.6 mutual exclusion; the `(auth)` group is the third disjoint case in
 * Property 9). The route group does NOT contribute a URL segment, so pages
 * migrated here later keep their paths.
 *
 * PLACEHOLDER SHELL: this is an intentionally minimal centered shell. Task 9.1
 * implements the real `AuthLayout` component (centered `max-w-[480px]` column,
 * `px-md` mobile padding, OAuth-first ordering, etc.), and Task 9.6 migrates
 * `/login`, `/register`, and `/claim` into this group and swaps this wrapper to
 * compose `AuthLayout`. Until then no pages live in `(auth)` and this layout is
 * inert.
 *
 * Requirements: 8.6, 9.1
 * Design: App Router route-group strategy, Mutual exclusion guarantee
 */
export default function AuthLayout({
  children,
}: {
  children: ReactNode;
}): JSX.Element {
  return (
    <div
      dir="rtl"
      className="flex min-h-screen items-center justify-center bg-surface-0 text-text-dark px-md py-2xl"
    >
      <div className="w-full max-w-[480px]">{children}</div>
    </div>
  );
}
