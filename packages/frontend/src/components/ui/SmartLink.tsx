import Link from 'next/link';
import type { JSX } from 'react';

import { cn } from '../../lib/utils';

import { Icon } from './Icon';

export interface SmartLinkProps {
  /** Destination href. Internal (`/…`, app-origin, or `#hash`) or external URL. */
  href: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * `<SmartLink>` — routes by href shape (Requirement 7.7).
 *
 * - **Internal** hrefs render `next/link` with no `target`:
 *   - relative app paths starting with `/`,
 *   - in-page anchors starting with `#`,
 *   - absolute URLs whose origin matches `process.env.NEXT_PUBLIC_APP_ORIGIN`.
 * - **External** hrefs render a plain `<a target="_blank" rel="noopener noreferrer">`
 *   with a trailing `ExternalLink` icon so the new-tab affordance is visible.
 *
 * Design: "Static info pages → SmartLink".
 */
export function SmartLink({ href, children, className }: SmartLinkProps): JSX.Element {
  if (isInternalHref(href)) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn('inline-flex items-center gap-xs', className)}
    >
      {children}
      <Icon name="ExternalLink" size="xs" />
    </a>
  );
}

/**
 * Returns true when `href` should be treated as an internal link (client-side
 * `next/link`, no `target`). Internal means: starts with `/`, starts with `#`
 * (in-page anchor), or is an absolute URL whose origin matches the configured
 * app origin (`NEXT_PUBLIC_APP_ORIGIN`). Everything else is external.
 */
function isInternalHref(href: string): boolean {
  if (href.startsWith('/') || href.startsWith('#')) return true;

  const appOrigin = process.env.NEXT_PUBLIC_APP_ORIGIN;
  if (appOrigin) {
    try {
      // Compare origins; a relative href would throw and is handled above.
      return new URL(href).origin === new URL(appOrigin).origin;
    } catch {
      return false;
    }
  }

  return false;
}

export default SmartLink;
