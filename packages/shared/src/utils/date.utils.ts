/**
 * Persian/Jalali date utilities
 *
 * Provides conversion between Gregorian and Jalali (Persian) calendar dates,
 * with support for Persian numeral formatting and common date display patterns.
 *
 * Requirements: 18.3 (Persian calendar support), 18.4 (Persian numerals)
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports
let moment: any;
try {
  // jalali-moment is a dependency of @pasaj/shared — load lazily so that
  // packages which only import type-safe utilities from shared don't fail
  // if the package isn't yet installed (e.g. during Docker build ordering).
  moment = require('jalali-moment');
  // CommonJS interop: the default export may be on .default
  if (moment && typeof moment !== 'function' && typeof moment.default === 'function') {
    moment = moment.default;
  }
} catch {
  // Fall back to a minimal Gregorian stub if jalali-moment is not available
  moment = (date: Date) => ({
    locale: () => ({
      jYear: () => date.getFullYear(),
      jMonth: () => date.getMonth(),
      jDate: () => date.getDate(),
      day: () => date.getDay(),
      format: (fmt: string) => date.toISOString(),
      toDate: () => date,
    }),
    format: (fmt: string) => date.toISOString(),
    toDate: () => date,
  });
  (moment as any).isMoment = () => false;
}
import { toPersianDigits } from './persian.utils';

// Persian month names
const PERSIAN_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

// Persian weekday names
const PERSIAN_WEEKDAYS = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه',
] as const;

/**
 * Jalali date components
 */
export interface JalaliDate {
  year: number;
  month: number;
  day: number;
}

/**
 * Convert a Gregorian Date to Jalali date components.
 *
 * @param date - Gregorian Date object
 * @returns Jalali year, month, and day
 */
export function toJalaliComponents(date: Date): JalaliDate {
  const m = moment(date).locale('fa');
  return {
    year: m.jYear(),
    month: m.jMonth() + 1, // jMonth() is 0-indexed
    day: m.jDate(),
  };
}

/**
 * Convert a Gregorian Date to a Jalali date string.
 *
 * @param date - Gregorian Date object
 * @returns Formatted Jalali date string with Persian numerals, e.g. ۱۴۰۳/۰۱/۱۵
 */
export function toJalali(date: Date): string {
  const { year, month, day } = toJalaliComponents(date);
  const formatted = `${year}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`;
  return toPersianDigits(formatted);
}

/**
 * Format a Gregorian Date using a Jalali format string.
 *
 * Supported tokens (same as moment.js):
 *   jYYYY / YYYY - 4-digit Jalali year
 *   jMM / MM     - 2-digit Jalali month (zero-padded)
 *   jDD / DD     - 2-digit Jalali day (zero-padded)
 *   jM / M       - Jalali month without padding
 *   jD / D       - Jalali day without padding
 *   dddd         - Full weekday name in Persian
 *   MMMM         - Full month name in Persian
 *
 * All numeric tokens in the output are converted to Persian numerals.
 *
 * @param date   - Gregorian Date object
 * @param format - moment.js-compatible format string
 * @returns Formatted Jalali date string with Persian numerals
 */
export function formatJalali(date: Date, format: string): string {
  const m = moment(date).locale('fa');
  const formatted = m.format(format);
  return toPersianDigits(formatted);
}

/**
 * Format a date with full Persian month name.
 * Example: "۱۵ فروردین ۱۴۰۳"
 *
 * @param date - Gregorian Date object
 * @returns Formatted date with Persian month name and numerals
 */
export function formatJalaliLong(date: Date): string {
  const { year, month, day } = toJalaliComponents(date);
  const monthName = PERSIAN_MONTHS[month - 1];
  return `${toPersianDigits(String(day))} ${monthName} ${toPersianDigits(String(year))}`;
}

/**
 * Format a date with full weekday and month name.
 * Example: "شنبه ۱۵ فروردین ۱۴۰۳"
 *
 * @param date - Gregorian Date object
 * @returns Formatted date with weekday, day, month name, and year
 */
export function formatJalaliFull(date: Date): string {
  const m = moment(date).locale('fa');
  const weekdayIndex = m.day(); // 0=Sunday in moment
  // Map moment's day (0=Sun, 1=Mon, ..., 6=Sat) to Persian weekdays (0=Sat, 1=Sun, ...)
  const persianWeekdayIndex = (weekdayIndex + 1) % 7;
  const weekday = PERSIAN_WEEKDAYS[persianWeekdayIndex];
  const { year, month, day } = toJalaliComponents(date);
  const monthName = PERSIAN_MONTHS[month - 1];
  return `${weekday} ${toPersianDigits(String(day))} ${monthName} ${toPersianDigits(String(year))}`;
}

/**
 * Format a date with time in Persian.
 * Example: "۱۵ فروردین ۱۴۰۳ - ۱۴:۳۰"
 *
 * @param date - Gregorian Date object
 * @returns Formatted date with time in Persian numerals
 */
export function formatJalaliDateTime(date: Date): string {
  const datePart = formatJalaliLong(date);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const timePart = toPersianDigits(`${hours}:${minutes}`);
  return `${datePart} - ${timePart}`;
}

/**
 * Format a date as a short Jalali date.
 * Example: "۱۵ فروردین" (without year, useful for recent dates)
 *
 * @param date - Gregorian Date object
 * @returns Short formatted date with day and month name
 */
export function formatJalaliShort(date: Date): string {
  const { month, day } = toJalaliComponents(date);
  const monthName = PERSIAN_MONTHS[month - 1];
  return `${toPersianDigits(String(day))} ${monthName}`;
}

/**
 * Get a relative time description in Persian.
 * Examples: "لحظاتی پیش", "۵ دقیقه پیش", "۲ ساعت پیش", "دیروز", "۳ روز پیش"
 *
 * @param date - Gregorian Date object
 * @returns Relative time string in Persian
 */
export function formatJalaliRelative(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();

  // Future dates - just return the formatted date
  if (diffMs < 0) {
    return formatJalaliLong(date);
  }

  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSeconds < 60) {
    return 'لحظاتی پیش';
  }
  if (diffMinutes < 60) {
    return `${toPersianDigits(String(diffMinutes))} دقیقه پیش`;
  }
  if (diffHours < 24) {
    return `${toPersianDigits(String(diffHours))} ساعت پیش`;
  }
  if (diffDays === 1) {
    return 'دیروز';
  }
  if (diffDays < 7) {
    return `${toPersianDigits(String(diffDays))} روز پیش`;
  }
  if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    return `${toPersianDigits(String(weeks))} هفته پیش`;
  }

  // For older dates, return the full formatted date
  return formatJalaliLong(date);
}

/**
 * Get the Persian month name for a given month number (1-12).
 *
 * @param month - Month number (1 = Farvardin, 12 = Esfand)
 * @returns Persian month name
 * @throws Error if month is out of range
 */
export function getPersianMonthName(month: number): string {
  if (month < 1 || month > 12) {
    throw new Error(`Invalid month number: ${month}. Must be between 1 and 12.`);
  }
  return PERSIAN_MONTHS[month - 1];
}

/**
 * Get the Persian weekday name for a given date.
 *
 * @param date - Gregorian Date object
 * @returns Persian weekday name
 */
export function getPersianWeekday(date: Date): string {
  const m = moment(date).locale('fa');
  const weekdayIndex = m.day();
  const persianWeekdayIndex = (weekdayIndex + 1) % 7;
  return PERSIAN_WEEKDAYS[persianWeekdayIndex];
}

/**
 * Validate Jalali date components.
 *
 * @param year  - Jalali year
 * @param month - Jalali month (1-12)
 * @param day   - Jalali day (1-31)
 * @returns true if the date is valid
 */
export function isValidJalaliDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (month < 1 || month > 12) {
    return false;
  }
  if (day < 1) {
    return false;
  }
  // Months 1-6 have 31 days, months 7-11 have 30 days
  if (month <= 6 && day > 31) {
    return false;
  }
  if (month >= 7 && month <= 11 && day > 30) {
    return false;
  }
  // Month 12 (Esfand) has 29 days normally, 30 in leap years
  if (month === 12) {
    const isLeap = isJalaliLeapYear(year);
    if (day > (isLeap ? 30 : 29)) {
      return false;
    }
  }
  return true;
}

/**
 * Check if a Jalali year is a leap year.
 *
 * @param year - Jalali year
 * @returns true if the year is a leap year
 */
export function isJalaliLeapYear(year: number): boolean {
  // The leap year cycle for the Jalali calendar
  const leapYears = [1, 5, 9, 13, 17, 22, 26, 30];
  const mod = ((year % 2820) + 2820) % 2820;
  const cycle = mod % 33;
  return leapYears.includes(cycle);
}

/**
 * Convert a Jalali date string to a Gregorian Date object.
 *
 * Accepts dates with either Persian or ASCII digits.
 * Expected input format: YYYY/MM/DD (e.g. "1403/01/15" or "۱۴۰۳/۰۱/۱۵")
 *
 * @param jalaliDate - Jalali date string in YYYY/MM/DD format
 * @returns Gregorian Date object
 * @throws Error if the date string is invalid
 */
export function toGregorian(jalaliDate: string): Date {
  // Normalise Persian digits to ASCII so we can parse them
  const normalised = jalaliDate.replace(/[۰-۹]/g, (ch) => {
    const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    const idx = persianDigits.indexOf(ch);
    return idx !== -1 ? idx.toString() : ch;
  });

  // Validate format
  const match = normalised.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!match) {
    throw new Error(`Invalid Jalali date format: "${jalaliDate}". Expected YYYY/MM/DD.`);
  }

  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);

  // Validate date components
  if (!isValidJalaliDate(year, month, day)) {
    throw new Error(
      `Invalid Jalali date: "${jalaliDate}". Year=${year}, Month=${month}, Day=${day} is not a valid date.`,
    );
  }

  const m = moment(`${year}/${month}/${day}`, 'jYYYY/jM/jD');
  return m.toDate();
}

/**
 * Get the current date formatted in Jalali.
 *
 * @returns Current date as a Jalali string with Persian numerals
 */
export function nowJalali(): string {
  return toJalali(new Date());
}

/**
 * Get the current date and time formatted in Jalali.
 *
 * @returns Current date and time as a Jalali string with Persian numerals
 */
export function nowJalaliDateTime(): string {
  return formatJalaliDateTime(new Date());
}

// Export constants for external use
export { PERSIAN_MONTHS, PERSIAN_WEEKDAYS };
