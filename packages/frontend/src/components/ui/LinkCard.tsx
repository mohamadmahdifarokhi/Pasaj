'use client';

import Link from 'next/link';
import {
  forwardRef,
  type AnchorHTMLAttributes,
  type JSX,
  type KeyboardEvent,
  type Ref,
} from 'react';

import { cn } from '../../lib/utils';

export interface LinkCardProps
  extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  /**
   * Destination. When provided the card renders a real anchor (`next/link` for
   * internal `/…`/`#…` hrefs, a plain `<a>` for external) so Enter and click
   * navigate natively. When omitted the card renders a `role="button"` element.
   */
  href?: string;
  /** Card content. */
  children?: React.ReactNode;
}

/** Shared chrome: token-based surface, focus-ring, cursor-pointer, hover. */
const CARD_CLASS = cn(
  'focus-ring block cursor-pointer rounded-lg bg-surface-1 p-lg',
  'ring-1 ring-white/10 transition-shadow duration-base ease-soft',
  'hover:shadow-md',
);

/**
 * Returns true when `href` should use the client-side router (`next/link`):
 * relative app paths (`/…`) and in-page anchors (`#…`). Everything else is an
 * external URL rendered as a plain `<a target="_blank">`.
 */
function isInternalHref(href: string): boolean {
  return href.startsWith('/') || href.startsWith('#');
}

/**
 * `<LinkCard>` — a card that acts as a link or button with full keyboard
 * parity (Requirement 10.3 / Property 14). This is the canonical interactive
 * card primitive (the full duplicate audit is task 11.8).
 *
 * Two modes, both giving identical keyboard/click activation:
 *
 * 1. **Link mode** (`href` provided): renders a real anchor (`next/link` for
 *    internal hrefs, `<a>` for external). Anchors activate on click and Enter
 *    natively; a Space handler synthesizes a single `click()` so Space matches
 *    click exactly (anchors do not activate on Space by default). The
 *    `onClick` handler therefore fires once per activation with identical
 *    arguments whether triggered by mouse, Enter, or Space.
 *
 * 2. **Button mode** (no `href`): renders a `role="button"` element with
 *    `tabIndex=0`. Per the ARIA APG, Enter and Space both activate a button;
 *    both are normalized to a single `click()` (with `preventDefault` to avoid
 *    the page scroll on Space and any double-fire), so the `onClick` handler
 *    fires exactly once with the same arguments as a mouse click.
 *
 * Accessibility: `.focus-ring` (sanctioned focus-visible pattern) +
 * `cursor-pointer`.
 *
 * Requirements: 10.1, 10.3
 */
export const LinkCard = forwardRef(function LinkCard(
  { href, children, className, onClick, onKeyDown, ...rest }: LinkCardProps,
  ref: Ref<HTMLAnchorElement>,
): JSX.Element {
  // Space-activation handler shared by every mode. Enter is handled natively by
  // anchors and (in button mode) is also routed through click() below.
  const handleKeyDown = (event: KeyboardEvent<HTMLAnchorElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;

    const isSpace = event.key === ' ' || event.key === 'Spacebar';
    // In button mode (no href) Enter must also be synthesized into a click,
    // because a non-anchor role="button" does not navigate/activate natively.
    const isButtonModeEnter = href === undefined && event.key === 'Enter';

    if (isSpace || isButtonModeEnter) {
      event.preventDefault();
      event.currentTarget.click();
    }
  };

  const sharedClassName = cn(CARD_CLASS, className);

  // Button mode: no href → role="button" element with keyboard activation.
  if (href === undefined) {
    return (
      <a
        ref={ref}
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={handleKeyDown}
        className={sharedClassName}
        {...rest}
      >
        {children}
      </a>
    );
  }

  // Link mode (external): plain anchor opening in a new tab.
  if (!isInternalHref(href)) {
    return (
      <a
        ref={ref}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClick}
        onKeyDown={handleKeyDown}
        className={sharedClassName}
        {...rest}
      >
        {children}
      </a>
    );
  }

  // Link mode (internal): client-side navigation via next/link.
  return (
    <Link
      ref={ref}
      href={href}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      className={sharedClassName}
      {...rest}
    >
      {children}
    </Link>
  );
});

export default LinkCard;
