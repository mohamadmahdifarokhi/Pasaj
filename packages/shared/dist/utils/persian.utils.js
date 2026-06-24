"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizePersianText = normalizePersianText;
exports.removePersianDiacritics = removePersianDiacritics;
exports.toPersianDigits = toPersianDigits;
exports.toEnglishDigits = toEnglishDigits;
exports.hasPersianCharacters = hasPersianCharacters;
exports.formatPersianCurrency = formatPersianCurrency;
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
function formatPersianCurrency(amount) {
    const formatted = amount.toLocaleString('fa-IR');
    return `${toPersianDigits(formatted)} ریال`;
}
function getTextDirection(text) {
    return hasPersianCharacters(text) ? 'rtl' : 'ltr';
}
//# sourceMappingURL=persian.utils.js.map