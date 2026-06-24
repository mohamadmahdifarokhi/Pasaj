import type { JSX } from 'react';

import { cn } from '../../lib/utils';

export interface AuthDividerProps {
  /** Centered label on the divider line. Defaults to the Persian "یا" (or). */
  labelFa?: string;
  className?: string;
}

/**
 * `<AuthDivider>` — the labelled horizontal rule that separates the OAuth
 * provider buttons (rendered above) from the email/phone form (rendered below).
 *
 * Matches the design markup: two flexible token-colored rules with a centered
 * label ("یا"). It is the caller's responsibility to only render this when at
 * least one OAuth provider is available (see `OAuthButtons`/`AuthForm`).
 *
 * Requirements: 6.5
 * Design: OAuth-first ordering
 */
export function AuthDivider({
  labelFa = 'یا',
  className,
}: AuthDividerProps): JSX.Element {
  return (
    <div
      className={cn(
        'my-lg flex items-center gap-md text-sm text-muted-light',
        className,
      )}
    >
      <span className="h-px flex-1 bg-muted-light/20" />
      <span>{labelFa}</span>
      <span className="h-px flex-1 bg-muted-light/20" />
    </div>
  );
}

export default AuthDivider;
