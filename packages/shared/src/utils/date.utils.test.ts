/**
 * Unit tests for Persian/Jalali date utilities
 *
 * Requirements: 18.3 (Persian calendar support), 18.4 (Persian numerals)
 */

import {
  toJalali,
  toJalaliComponents,
  formatJalali,
  formatJalaliLong,
  formatJalaliFull,
  formatJalaliDateTime,
  formatJalaliShort,
  formatJalaliRelative,
  toGregorian,
  getPersianMonthName,
  getPersianWeekday,
  isValidJalaliDate,
  isJalaliLeapYear,
  PERSIAN_MONTHS,
  PERSIAN_WEEKDAYS,
} from './date.utils';

// ─── toJalaliComponents ──────────────────────────────────────────────────────

describe('toJalaliComponents', () => {
  it('returns correct Jalali components for a known date', () => {
    // 2024-03-20 (Gregorian) = 1403/01/01 (Jalali - Nowruz)
    const result = toJalaliComponents(new Date(2024, 2, 20)); // March 20, 2024 local
    expect(result).toEqual({ year: 1403, month: 1, day: 1 });
  });

  it('returns correct components for end of year', () => {
    // 2024-03-19 (Gregorian) = 1402/12/29 (Jalali - last day of 1402)
    const result = toJalaliComponents(new Date(2024, 2, 19));
    expect(result).toEqual({ year: 1402, month: 12, day: 29 });
  });
});

// ─── toJalali ────────────────────────────────────────────────────────────────

describe('toJalali', () => {
  it('converts a known Gregorian date to the correct Jalali date', () => {
    // April 3, 2024 local = 1403/01/15 Jalali
    const result = toJalali(new Date(2024, 3, 3));
    expect(result).toBe('۱۴۰۳/۰۱/۱۵');
  });

  it('uses Persian numerals (۰–۹) in the output', () => {
    const result = toJalali(new Date(2024, 3, 3));
    // Should contain only Persian digits and slashes
    expect(result).toMatch(/^[۰-۹/]+$/);
  });

  it('formats the date as YYYY/MM/DD with zero-padded month and day', () => {
    // March 20, 2024 local = 1403/01/01 Jalali (Nowruz)
    const result = toJalali(new Date(2024, 2, 20));
    expect(result).toBe('۱۴۰۳/۰۱/۰۱');
  });

  it('handles the Nowruz (Persian New Year) boundary correctly', () => {
    // March 19, 2024 = last day of 1402
    const lastDay = toJalali(new Date(2024, 2, 19));
    // March 20, 2024 = first day of 1403
    const newYear = toJalali(new Date(2024, 2, 20));
    expect(lastDay).toBe('۱۴۰۲/۱۲/۲۹');
    expect(newYear).toBe('۱۴۰۳/۰۱/۰۱');
  });

  it('handles dates in the distant past', () => {
    // January 1, 1970 local = 1348/10/11 Jalali
    const result = toJalali(new Date(1970, 0, 1));
    expect(result).toBe('۱۳۴۸/۱۰/۱۱');
  });
});

// ─── formatJalali ────────────────────────────────────────────────────────────

describe('formatJalali', () => {
  // April 3, 2024 local = 1403/01/15 Jalali
  const testDate = new Date(2024, 3, 3);

  it('formats with YYYY/MM/DD pattern', () => {
    expect(formatJalali(testDate, 'YYYY/MM/DD')).toBe('۱۴۰۳/۰۱/۱۵');
  });

  it('formats with DD-MM-YYYY pattern', () => {
    expect(formatJalali(testDate, 'DD-MM-YYYY')).toBe('۱۵-۰۱-۱۴۰۳');
  });

  it('formats year only', () => {
    expect(formatJalali(testDate, 'YYYY')).toBe('۱۴۰۳');
  });

  it('formats month only (zero-padded)', () => {
    expect(formatJalali(testDate, 'MM')).toBe('۰۱');
  });

  it('formats day only (zero-padded)', () => {
    expect(formatJalali(testDate, 'DD')).toBe('۱۵');
  });

  it('converts all numeric tokens to Persian numerals', () => {
    const result = formatJalali(testDate, 'YYYY/MM/DD');
    // No ASCII digits should appear in the output
    expect(result).not.toMatch(/[0-9]/);
  });

  it('preserves non-numeric characters in the format string', () => {
    const result = formatJalali(testDate, 'YYYY/MM/DD');
    expect(result).toContain('/');
  });
});

// ─── formatJalaliLong ────────────────────────────────────────────────────────

describe('formatJalaliLong', () => {
  it('formats date with Persian month name', () => {
    // April 3, 2024 = 15 Farvardin 1403
    const result = formatJalaliLong(new Date(2024, 3, 3));
    expect(result).toBe('۱۵ فروردین ۱۴۰۳');
  });

  it('formats date in Shahrivar correctly', () => {
    // September 10, 2024 = 20 Shahrivar 1403
    const result = formatJalaliLong(new Date(2024, 8, 10));
    expect(result).toContain('شهریور');
    expect(result).toContain('۱۴۰۳');
  });
});

// ─── formatJalaliFull ────────────────────────────────────────────────────────

describe('formatJalaliFull', () => {
  it('includes weekday name in the output', () => {
    const result = formatJalaliFull(new Date(2024, 3, 3));
    // Should contain a Persian weekday name
    const hasWeekday = PERSIAN_WEEKDAYS.some((day) => result.includes(day));
    expect(hasWeekday).toBe(true);
  });

  it('includes month name in the output', () => {
    const result = formatJalaliFull(new Date(2024, 3, 3));
    expect(result).toContain('فروردین');
  });

  it('includes year in Persian numerals', () => {
    const result = formatJalaliFull(new Date(2024, 3, 3));
    expect(result).toContain('۱۴۰۳');
  });
});

// ─── formatJalaliDateTime ────────────────────────────────────────────────────

describe('formatJalaliDateTime', () => {
  it('includes date and time separated by dash', () => {
    const date = new Date(2024, 3, 3, 14, 30);
    const result = formatJalaliDateTime(date);
    expect(result).toContain(' - ');
    expect(result).toContain('۱۴:۳۰');
    expect(result).toContain('فروردین');
  });

  it('zero-pads hours and minutes', () => {
    const date = new Date(2024, 3, 3, 5, 7);
    const result = formatJalaliDateTime(date);
    expect(result).toContain('۰۵:۰۷');
  });
});

// ─── formatJalaliShort ───────────────────────────────────────────────────────

describe('formatJalaliShort', () => {
  it('returns day and month name without year', () => {
    const result = formatJalaliShort(new Date(2024, 3, 3));
    expect(result).toBe('۱۵ فروردین');
  });
});

// ─── formatJalaliRelative ────────────────────────────────────────────────────

describe('formatJalaliRelative', () => {
  it('returns "لحظاتی پیش" for very recent dates', () => {
    const now = new Date();
    const recent = new Date(now.getTime() - 30 * 1000); // 30 seconds ago
    expect(formatJalaliRelative(recent)).toBe('لحظاتی پیش');
  });

  it('returns minutes ago for dates within the hour', () => {
    const now = new Date();
    const fiveMinAgo = new Date(now.getTime() - 5 * 60 * 1000);
    const result = formatJalaliRelative(fiveMinAgo);
    expect(result).toContain('دقیقه پیش');
    expect(result).toContain('۵');
  });

  it('returns hours ago for dates within the day', () => {
    const now = new Date();
    const threeHoursAgo = new Date(now.getTime() - 3 * 60 * 60 * 1000);
    const result = formatJalaliRelative(threeHoursAgo);
    expect(result).toContain('ساعت پیش');
    expect(result).toContain('۳');
  });

  it('returns "دیروز" for yesterday', () => {
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    expect(formatJalaliRelative(yesterday)).toBe('دیروز');
  });

  it('returns days ago for dates within the week', () => {
    const now = new Date();
    const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
    const result = formatJalaliRelative(threeDaysAgo);
    expect(result).toContain('روز پیش');
    expect(result).toContain('۳');
  });

  it('returns weeks ago for dates within the month', () => {
    const now = new Date();
    const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
    const result = formatJalaliRelative(twoWeeksAgo);
    expect(result).toContain('هفته پیش');
    expect(result).toContain('۲');
  });

  it('returns full date for dates older than a month', () => {
    const now = new Date();
    const twoMonthsAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);
    const result = formatJalaliRelative(twoMonthsAgo);
    // Should contain a month name
    const hasMonth = PERSIAN_MONTHS.some((m) => result.includes(m));
    expect(hasMonth).toBe(true);
  });

  it('returns full date for future dates', () => {
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const result = formatJalaliRelative(future);
    const hasMonth = PERSIAN_MONTHS.some((m) => result.includes(m));
    expect(hasMonth).toBe(true);
  });
});

// ─── toGregorian ─────────────────────────────────────────────────────────────

describe('toGregorian', () => {
  it('converts a Jalali date string (ASCII digits) to the correct Gregorian date', () => {
    const result = toGregorian('1403/01/15');
    expect(result.getFullYear()).toBe(2024);
    expect(result.getMonth()).toBe(3); // April (0-indexed)
    expect(result.getDate()).toBe(3);
  });

  it('converts a Jalali date string with Persian digits to the correct Gregorian date', () => {
    const result = toGregorian('۱۴۰۳/۰۱/۱۵');
    expect(result.getFullYear()).toBe(2024);
    expect(result.getMonth()).toBe(3);
    expect(result.getDate()).toBe(3);
  });

  it('handles the Persian New Year (1403/01/01)', () => {
    const result = toGregorian('1403/01/01');
    expect(result.getFullYear()).toBe(2024);
    expect(result.getMonth()).toBe(2); // March (0-indexed)
    expect(result.getDate()).toBe(20);
  });

  it('throws an error for an invalid date string', () => {
    expect(() => toGregorian('not-a-date')).toThrow(/Invalid Jalali date format/);
  });

  it('throws an error for an out-of-range month', () => {
    expect(() => toGregorian('1403/13/01')).toThrow(/Invalid Jalali date/);
  });

  it('throws an error for day 31 in months 7-12', () => {
    expect(() => toGregorian('1403/07/31')).toThrow(/Invalid Jalali date/);
  });

  it('throws an error for day 30 in Esfand of non-leap year', () => {
    // 1402 is not a leap year
    expect(() => toGregorian('1402/12/30')).toThrow(/Invalid Jalali date/);
  });

  it('accepts day 30 in Esfand of a leap year', () => {
    // 1403 is a leap year
    expect(() => toGregorian('1403/12/30')).not.toThrow();
  });
});

// ─── getPersianMonthName ─────────────────────────────────────────────────────

describe('getPersianMonthName', () => {
  it('returns فروردین for month 1', () => {
    expect(getPersianMonthName(1)).toBe('فروردین');
  });

  it('returns اسفند for month 12', () => {
    expect(getPersianMonthName(12)).toBe('اسفند');
  });

  it('throws for month 0', () => {
    expect(() => getPersianMonthName(0)).toThrow();
  });

  it('throws for month 13', () => {
    expect(() => getPersianMonthName(13)).toThrow();
  });
});

// ─── getPersianWeekday ───────────────────────────────────────────────────────

describe('getPersianWeekday', () => {
  it('returns a valid Persian weekday name', () => {
    const result = getPersianWeekday(new Date(2024, 3, 3));
    expect(PERSIAN_WEEKDAYS).toContain(result);
  });
});

// ─── isValidJalaliDate ───────────────────────────────────────────────────────

describe('isValidJalaliDate', () => {
  it('returns true for valid dates', () => {
    expect(isValidJalaliDate(1403, 1, 1)).toBe(true);
    expect(isValidJalaliDate(1403, 6, 31)).toBe(true);
    expect(isValidJalaliDate(1403, 7, 30)).toBe(true);
  });

  it('returns false for invalid month', () => {
    expect(isValidJalaliDate(1403, 0, 1)).toBe(false);
    expect(isValidJalaliDate(1403, 13, 1)).toBe(false);
  });

  it('returns false for invalid day', () => {
    expect(isValidJalaliDate(1403, 1, 0)).toBe(false);
    expect(isValidJalaliDate(1403, 1, 32)).toBe(false);
    expect(isValidJalaliDate(1403, 7, 31)).toBe(false);
  });

  it('validates Esfand days based on leap year', () => {
    // 1403 is a leap year
    expect(isValidJalaliDate(1403, 12, 30)).toBe(true);
    // 1402 is not a leap year
    expect(isValidJalaliDate(1402, 12, 30)).toBe(false);
    expect(isValidJalaliDate(1402, 12, 29)).toBe(true);
  });
});

// ─── isJalaliLeapYear ────────────────────────────────────────────────────────

describe('isJalaliLeapYear', () => {
  it('identifies known leap years', () => {
    // Known Jalali leap years
    expect(isJalaliLeapYear(1399)).toBe(true);
    expect(isJalaliLeapYear(1403)).toBe(true);
  });

  it('identifies known non-leap years', () => {
    expect(isJalaliLeapYear(1400)).toBe(false);
    expect(isJalaliLeapYear(1401)).toBe(false);
    expect(isJalaliLeapYear(1402)).toBe(false);
  });
});

// ─── Round-trip ──────────────────────────────────────────────────────────────

describe('toJalali / toGregorian round-trip', () => {
  const dates = [
    new Date(2024, 3, 3),   // April 3, 2024
    new Date(2024, 2, 20),  // March 20, 2024 (Nowruz)
    new Date(2000, 0, 1),   // Jan 1, 2000
    new Date(1999, 11, 31), // Dec 31, 1999
    new Date(2023, 5, 15),  // June 15, 2023
  ];

  it.each(dates)(
    'round-trips %s back to the same calendar day',
    (original) => {
      const jalali = toJalali(original);
      // Convert Persian digits back to ASCII for toGregorian
      const asciiJalali = jalali.replace(/[۰-۹]/g, (ch) => {
        const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
        return persianDigits.indexOf(ch).toString();
      });
      const back = toGregorian(asciiJalali);

      expect(back.getFullYear()).toBe(original.getFullYear());
      expect(back.getMonth()).toBe(original.getMonth());
      expect(back.getDate()).toBe(original.getDate());
    },
  );
});
