import * as Lucide from 'lucide-react';
import type { LucideProps } from 'lucide-react';
import type { ComponentType, JSX } from 'react';

import { cn } from '../../lib/utils';

/** Any export from `lucide-react` (icon component names). */
export type IconName = keyof typeof Lucide;

/**
 * The lucide-react module exports keyed by name. Aliased to a plain record so
 * the dynamic `name` lookup is a normal property access (the namespace import
 * itself cannot be validated for computed references by eslint-plugin-import).
 */
const LUCIDE_ICONS = Lucide as Record<string, unknown>;

/**
 * A lucide icon is a renderable React component — either a function component
 * or a `forwardRef`/`memo` object exotic component. Non-component exports
 * (e.g. the `icons` map, helper functions returning non-elements) are excluded
 * at the call site by passing a known icon name.
 */
function isRenderableComponent(value: unknown): value is ComponentType<LucideProps> {
  if (typeof value === 'function') return true;
  return (
    typeof value === 'object' &&
    value !== null &&
    '$$typeof' in (value as Record<string, unknown>)
  );
}

export interface IconProps extends Omit<LucideProps, 'ref'> {
  /** Lucide icon name, e.g. "ChevronRight". */
  name: IconName;
  /**
   * If true, the icon mirrors under RTL (chevrons, arrows, back/forward).
   * Defaults to false. Use ChevronStart / ChevronEnd / ArrowStart / ArrowEnd
   * aliases for the common inline-axis pattern instead of setting this manually.
   */
  directional?: boolean;
  /**
   * Visible label for screen readers when the icon is the only content.
   * If omitted, the icon is treated as decorative (aria-hidden="true").
   */
  'aria-label'?: string;
  /** Tailwind size — defaults to md (w-6 h-6). */
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

/** Size token → Tailwind width/height utility. Lucide keeps a fixed 24×24 viewBox. */
const SIZE_CLASS: Record<NonNullable<IconProps['size']>, string> = {
  xs: 'w-4 h-4',
  sm: 'w-5 h-5',
  md: 'w-6 h-6',
  lg: 'w-7 h-7',
};

/**
 * `<Icon>` — the single icon primitive for the platform, wrapping `lucide-react`.
 *
 * - Fixed 24×24 viewBox (Lucide default); sized via `w-4/5/6/7 h-4/5/6/7`.
 * - Decorative by default: `aria-hidden="true"` when no `aria-label` is given.
 * - Meaningful when labelled: `role="img"` + `aria-label` when an `aria-label`
 *   is provided.
 * - Directional icons mirror under RTL via `scaleX(-1)` (Tailwind `rtl:-scale-x-100`),
 *   driven by the document's `dir="rtl"` so it is SSR-safe.
 * - Brand glyphs, logos, charts, and media icons must NOT set `directional`.
 *
 * Requirements: 2.1, 2.2, 2.4, 2.5, 2.6, 2.7, 9.2, 9.3
 */
export function Icon({
  name,
  directional = false,
  size = 'md',
  className,
  'aria-label': ariaLabel,
  ...rest
}: IconProps): JSX.Element | null {
  const LucideIcon = LUCIDE_ICONS[name];

  if (!isRenderableComponent(LucideIcon)) {
    // Unknown / non-component export name — render nothing rather than crash.
    if (process.env.NODE_ENV !== 'production') {
      // eslint-disable-next-line no-console
      console.warn(`[Icon] "${String(name)}" is not a valid lucide-react icon.`);
    }
    return null;
  }

  const IconComponent = LucideIcon;

  const hasLabel = typeof ariaLabel === 'string' && ariaLabel.length > 0;

  return (
    <IconComponent
      className={cn(
        SIZE_CLASS[size],
        // Mirror the inline axis under RTL when the icon is directional.
        directional && 'rtl:-scale-x-100',
        className,
      )}
      // Accessibility: exactly one of decorative (aria-hidden) or labelled (role+label).
      aria-hidden={hasLabel ? undefined : true}
      role={hasLabel ? 'img' : undefined}
      aria-label={hasLabel ? ariaLabel : undefined}
      {...rest}
    />
  );
}

/** Props for the directional convenience aliases (name + directional are baked in). */
export type DirectionalIconProps = Omit<IconProps, 'name' | 'directional'>;

/**
 * Chevron pointing toward the inline-start edge (e.g. "previous").
 * Base points left in LTR and mirrors to point right under RTL.
 */
export function ChevronStart(props: DirectionalIconProps): JSX.Element | null {
  return <Icon name="ChevronLeft" directional {...props} />;
}

/**
 * Chevron pointing toward the inline-end edge (e.g. "next").
 * Base points right in LTR and mirrors to point left under RTL.
 */
export function ChevronEnd(props: DirectionalIconProps): JSX.Element | null {
  return <Icon name="ChevronRight" directional {...props} />;
}

/** Arrow pointing toward the inline-start edge (e.g. "back"). Mirrors under RTL. */
export function ArrowStart(props: DirectionalIconProps): JSX.Element | null {
  return <Icon name="ArrowLeft" directional {...props} />;
}

/** Arrow pointing toward the inline-end edge (e.g. "forward"). Mirrors under RTL. */
export function ArrowEnd(props: DirectionalIconProps): JSX.Element | null {
  return <Icon name="ArrowRight" directional {...props} />;
}

export default Icon;
