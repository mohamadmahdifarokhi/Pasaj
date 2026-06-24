declare const PERSIAN_MONTHS: readonly ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
declare const PERSIAN_WEEKDAYS: readonly ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
export interface JalaliDate {
    year: number;
    month: number;
    day: number;
}
export declare function toJalaliComponents(date: Date): JalaliDate;
export declare function toJalali(date: Date): string;
export declare function formatJalali(date: Date, format: string): string;
export declare function formatJalaliLong(date: Date): string;
export declare function formatJalaliFull(date: Date): string;
export declare function formatJalaliDateTime(date: Date): string;
export declare function formatJalaliShort(date: Date): string;
export declare function formatJalaliRelative(date: Date): string;
export declare function getPersianMonthName(month: number): string;
export declare function getPersianWeekday(date: Date): string;
export declare function isValidJalaliDate(year: number, month: number, day: number): boolean;
export declare function isJalaliLeapYear(year: number): boolean;
export declare function toGregorian(jalaliDate: string): Date;
export declare function nowJalali(): string;
export declare function nowJalaliDateTime(): string;
export { PERSIAN_MONTHS, PERSIAN_WEEKDAYS };
//# sourceMappingURL=date.utils.d.ts.map