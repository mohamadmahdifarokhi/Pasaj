// Feature: ui-ux-overhaul, Property 7: <SmartLink> routes by href shape
/**
 * Property-based test for SmartLink routing by href shape.
 *
 * Property 7: `<SmartLink>` routes by href shape.
 * - Internal hrefs (`/…`, `#hash`, or absolute URLs whose origin matches
 *   `NEXT_PUBLIC_APP_ORIGIN`) render `next/link` with NO `target`.
 * - External hrefs render `<a target="_blank" rel="noopener noreferrer">`.
 *
 * Validates: Requirements 7.7
 */

import { render, screen } from '@testing-library/react';
import fc from 'fast-check';
import React from 'react';
import { describe, it, expect, vi, beforeAll } from 'vitest';

import { SmartLink } from './SmartLink';

// Configured app origin used to classify absolute URLs as internal.
const APP_ORIGIN = 'https://app.pasaj.test';

beforeAll(() => {
  process.env.NEXT_PUBLIC_APP_ORIGIN = APP_ORIGIN;
});

// next/link renders a plain anchor in tests; preserve any passed props so we
// can assert on the rendered DOM anchor (e.g. the absence of `target`).
vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} data-testid="next-link" {...rest}>
      {children}
    </a>
  ),
}));

// A url-safe path/host segment, e.g. "pricing", "a-b", "x_1".
const arbSegment = fc
  .array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789-_'.split('')), {
    minLength: 1,
    maxLength: 8,
  })
  .map((chars) => chars.join(''));

// Internal: relative app path starting with "/".
const arbInternalPath = fc
  .array(arbSegment, { minLength: 1, maxLength: 4 })
  .map((segs) => `/${segs.join('/')}`);

// Internal: in-page hash anchor starting with "#".
const arbHashAnchor = arbSegment.map((s) => `#${s}`);

// Internal: absolute URL whose origin matches APP_ORIGIN.
const arbAppOriginUrl = fc
  .array(arbSegment, { minLength: 0, maxLength: 3 })
  .map((segs) => `${APP_ORIGIN}${segs.length ? `/${segs.join('/')}` : '/'}`);

// External: absolute http(s) URL on a different origin than APP_ORIGIN.
const arbExternalUrl = fc
  .tuple(
    fc.constantFrom('https://', 'http://'),
    fc.array(arbSegment, { minLength: 1, maxLength: 3 }),
    fc.array(arbSegment, { minLength: 0, maxLength: 3 }),
  )
  .map(([proto, host, path]) => {
    const origin = `${proto}${host.join('.')}.com`;
    return path.length ? `${origin}/${path.join('/')}` : origin;
  })
  .filter((url) => {
    try {
      return new URL(url).origin !== new URL(APP_ORIGIN).origin;
    } catch {
      return false;
    }
  });

interface HrefCase {
  href: string;
  /** true when SmartLink should treat the href as internal (next/link, no target). */
  internal: boolean;
}

// arbHref: union of internal (path / hash / app-origin) and external hrefs,
// each labeled with the expected routing classification.
const arbHref: fc.Arbitrary<HrefCase> = fc.oneof(
  arbInternalPath.map((href) => ({ href, internal: true })),
  arbHashAnchor.map((href) => ({ href, internal: true })),
  arbAppOriginUrl.map((href) => ({ href, internal: true })),
  arbExternalUrl.map((href) => ({ href, internal: false })),
);

describe('SmartLink routing (Property 7)', () => {
  it('routes internal hrefs to next/link (no target) and external hrefs to a new-tab anchor', () => {
    fc.assert(
      fc.property(arbHref, ({ href, internal }) => {
        const { unmount } = render(<SmartLink href={href}>پیوند</SmartLink>);
        try {
          const link = screen.getByRole('link');
          if (internal) {
            // Internal → rendered via mocked next/link, with NO target.
            expect(link).toHaveAttribute('data-testid', 'next-link');
            expect(link).not.toHaveAttribute('target');
            expect(link).toHaveAttribute('href', href);
          } else {
            // External → plain anchor opening in a new, isolated tab.
            expect(link).not.toHaveAttribute('data-testid', 'next-link');
            expect(link).toHaveAttribute('target', '_blank');
            expect(link.getAttribute('rel')).toContain('noopener noreferrer');
            expect(link).toHaveAttribute('href', href);
          }
        } finally {
          unmount();
        }
      }),
      { numRuns: 100 },
    );
  });
});
