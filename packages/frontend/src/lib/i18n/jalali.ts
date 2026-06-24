/**
 * Jalali (Khorshidi) date formatting and parsing helpers.
 *
 * Built on `dayjs` + the `jalaliday` plugin (both existing dependencies).
 *
 * Determinism notes:
 * - Formatting reads calendar fields in UTC so the rendered Jalali day does
 *   not drift with the host machine's timezone.
 * - The Jalali year is zero-padded to four digits so the output always
 *   matches the `/^[۰-۹]{4}\/[۰-۹]{2}\/[۰-۹]{2}/` shape and parses back
 *   unambiguously (3-digit years would be re-interpreted as Gregorian by the
 *   underlying parser).
 * - Parsing accepts either Persian or Latin digits and round-trips at day
 *   precision with {@link formatJalali}.
 *
 * Design: "Helpers and utilities (shared)" — Requirement 9.5.
 */
import dayjs, { type Dayjs } from 'dayjs';
import utc from 'dayjs/plugin/utc';
import jalaliday from 'jalaliday';

import { toLatinDigits, toPersianDigits } from './numerals';

dayjs.extend(utc);
dayjs.extend(jalaliday);

export interface FormatJalaliOptions {
  /** When true, append " — HH:mm" (in Persian digits) to the date. */
  withTime?: boolean;
}

/**
 * Format an ISO 8601 date/time string as a Persian-digit Jalali date.
 *
 * @example formatJalali('2024-12-08')                       // '۱۴۰۳/۰۹/۱۸'
 * @example formatJalali('2024-12-08T20:15:00Z', { withTime: true }) // '۱۴۰۳/۰۹/۱۸ — ۲۰:۱۵'
 *
 * @param iso  An ISO 8601 string (date or date-time).
 * @param opts Formatting options.
 * @returns The Jalali date rendered with Persian digits.
 */
export function formatJalali(iso: string, opts: FormatJalaliOptions = {}): string {
  const j = dayjs.utc(iso).calendar('jalali').locale('en');

  const year = String(j.year()).padStart(4, '0');
  const month = String(j.month() + 1).padStart(2, '0');
  const day = String(j.date()).padStart(2, '0');

  let out = `${year}/${month}/${day}`;

  if (opts.withTime) {
    const hours = String(j.hour()).padStart(2, '0');
    const minutes = String(j.minute()).padStart(2, '0');
    out += ` — ${hours}:${minutes}`;
  }

  return toPersianDigits(out);
}

/**
 * Parse a Jalali date string (as produced by {@link formatJalali}, with
 * Persian or Latin digits) into a UTC `Dayjs` instance at day precision.
 *
 * The returned instance is normalized to UTC midnight of the corresponding
 * Gregorian day, so `parseJalali(formatJalali(iso))` equals `iso` when
 * truncated to day precision.
 *
 * @example parseJalali('۱۴۰۳/۰۹/۱۸').format('YYYY-MM-DD') // '2024-12-08'
 *
 * @param jalali A Jalali date string in `YYYY/MM/DD` form (optionally with a
 *               trailing time component, which is ignored for day precision).
 * @returns A UTC `Dayjs` at the start of the corresponding Gregorian day.
 */
export function parseJalali(jalali: string): Dayjs {
  const latin = toLatinDigits(jalali).trim();

  // Keep only the date portion (drop any " — HH:mm" suffix).
  const datePart = latin.split(/[\s—]/)[0];

  // jalaliday parses dash-separated Jalali dates reliably across timezones
  // when the year is four digits. formatJalali guarantees the padding.
  // `{ jalali: true }` is a jalaliday parse option that dayjs's base types do
  // not model, so we pass it through a narrowly-typed dayjs call.
  const parseJalaliOption = dayjs as unknown as (
    date: string,
    option: { jalali: true },
  ) => Dayjs;
  const gregorianLocal = parseJalaliOption(datePart.replace(/\//g, '-'), {
    jalali: true,
  });

  // Normalize to UTC midnight of the Gregorian day for stable comparisons.
  return dayjs.utc(gregorianLocal.format('YYYY-MM-DD'));
}
