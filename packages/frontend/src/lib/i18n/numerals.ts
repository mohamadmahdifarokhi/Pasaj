/**
 * Persian/Latin numeral conversion helpers.
 *
 * These are string-level operations: they walk the input character by
 * character and swap digits. They never parse the value as a number, so
 * leading zeros, separators, decimals, and surrounding text are preserved.
 *
 * Design: "Helpers and utilities (shared)" — Requirements 9.5, 9.6.
 */

/** Persian (Extended Arabic-Indic) digits U+06F0–U+06F9, indexed 0–9. */
const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'] as const;

/** Matches every ASCII digit 0–9. */
const LATIN_DIGIT_RE = /[0-9]/g;

/** Matches every Persian digit U+06F0–U+06F9. */
const PERSIAN_DIGIT_RE = /[\u06F0-\u06F9]/g;

/**
 * Replace every Latin digit (0–9) in `value` with its Persian counterpart
 * (۰–۹). Non-digit characters are passed through untouched.
 *
 * @example toPersianDigits('1,234') // '۱,۲۳۴'
 * @example toPersianDigits(42)      // '۴۲'
 */
export function toPersianDigits(value: number | string): string {
  return String(value).replace(LATIN_DIGIT_RE, (d) => PERSIAN_DIGITS[Number(d)]);
}

/**
 * Replace every Persian digit (۰–۹) in `value` with its Latin counterpart
 * (0–9). Non-digit characters are passed through untouched. This is the exact
 * inverse of {@link toPersianDigits} at the digit level.
 *
 * @example toLatinDigits('۱۲۳')        // '123'
 * @example toLatinDigits('۱٬۲۳۴ تومان') // '1٬234 تومان'
 */
export function toLatinDigits(value: number | string): string {
  return String(value).replace(PERSIAN_DIGIT_RE, (d) =>
    String(PERSIAN_DIGITS.indexOf(d as (typeof PERSIAN_DIGITS)[number])),
  );
}
