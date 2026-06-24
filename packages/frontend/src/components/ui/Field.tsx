'use client';

import {
  cloneElement,
  type CSSProperties,
  type JSX,
  type ReactElement,
} from 'react';

import { Icon } from './Icon';

export interface FieldProps {
  /** Stable id used to wire the label, input, help, and error nodes together. */
  id: string;
  /** Visible Persian label rendered above the input. */
  labelFa: string;
  /** Optional Persian help text rendered below the input. */
  helpFa?: string;
  /** Optional Persian error text. When present the field is marked invalid. */
  errorFa?: string;
  /** The input element to render. Cloned to inject id/aria wiring. */
  children: ReactElement;
  /**
   * When true, scopes the inline value direction to LTR (email, URL, phone)
   * while preserving `text-align: start` so the value stays edge-aligned with
   * the surrounding RTL layout.
   */
  ltrValue?: boolean;
}

/**
 * Props that `<Field>` injects into its cloned child input. These are merged
 * onto whatever the caller passed so the child stays a controlled input.
 */
interface InjectedInputProps {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
  dir?: 'ltr';
  style?: CSSProperties;
}

/**
 * `<Field>` — the labelled form-field primitive for auth (and other) forms.
 *
 * - Renders a `<label htmlFor>` wired to the input via `id`.
 * - Wires `aria-describedby` to the help node (when `helpFa`) and the error
 *   node (when `errorFa`).
 * - Sets `aria-invalid` on the input when `errorFa` is present.
 * - Clones `children` to inject `id`, `aria-describedby`, and — when
 *   `ltrValue` — `dir="ltr"` plus `style={{ textAlign: 'start' }}`.
 * - Renders the error inline below the input with a Lucide `AlertCircle` icon
 *   and Persian copy in the `--danger` token color.
 *
 * The error node's text content is exactly `errorFa` (the icon is decorative
 * and contributes no text) so assistive tech announces the message verbatim.
 *
 * Requirements: 6.1, 6.3, 6.4, 6.8, 10.6
 */
export function Field({
  id,
  labelFa,
  helpFa,
  errorFa,
  children,
  ltrValue = false,
}: FieldProps): JSX.Element {
  const hasError = typeof errorFa === 'string' && errorFa.length > 0;
  const hasHelp = typeof helpFa === 'string' && helpFa.length > 0;

  const helpId = `${id}-help`;
  const errorId = `${id}-error`;

  // aria-describedby references help first, then error (when each is present).
  const describedByIds = [
    hasHelp ? helpId : null,
    hasError ? errorId : null,
  ].filter((value): value is string => value !== null);

  const injected: InjectedInputProps = {
    id,
    'aria-describedby':
      describedByIds.length > 0 ? describedByIds.join(' ') : undefined,
    'aria-invalid': hasError ? true : undefined,
  };

  if (ltrValue) {
    injected.dir = 'ltr';
    // Merge with any caller-provided style; pin text-align to start.
    const childStyle = (children.props as { style?: CSSProperties }).style;
    injected.style = { ...childStyle, textAlign: 'start' };
  }

  const inputEl = cloneElement(children, injected);

  return (
    <div className="flex flex-col gap-xs">
      <label htmlFor={id} className="text-text-light">
        {labelFa}
      </label>

      {inputEl}

      {hasHelp ? (
        <p id={helpId} className="text-sm text-muted-light">
          {helpFa}
        </p>
      ) : null}

      {hasError ? (
        <p
          id={errorId}
          role="alert"
          className="flex items-center gap-xs text-sm text-danger"
        >
          <Icon name="AlertCircle" size="xs" className="shrink-0" />
          <span>{errorFa}</span>
        </p>
      ) : null}
    </div>
  );
}

export default Field;
