import type { ReactNode } from 'react';

import AppHeader from '../../components/AppHeader';

/**
 * Public route-group layout (Task 3.6).
 *
 * Wraps every Public_Surface — Landing, Storefront, Marketplace, and the static
 * info pages — in a clean web-app shell: a minimal sticky header with
 * login/signup actions and no footer.
 */
export default function PublicLayout({
  children,
}: {
  children: ReactNode;
}): JSX.Element {
  return (
    <div dir="rtl" className="min-h-screen bg-surface-0 text-text-dark">
      <AppHeader />
      <main id="main-content" className="mx-auto w-full">
        {children}
      </main>
    </div>
  );
}
