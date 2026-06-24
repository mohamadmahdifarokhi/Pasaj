"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PERSIAN_WEEKDAYS = exports.PERSIAN_MONTHS = void 0;
exports.toJalaliComponents = toJalaliComponents;
exports.toJalali = toJalali;
exports.formatJalali = formatJalali;
exports.formatJalaliLong = formatJalaliLong;
exports.formatJalaliFull = formatJalaliFull;
exports.formatJalaliDateTime = formatJalaliDateTime;
exports.formatJalaliShort = formatJalaliShort;
exports.formatJalaliRelative = formatJalaliRelative;
exports.getPersianMonthName = getPersianMonthName;
exports.getPersianWeekday = getPersianWeekday;
exports.isValidJalaliDate = isValidJalaliDate;
exports.isJalaliLeapYear = isJalaliLeapYear;
exports.toGregorian = toGregorian;
exports.nowJalali = nowJalali;
exports.nowJalaliDateTime = nowJalaliDateTime;
let moment;
try {
    moment = require('jalali-moment');
    if (moment && typeof moment !== 'function' && typeof moment.default === 'function') {
        moment = moment.default;
    }
}
catch {
    moment = (date) => ({
        locale: () => ({
            jYear: () => date.getFullYear(),
            jMonth: () => date.getMonth(),
            jDate: () => date.getDate(),
            day: () => date.getDay(),
            format: (fmt) => date.toISOString(),
            toDate: () => date,
        }),
        format: (fmt) => date.toISOString(),
        toDate: () => date,
    });
    moment.isMoment = () => false;
}
const persian_utils_1 = require("./persian.utils");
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
];
exports.PERSIAN_MONTHS = PERSIAN_MONTHS;
const PERSIAN_WEEKDAYS = [
    'شنبه',
    'یکشنبه',
    'دوشنبه',
    'سه‌شنبه',
    'چهارشنبه',
    'پنجشنبه',
    'جمعه',
];
exports.PERSIAN_WEEKDAYS = PERSIAN_WEEKDAYS;
function toJalaliComponents(date) {
    const m = moment(date).locale('fa');
    return {
        year: m.jYear(),
        month: m.jMonth() + 1,
        day: m.jDate(),
    };
}
function toJalali(date) {
    const { year, month, day } = toJalaliComponents(date);
    const formatted = `${year}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`;
    return (0, persian_utils_1.toPersianDigits)(formatted);
}
function formatJalali(date, format) {
    const m = moment(date).locale('fa');
    const formatted = m.format(format);
    return (0, persian_utils_1.toPersianDigits)(formatted);
}
function formatJalaliLong(date) {
    const { year, month, day } = toJalaliComponents(date);
    const monthName = PERSIAN_MONTHS[month - 1];
    return `${(0, persian_utils_1.toPersianDigits)(String(day))} ${monthName} ${(0, persian_utils_1.toPersianDigits)(String(year))}`;
}
function formatJalaliFull(date) {
    const m = moment(date).locale('fa');
    const weekdayIndex = m.day();
    const persianWeekdayIndex = (weekdayIndex + 1) % 7;
    const weekday = PERSIAN_WEEKDAYS[persianWeekdayIndex];
    const { year, month, day } = toJalaliComponents(date);
    const monthName = PERSIAN_MONTHS[month - 1];
    return `${weekday} ${(0, persian_utils_1.toPersianDigits)(String(day))} ${monthName} ${(0, persian_utils_1.toPersianDigits)(String(year))}`;
}
function formatJalaliDateTime(date) {
    const datePart = formatJalaliLong(date);
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const timePart = (0, persian_utils_1.toPersianDigits)(`${hours}:${minutes}`);
    return `${datePart} - ${timePart}`;
}
function formatJalaliShort(date) {
    const { month, day } = toJalaliComponents(date);
    const monthName = PERSIAN_MONTHS[month - 1];
    return `${(0, persian_utils_1.toPersianDigits)(String(day))} ${monthName}`;
}
function formatJalaliRelative(date) {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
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
        return `${(0, persian_utils_1.toPersianDigits)(String(diffMinutes))} دقیقه پیش`;
    }
    if (diffHours < 24) {
        return `${(0, persian_utils_1.toPersianDigits)(String(diffHours))} ساعت پیش`;
    }
    if (diffDays === 1) {
        return 'دیروز';
    }
    if (diffDays < 7) {
        return `${(0, persian_utils_1.toPersianDigits)(String(diffDays))} روز پیش`;
    }
    if (diffDays < 30) {
        const weeks = Math.floor(diffDays / 7);
        return `${(0, persian_utils_1.toPersianDigits)(String(weeks))} هفته پیش`;
    }
    return formatJalaliLong(date);
}
function getPersianMonthName(month) {
    if (month < 1 || month > 12) {
        throw new Error(`Invalid month number: ${month}. Must be between 1 and 12.`);
    }
    return PERSIAN_MONTHS[month - 1];
}
function getPersianWeekday(date) {
    const m = moment(date).locale('fa');
    const weekdayIndex = m.day();
    const persianWeekdayIndex = (weekdayIndex + 1) % 7;
    return PERSIAN_WEEKDAYS[persianWeekdayIndex];
}
function isValidJalaliDate(year, month, day) {
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
        return false;
    }
    if (month < 1 || month > 12) {
        return false;
    }
    if (day < 1) {
        return false;
    }
    if (month <= 6 && day > 31) {
        return false;
    }
    if (month >= 7 && month <= 11 && day > 30) {
        return false;
    }
    if (month === 12) {
        const isLeap = isJalaliLeapYear(year);
        if (day > (isLeap ? 30 : 29)) {
            return false;
        }
    }
    return true;
}
function isJalaliLeapYear(year) {
    const leapYears = [1, 5, 9, 13, 17, 22, 26, 30];
    const mod = ((year % 2820) + 2820) % 2820;
    const cycle = mod % 33;
    return leapYears.includes(cycle);
}
function toGregorian(jalaliDate) {
    const normalised = jalaliDate.replace(/[۰-۹]/g, (ch) => {
        const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
        const idx = persianDigits.indexOf(ch);
        return idx !== -1 ? idx.toString() : ch;
    });
    const match = normalised.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
    if (!match) {
        throw new Error(`Invalid Jalali date format: "${jalaliDate}". Expected YYYY/MM/DD.`);
    }
    const year = parseInt(match[1], 10);
    const month = parseInt(match[2], 10);
    const day = parseInt(match[3], 10);
    if (!isValidJalaliDate(year, month, day)) {
        throw new Error(`Invalid Jalali date: "${jalaliDate}". Year=${year}, Month=${month}, Day=${day} is not a valid date.`);
    }
    const m = moment(`${year}/${month}/${day}`, 'jYYYY/jM/jD');
    return m.toDate();
}
function nowJalali() {
    return toJalali(new Date());
}
function nowJalaliDateTime() {
    return formatJalaliDateTime(new Date());
}
//# sourceMappingURL=date.utils.js.map