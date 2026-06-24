/**
 * Persian/Farsi text utilities for RTL support
 */

/**
 * Normalize Persian/Arabic characters to standard Persian
 * Converts Arabic ي to Persian ی and Arabic ك to Persian ک
 */
export function normalizePersianText(text: string): string {
  return text
    .replace(/ي/g, 'ی') // Arabic Yeh to Persian Yeh
    .replace(/ك/g, 'ک') // Arabic Kaf to Persian Kaf
    .replace(/ە/g, 'ه') // Kurdish Heh to Persian Heh
    .replace(/\u200C+/g, '\u200C') // Normalize multiple ZWNJ to single
    .trim();
}

/**
 * Remove diacritics (harakat) from Persian text
 */
export function removePersianDiacritics(text: string): string {
  return text.replace(/[\u064B-\u065F]/g, '');
}

/**
 * Convert English digits to Persian digits
 */
export function toPersianDigits(text: string): string {
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return text.replace(/\d/g, (digit) => persianDigits[parseInt(digit, 10)] ?? digit);
}

/**
 * Convert Persian digits to English digits
 */
export function toEnglishDigits(text: string): string {
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return text.replace(/[۰-۹]/g, (digit) => {
    const index = persianDigits.indexOf(digit);
    return index !== -1 ? index.toString() : digit;
  });
}

/**
 * Check if text contains Persian characters
 */
export function hasPersianCharacters(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

/**
 * Persian thousand separator character (٬ - Arabic thousands separator U+066C)
 */
export const PERSIAN_THOUSAND_SEPARATOR = '٬';

/**
 * Persian decimal separator character (٫ - Arabic decimal separator U+066B)
 */
export const PERSIAN_DECIMAL_SEPARATOR = '٫';

/**
 * Format a number with Persian digits and Persian thousand separators.
 *
 * Converts all digits to Persian (۰-۹) and uses the Persian/Arabic
 * thousand separator (٬) for grouping.
 *
 * @param value - The number to format
 * @returns Formatted string with Persian digits and thousand separators
 *
 * Requirements: 18.4
 */
export function formatPersianNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return toPersianDigits(String(value));
  }

  const isNegative = value < 0;
  const absValue = Math.abs(value);

  // Split into integer and decimal parts
  const parts = absValue.toString().split('.');
  const integerPart = parts[0];
  const decimalPart = parts[1];

  // Add thousand separators to integer part
  const withSeparators = addThousandSeparators(integerPart);

  // Build the result
  let result = withSeparators;
  if (decimalPart !== undefined) {
    result += PERSIAN_DECIMAL_SEPARATOR + toPersianDigits(decimalPart);
  } else {
    result = toPersianDigits(result.replace(/\d/g, (d) => d)); // ensure we convert
  }

  // Convert integer part digits to Persian
  result = toPersianDigits(result);

  if (isNegative) {
    result = '-' + result;
  }

  return result;
}

/**
 * Format a number as Persian integer (no decimal places), with thousand separators.
 *
 * @param value - The number to format (decimals are truncated)
 * @returns Formatted integer string with Persian digits and thousand separators
 *
 * Requirements: 18.4
 */
export function formatPersianInteger(value: number): string {
  return formatPersianNumber(Math.trunc(value));
}

/**
 * Format a number with a specific number of decimal places in Persian.
 *
 * @param value - The number to format
 * @param decimalPlaces - Number of decimal places to show
 * @returns Formatted string with Persian digits, thousand separators, and fixed decimals
 *
 * Requirements: 18.4
 */
export function formatPersianDecimal(value: number, decimalPlaces: number): string {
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
    result += PERSIAN_DECIMAL_SEPARATOR + toPersianDigits(decimalPart);
  }

  if (isNegative) {
    result = '-' + result;
  }

  return result;
}

/**
 * Format a percentage value in Persian.
 *
 * @param value - The percentage value (e.g. 75.5 for 75.5%)
 * @param decimalPlaces - Number of decimal places (default: 0)
 * @returns Formatted percentage string with Persian digits and ٪ symbol
 *
 * Requirements: 18.4
 */
export function formatPersianPercent(value: number, decimalPlaces: number = 0): string {
  if (!Number.isFinite(value)) {
    return toPersianDigits(String(value)) + '٪';
  }

  const formatted = decimalPlaces > 0
    ? formatPersianDecimal(value, decimalPlaces)
    : formatPersianNumber(Math.round(value));

  return formatted + '٪';
}

/**
 * Format a file size in Persian with appropriate unit.
 *
 * @param bytes - Size in bytes
 * @returns Formatted size string with Persian digits and unit
 *
 * Requirements: 18.4
 */
export function formatPersianFileSize(bytes: number): string {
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

  // Show decimals only for non-byte units and when there's a fractional part
  if (unitIndex === 0) {
    return `${formatPersianNumber(Math.round(size))} ${units[unitIndex]}`;
  }

  // Use up to 2 decimal places, but trim trailing zeros
  const rounded = Math.round(size * 100) / 100;
  if (rounded === Math.floor(rounded)) {
    return `${formatPersianNumber(rounded)} ${units[unitIndex]}`;
  }
  return `${formatPersianDecimal(rounded, 2).replace(/[۰]+$/, '').replace(/٫$/, '')} ${units[unitIndex]}`;
}

/**
 * Format Persian currency (Iranian Rial)
 *
 * @param amount - Amount in Rials
 * @returns Formatted currency string with Persian digits, thousand separators, and ریال suffix
 *
 * Requirements: 18.4, 18.5
 */
export function formatPersianCurrency(amount: number): string {
  return `${formatPersianNumber(Math.round(amount))} ریال`;
}

/**
 * Format Persian currency in Toman (1 Toman = 10 Rial)
 *
 * @param amountInRials - Amount in Rials
 * @returns Formatted currency string with Persian digits, thousand separators, and تومان suffix
 *
 * Requirements: 18.4, 18.5
 */
export function formatPersianToman(amountInRials: number): string {
  const toman = Math.round(amountInRials / 10);
  return `${formatPersianNumber(toman)} تومان`;
}

/**
 * Add thousand separators to an integer string (using Persian separator ٬).
 * Internal helper function.
 *
 * @param intStr - String of digits representing the integer part
 * @returns String with thousand separators inserted
 */
function addThousandSeparators(intStr: string): string {
  if (intStr.length <= 3) {
    return intStr;
  }

  let result = '';
  let count = 0;

  for (let i = intStr.length - 1; i >= 0; i--) {
    if (count > 0 && count % 3 === 0) {
      result = PERSIAN_THOUSAND_SEPARATOR + result;
    }
    result = intStr[i] + result;
    count++;
  }

  return result;
}

/**
 * Get text direction based on content
 */
export function getTextDirection(text: string): 'rtl' | 'ltr' {
  return hasPersianCharacters(text) ? 'rtl' : 'ltr';
}
