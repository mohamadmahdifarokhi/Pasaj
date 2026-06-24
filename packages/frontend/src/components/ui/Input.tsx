'use client';

import {
  forwardRef,
  useId,
  type CSSProperties,
  type InputHTMLAttributes,
} from 'react';

export interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'dir'> {
  /**
   * Visible Persian label. Required for accessibility unless an `aria-label`
   * (or `aria-labelledby`) is supplied. When present, a `<label>` is rendered
   * and wired to the input via `htmlFor`/`id`.
   */
  labelFa?: string;
  /**
   * Force the inline value direction of the rendered `<input>`. For values that
   * read left-to-right inside an RTL page — email, URL, phone — set `"ltr"`.
   *
   * Regardless of the chosen direction the computed `text-align` is pinned to
   * `start` so the value stays edge-aligned with the surrounding RTL layout.
   */
  dir?: 'ltr' | 'rtl' | 'auto';
}

/**
 * Token-based chrome for the input element. Uses the design-system color,
 * radius, and spacing tokens (no literal hex) so it inherits theme changes.
 */
const INPUT_CLASS = [
  'w-full',
  'px-md py-sm',
  'rounded-md',
  'bg-surface-1',
  'text-text-light',
  'border border-muted-light/40',
  'placeholder:text-muted-light',
  'transition-colors duration-base ease-soft',
  'focus-ring',
].join(' ');

/**
 * Touch-target + anti-zoom sizing for text-like inputs (Req 6.2).
 *
 * - `min-h-[44px]` / `min-w-[44px]` guarantee a ≥44×44px touch target even
 *   when token padding alone would fall short.
 * - `text-base` pins the font-size to 16px. The `--fs-body` token clamps down
 *   to 0.95rem (≈15.2px) on small viewports, which would trigger iOS focus
 *   zoom, so the fluid body scale is intentionally NOT used here.
 *
 * Excluded for `checkbox`/`radio`, whose intrinsic sizing must not be forced
 * to 44px and which are out of scope for the 16px anti-zoom rule.
 */
const INPUT_SIZING_CLASS = ['min-h-[44px]', 'min-w-[44px]', 'text-base'].join(
  ' ',
);

/** Input types that are exempt from the text-input sizing constraints. */
const UNSIZED_INPUT_TYPES = new Set(['checkbox', 'radio']);

/**
 * `<Input>` — scoped-LTR text input wrapper.
 *
 * The component forwards its ref to the underlying `<input>` and passes through
 * all standard input attributes. Its sole specialization is bidi scoping: the
 * `dir` prop is applied to the element so values like emails, URLs, and phone
 * numbers render left-to-right inside an RTL document, while `text-align: start`
 * is always preserved so the value remains start-aligned with the page.
 *
 * When `labelFa` is provided, an associated `<label>` is rendered and linked to
 * the input via `htmlFor`/`id` for accessibility.
 *
 * Text-like inputs are also sized for touch and to prevent iOS focus zoom:
 * ≥44×44px touch target and a 16px font-size (Req 6.2). `checkbox`/`radio`
 * inputs are exempt from this sizing.
 *
 * Requirements: 6.2, 6.7, 9.4
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { labelFa, dir, id, className, style, type, ...rest },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  // Pin text-align to `start` regardless of `dir` so the value stays
  // edge-aligned with the surrounding RTL layout. Caller styles win for any
  // other property but cannot override the start alignment contract.
  const inputStyle: CSSProperties = { ...style, textAlign: 'start' };

  // Checkbox/radio keep their intrinsic sizing; all text-like inputs get the
  // ≥44×44px touch target and ≥16px font-size (Req 6.2).
  const baseClass =
    type !== undefined && UNSIZED_INPUT_TYPES.has(type)
      ? INPUT_CLASS
      : `${INPUT_CLASS} ${INPUT_SIZING_CLASS}`;

  const inputEl = (
    <input
      ref={ref}
      id={inputId}
      type={type}
      dir={dir}
      style={inputStyle}
      className={className ? `${baseClass} ${className}` : baseClass}
      {...rest}
    />
  );

  if (labelFa === undefined) {
    return inputEl;
  }

  return (
    <span className="flex flex-col gap-xs">
      <label htmlFor={inputId} className="text-text-light">
        {labelFa}
      </label>
      {inputEl}
    </span>
  );
});

export default Input;
