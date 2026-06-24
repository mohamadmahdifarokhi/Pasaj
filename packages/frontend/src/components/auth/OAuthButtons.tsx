'use client';

import type { JSX } from 'react';

import { Button } from '../ui/Button';
import { Icon, type IconName } from '../ui/Icon';

/**
 * A single OAuth provider the auth backend supports at runtime. The list is
 * passed in (conditional on backend support per Requirement 6.5) rather than
 * hard-coded, so a backend that supports zero providers renders nothing.
 */
export interface OAuthProvider {
  /** Stable provider id, e.g. "google", "github". */
  id: string;
  /** Persian button label, e.g. "ورود با گوگل". */
  labelFa: string;
  /** Lucide icon name shown inline-start of the label. */
  iconName: IconName;
}

export interface OAuthButtonsProps {
  /** Providers the backend supports. When empty, the component renders nothing. */
  providers: OAuthProvider[];
  /** Invoked with the chosen provider id when a button is activated. */
  onSelect: (providerId: string) => void;
  /** When true, all provider buttons are disabled (e.g. while submitting). */
  disabled?: boolean;
}

/**
 * `<OAuthButtons>` — the stacked OAuth provider buttons rendered ABOVE the
 * email/phone form (OAuth-first ordering, Requirement 6.5).
 *
 * - Renders nothing when `providers` is empty, so the caller can unconditionally
 *   mount it and let the backend-provided list drive visibility (and decide
 *   whether the `<AuthDivider>` should appear).
 * - Each provider is a full-width secondary `<Button>` with its brand glyph and
 *   Persian label; keyboard/click parity comes from the `<Button>` primitive.
 *
 * Requirements: 6.5
 * Design: OAuth-first ordering
 */
export function OAuthButtons({
  providers,
  onSelect,
  disabled = false,
}: OAuthButtonsProps): JSX.Element | null {
  if (providers.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-sm">
      {providers.map((provider) => (
        <Button
          key={provider.id}
          type="button"
          variant="secondary"
          size="lg"
          disabled={disabled}
          onClick={() => onSelect(provider.id)}
          className="w-full"
        >
          <Icon name={provider.iconName} size="sm" aria-hidden />
          <span>{provider.labelFa}</span>
        </Button>
      ))}
    </div>
  );
}

export default OAuthButtons;
