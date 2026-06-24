import type { JSX, ReactNode } from 'react';

import Logo from '../Logo';

export interface AuthLayoutProps {
  children: ReactNode;
}

/**
 * `AuthLayout` — the shared shell for every auth surface (login, register,
 * claim, dashboard/verify).
 *
 * - Centered single column, capped at `max-w-[480px]` on desktop.
 * - Full-width with `--space-md` (`px-md`) inline padding on mobile, no inline
 *   padding from `md` upward where the column cap takes over.
 * - Renders the Pasaj `Logo` centered above the form.
 * - Deliberately renders **no** `FloatingHeader` / navigation chrome — the
 *   `(auth)` route group is mutually exclusive with the public header and the
 *   dashboard shell (Requirement 8 mutual exclusion).
 *
 * Requirements: 6.1, 6.8, 8.6, 10.6
 */
export function AuthLayout({ children }: AuthLayoutProps): JSX.Element {
  return (
    <main className="min-h-screen grid place-items-center px-md md:px-0">
      <div className="w-full max-w-[480px]">
        {/* Logo is inline-flex, so center it via a flex wrapper rather than mx-auto. */}
        <div className="mb-xl flex justify-center">
          <Logo />
        </div>
        {children}
      </div>
    </main>
  );
}

export default AuthLayout;
