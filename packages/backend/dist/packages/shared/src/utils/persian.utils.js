"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PERSIAN_DECIMAL_SEPARATOR = exports.PERSIAN_THOUSAND_SEPARATOR = void 0;
exports.normalizePersianText = normalizePersianText;
exports.removePersianDiacritics = removePersianDiacritics;
exports.toPersianDigits = toPersianDigits;
exports.toEnglishDigits = toEnglishDigits;
exports.hasPersianCharacters = hasPersianCharacters;
exports.formatPersianNumber = formatPersianNumber;
exports.formatPersianInteger = formatPersianInteger;
exports.formatPersianDecimal = formatPersianDecimal;
exports.formatPersianPercent = formatPersianPercent;
exports.formatPersianFileSize = formatPersianFileSize;
exports.formatPersianCurrency = formatPersianCurrency;
exports.formatPersianToman = formatPersianToman;
exports.getTextDirection = getTextDirection;
function normalizePersianText(text) {
    return text
        .replace(/ي/g, 'ی')
        .replace(/ك/g, 'ک')
        .replace(/ە/g, 'ه')
        .replace(/\u200C+/g, '\u200C')
        .trim();
}
function removePersianDiacritics(text) {
    return text.replace(/[\u064B-\u065F]/g, '');
}
function toPersianDigits(text) {
    const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    return text.replace(/\d/g, (digit) => persianDigits[parseInt(digit, 10)] ?? digit);
}
function toEnglishDigits(text) {
    const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    return text.replace(/[۰-۹]/g, (digit) => {
        const index = persianDigits.indexOf(digit);
        return index !== -1 ? index.toString() : digit;
    });
}
function hasPersianCharacters(text) {
    return /[\u0600-\u06FF]/.test(text);
}
exports.PERSIAN_THOUSAND_SEPARATOR = '٬';
exports.PERSIAN_DECIMAL_SEPARATOR = '٫';
function formatPersianNumber(value) {
    if (!Number.isFinite(value)) {
        return toPersianDigits(String(value));
    }
    const isNegative = value < 0;
    const absValue = Math.abs(value);
    const parts = absValue.toString().split('.');
    const integerPart = parts[0];
    const decimalPart = parts[1];
    const withSeparators = addThousandSeparators(integerPart);
    let result = withSeparators;
    if (decimalPart !== undefined) {
        result += exports.PERSIAN_DECIMAL_SEPARATOR + toPersianDigits(decimalPart);
    }
    else {
        result = toPersianDigits(result.replace(/\d/g, (d) => d));
    }
    result = toPersianDigits(result);
    if (isNegative) {
        result = '-' + result;
    }
    return result;
}
function formatPersianInteger(value) {
    return formatPersianNumber(Math.trunc(value));
}
function formatPersianDecimal(value, decimalPlaces) {
    if (!Number.isFinite(value)) {
        return toPersianDigits(String(value));
    }
    const isNegative = value < 0;
    const absValue = Math.abs(value);
    const fixed = absValue.toFixed(decimalPlaces);
    const parts = fixed.split('.');
    const integerPart = parts[0];
    const decimalPart = parts[1];
    const withSeparators = addThousandSeparators(integerPart);
    let result = toPersianDigits(withSeparators);
    if (decimalPart !== undefined && decimalPlaces > 0) {
        result += exports.PERSIAN_DECIMAL_SEPARATOR + toPersianDigits(decimalPart);
    }
    if (isNegative) {
        result = '-' + result;
    }
    return result;
}
function formatPersianPercent(value, decimalPlaces = 0) {
    if (!Number.isFinite(value)) {
        return toPersianDigits(String(value)) + '٪';
    }
    const formatted = decimalPlaces > 0
        ? formatPersianDecimal(value, decimalPlaces)
        : formatPersianNumber(Math.round(value));
    return formatted + '٪';
}
function formatPersianFileSize(bytes) {
    if (bytes < 0) {
        return formatPersianFileSize(0);
    }
    const units = ['بایت', 'کیلوبایت', 'مگابایت', 'گیگابایت', 'ترابایت'];
    let unitIndex = 0;
    let size = bytes;
    while (size >= 1024 && unitIndex < units.length - 1) {
        size /= 1024;
        unitIndex++;
    }
    if (unitIndex === 0) {
        return `${formatPersianNumber(Math.round(size))} ${units[unitIndex]}`;
    }
    const rounded = Math.round(size * 100) / 100;
    if (rounded === Math.floor(rounded)) {
        return `${formatPersianNumber(rounded)} ${units[unitIndex]}`;
    }
    return `${formatPersianDecimal(rounded, 2).replace(/[۰]+$/, '').replace(/٫$/, '')} ${units[unitIndex]}`;
}
function formatPersianCurrency(amount) {
    return `${formatPersianNumber(Math.round(amount))} ریال`;
}
function formatPersianToman(amountInRials) {
    const toman = Math.round(amountInRials / 10);
    return `${formatPersianNumber(toman)} تومان`;
}
function addThousandSeparators(intStr) {
    if (intStr.length <= 3) {
        return intStr;
    }
    let result = '';
    let count = 0;
    for (let i = intStr.length - 1; i >= 0; i--) {
        if (count > 0 && count % 3 === 0) {
            result = exports.PERSIAN_THOUSAND_SEPARATOR + result;
        }
        result = intStr[i] + result;
        count++;
    }
    return result;
}
function getTextDirection(text) {
    return hasPersianCharacters(text) ? 'rtl' : 'ltr';
}
//# sourceMappingURL=persian.utils.js.map