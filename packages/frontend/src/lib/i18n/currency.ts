/**
 * Iranian currency formatting helpers.
 *
 * Values render with Persian digits, the Persian thousands separator U+066C
 * (`٬`), and a Persian unit suffix (`تومان` by default, or `ریال`).
 *
 * Design: "Helpers and utilities (shared)" — Requirement 9.6.
 */
import { toLatinDigits, toPersianDigits } from './numerals';

/** Persian thousands separator (ARABIC THOUSANDS SEPARATOR, U+066C). */
export const PERSIAN_THOUSANDS_SEPARATOR = '\u066C';

/** Supported currency unit suffixes. */
export type CurrencyUnit = 'تومان' | 'ریال';

export interface FormatCurrencyOptions {
  /** Unit suffix. Defaults to 'تومان'. */
  unit?: CurrencyUnit;
}

/**
 * Group the integer part of a non-negative number with the Persian thousands
 * separator. Operates on the Latin-digit string form.
 */
function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, PERSIAN_THOUSANDS_SEPARATOR);
}

/**
 * Format a Toman amount as a Persian currency string.
 *
 * @example formatCurrencyIRR(1234567)                  // '۱٬۲۳۴٬۵۶۷ تومان'
 * @example formatCurrencyIRR(5000, { unit: 'ریال' })   // '۵٬۰۰۰ ریال'
 *
 * @param amountToman A non-negative integer amount in Toman.
 * @param opts        Formatting options.
 * @returns The formatted currency string with Persian digits, `٬` separators,
 *          and a unit suffix.
 */
export function formatCurrencyIRR(
  amountToman: number,
  opts: FormatCurrencyOptions = {},
): string {
  const unit: CurrencyUnit = opts.unit ?? 'تومان';

  // Use the integer magnitude; grouping operates on Latin digits first.
  const integer = Math.trunc(Math.abs(amountToman)).toString();
  const grouped = groupThousands(integer);

  return `${toPersianDigits(grouped)} ${unit}`;
}

/**
 * Parse a currency string produced by {@link formatCurrencyIRR} back into its
 * numeric Toman value. Accepts Persian or Latin digits and ignores the
 * thousands separators and unit suffix.
 *
 * @example parseCurrencyIRR('۱٬۲۳۴٬۵۶۷ تومان') // 1234567
 *
 * @param formatted A formatted currency string.
 * @returns The numeric Toman value.
 */
export function parseCurrencyIRR(formatted: string): number {
  // Normalize digits, then strip everything that is not a Latin digit
  // (separators, spaces, and the unit suffix all fall away).
  const digitsOnly = toLatinDigits(formatted).replace(/[^0-9]/g, '');
  return digitsOnly === '' ? 0 : Number(digitsOnly);
}
