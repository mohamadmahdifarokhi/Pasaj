import type { CSSProperties, JSX } from 'react';

import { toLatinDigits, toPersianDigits } from '../../lib/i18n/numerals';

export interface NumProps {
  /** The numeric value to render. Strings are normalized before formatting. */
  value: number | string;
  /**
   * "prose" → Persian numerals (۱۲۳), for paragraphs, captions, headings, and
   * summary cards.
   * "tabular" → Latin numerals + tabular figures (123), for dense data tables
   * and chart axes where columnar alignment must be preserved.
   */
  context: 'prose' | 'tabular';
  /**
   * Optional thousands separator. Defaults to '٬' (Persian thousands separator,
   * U+066C) for prose and ',' for tabular.
   */
  separator?: string;
}

/** Default thousands separator per context. */
const DEFAULT_SEPARATOR: Record<NumProps['context'], string> = {
  prose: '٬',
  tabular: ',',
};

/** `font-feature-settings: 'tnum'` enables tabular (fixed-width) figures. */
const TABULAR_STYLE: CSSProperties = { fontFeatureSettings: "'tnum'" };

/** Matches an optional sign, an integer run, and an optional decimal fraction. */
const NUMERIC_RE = /^(-?)(\d+)(\.\d+)?$/;

/** Insert `separator` between every group of three integer digits. */
function groupThousands(intDigits: string, separator: string): string {
  return intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
}

/**
 * Produce the formatted string for a value in the target numeral alphabet.
 *
 * The value is first normalized to bare Latin digits (existing ',' / '٬'
 * grouping separators are stripped) so grouping is applied consistently. A
 * well-formed numeric value is grouped in thousands; any other string is passed
 * through with only its digits converted, preserving surrounding characters.
 */
function formatNum(
  value: number | string,
  context: NumProps['context'],
  separator: string,
): string {
  const raw = String(value);
  const normalized = toLatinDigits(raw).replace(/[,٬]/g, '');
  const match = NUMERIC_RE.exec(normalized);

  let formatted: string;
  if (match) {
    const [, sign, intPart, fracPart = ''] = match;
    formatted = `${sign}${groupThousands(intPart, separator)}${fracPart}`;
  } else {
    // Non-numeric input: keep the original text, only switching the digit glyphs.
    formatted = toLatinDigits(raw);
  }

  return context === 'prose' ? toPersianDigits(formatted) : formatted;
}

/**
 * `<Num>` — numeral-switching primitive enforcing the platform numeral policy.
 *
 * - `context="prose"` emits Persian digits (۰–۹) for human-readable copy.
 * - `context="tabular"` emits Latin digits (0–9) wrapped in a span with
 *   `font-feature-settings: 'tnum'` so columns align in dense tables and charts.
 *
 * Requirements: 3.6, 3.7, 7.6
 */
export function Num({ value, context, separator }: NumProps): JSX.Element {
  const sep = separator ?? DEFAULT_SEPARATOR[context];
  const text = formatNum(value, context, sep);

  if (context === 'tabular') {
    return <span style={TABULAR_STYLE}>{text}</span>;
  }

  return <span>{text}</span>;
}

export default Num;
