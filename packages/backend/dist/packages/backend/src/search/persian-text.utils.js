"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizePersianForSearch = normalizePersianForSearch;
exports.removePersianDiacritics = removePersianDiacritics;
exports.preparePersianTextForIndexing = preparePersianTextForIndexing;
exports.preparePersianSearchQuery = preparePersianSearchQuery;
exports.hasPersianCharacters = hasPersianCharacters;
exports.tokenizePersianText = tokenizePersianText;
exports.stemPersianWord = stemPersianWord;
exports.generatePersianSearchVariations = generatePersianSearchVariations;
function normalizePersianForSearch(text) {
    if (!text)
        return '';
    return (text
        .replace(/ي/g, 'ی')
        .replace(/ك/g, 'ک')
        .replace(/ە/g, 'ه')
        .replace(/[أإآ]/g, 'ا')
        .replace(/ؤ/g, 'و')
        .replace(/ئ/g, 'ی')
        .replace(/[\u064B-\u065F]/g, '')
        .replace(/\u200C+/g, '\u200C')
        .replace(/[\u200B\u200D\u200E\u200F\uFEFF]/g, '')
        .replace(/\s+/g, ' ')
        .trim());
}
function removePersianDiacritics(text) {
    if (!text)
        return '';
    return text.replace(/[\u064B-\u065F]/g, '');
}
function preparePersianTextForIndexing(text) {
    if (!text)
        return '';
    let normalized = normalizePersianForSearch(text);
    normalized = normalized.toLowerCase();
    return normalized;
}
function preparePersianSearchQuery(query) {
    return preparePersianTextForIndexing(query);
}
function hasPersianCharacters(text) {
    return /[\u0600-\u06FF]/.test(text);
}
function tokenizePersianText(text) {
    if (!text)
        return [];
    const normalized = normalizePersianForSearch(text);
    const tokens = normalized.split(/[\s،؛.!؟]+/);
    return tokens.filter((token) => token.length >= 2);
}
function stemPersianWord(word) {
    if (!word || word.length < 3)
        return word;
    const normalized = normalizePersianForSearch(word);
    const suffixes = [
        '‌ها',
        '‌های',
        'ها',
        'های',
        'ان',
        'ات',
        'ین',
        'ی',
        'م',
        'ت',
        'ش',
        'مان',
        'تان',
        'شان',
    ];
    for (const suffix of suffixes) {
        if (normalized.endsWith(suffix) && normalized.length > suffix.length + 2) {
            let result = normalized.slice(0, -suffix.length);
            result = result.replace(/\u200C+$/, '');
            return result;
        }
    }
    return normalized.replace(/\u200C+$/, '');
}
function generatePersianSearchVariations(text) {
    const variations = new Set();
    const normalized = normalizePersianForSearch(text);
    variations.add(normalized);
    variations.add(normalized.replace(/\u200C/g, ''));
    variations.add(normalized.replace(/\u200C/g, ' '));
    const tokens = tokenizePersianText(text);
    const stemmed = tokens.map(stemPersianWord).join(' ');
    if (stemmed !== normalized) {
        variations.add(stemmed);
    }
    return Array.from(variations);
}
//# sourceMappingURL=persian-text.utils.js.map