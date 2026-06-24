/**
 * Property-based test for the Jalali date helpers.
 *
 * Feature: ui-ux-overhaul, Property 12: formatJalali day-precision round-trip with Persian digits
 *
 * Validates: Requirements 9.5
 */

import dayjs from 'dayjs';
import fc from 'fast-check';
import { describe, it, expect } from 'vitest';

import { formatJalali, parseJalali } from './jalali';

/**
 * The Persian-digit Jalali shape produced by {@link formatJalali}: a
 * four-digit year, two-digit month, and two-digit day, all rendered with
 * Persian (Extended Arabic-Indic) digits and separated by ASCII slashes. An
 * optional time suffix may follow, so the shape is anchored only at the start.
 */
const JALALI_SHAPE = /^[۰-۹]{4}\/[۰-۹]{2}\/[۰-۹]{2}/;

/**
 * Generates valid ISO 8601 date strings across a wide range.
 *
 * The range is constrained to Gregorian years ~1700–2200 so the corresponding
 * Jalali year is always four digits (matching the {@link JALALI_SHAPE} regex
 * and avoiding the underlying parser's 3-digit-year ambiguity). The generated
 * `Date` is reduced to a UTC calendar day (midnight UTC) so the input itself
 * carries no sub-day precision, keeping the round-trip comparison unambiguous.
 */
const arbIsoDate = fc
  .date({
    min: new Date(Date.UTC(1700, 0, 1)),
    max: new Date(Date.UTC(2200, 11, 31)),
    noInvalidDate: true,
  })
  .map((d) => {
    // Truncate to the UTC calendar day so the ISO input has day precision.
    const utcMidnight = new Date(
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
    );
    return utcMidnight.toISOString();
  });

describe('jalali helpers — formatJalali day-precision round-trip (Property 12)', () => {
  // Feature: ui-ux-overhaul, Property 12: formatJalali day-precision round-trip with Persian digits
  it('formats to the Persian-digit Jalali shape and round-trips at day precision (UTC)', () => {
    fc.assert(
      fc.property(arbIsoDate, (iso) => {
        const formatted = formatJalali(iso);

        // (1) Output matches the Persian-digit Jalali shape.
        expect(formatted).toMatch(JALALI_SHAPE);

        // (2) parseJalali(formatJalali(iso)) truncated to day equals iso
        //     truncated to day. formatJalali reads in UTC, so compare in UTC.
        const roundTripDay = parseJalali(formatted).format('YYYY-MM-DD');
        const isoDay = dayjs.utc(iso).format('YYYY-MM-DD');
        expect(roundTripDay).toBe(isoDay);
      }),
      { numRuns: 100 },
    );
  });
});
