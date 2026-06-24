/**
 * Unit tests for Persian number formatting utilities
 *
 * Requirements: 18.4 (Persian numerals and number formatting)
 */

import {
  formatPersianNumber,
  formatPersianInteger,
  formatPersianDecimal,
  formatPersianPercent,
  formatPersianFileSize,
  formatPersianCurrency,
  formatPersianToman,
  toPersianDigits,
  PERSIAN_THOUSAND_SEPARATOR,
  PERSIAN_DECIMAL_SEPARATOR,
} from './persian.utils';

// ─── formatPersianNumber ─────────────────────────────────────────────────────

describe('formatPersianNumber', () => {
  it('converts single digit numbers to Persian', () => {
    expect(formatPersianNumber(0)).toBe('۰');
    expect(formatPersianNumber(5)).toBe('۵');
    expect(formatPersianNumber(9)).toBe('۹');
  });

  it('converts multi-digit numbers without separators for numbers < 1000', () => {
    expect(formatPersianNumber(42)).toBe('۴۲');
    expect(formatPersianNumber(100)).toBe('۱۰۰');
    expect(formatPersianNumber(999)).toBe('۹۹۹');
  });

  it('adds Persian thousand separators for numbers >= 1000', () => {
    expect(formatPersianNumber(1000)).toBe('۱٬۰۰۰');
    expect(formatPersianNumber(12345)).toBe('۱۲٬۳۴۵');
    expect(formatPersianNumber(1000000)).toBe('۱٬۰۰۰٬۰۰۰');
    expect(formatPersianNumber(1234567890)).toBe('۱٬۲۳۴٬۵۶۷٬۸۹۰');
  });

  it('handles negative numbers', () => {
    expect(formatPersianNumber(-1)).toBe('-۱');
    expect(formatPersianNumber(-1000)).toBe('-۱٬۰۰۰');
    expect(formatPersianNumber(-12345)).toBe('-۱۲٬۳۴۵');
  });

  it('handles decimal numbers', () => {
    expect(formatPersianNumber(3.14)).toBe('۳٫۱۴');
    expect(formatPersianNumber(1000.5)).toBe('۱٬۰۰۰٫۵');
    expect(formatPersianNumber(0.123)).toBe('۰٫۱۲۳');
  });

  it('handles special values', () => {
    expect(formatPersianNumber(Infinity)).toBe('Infinity');
    expect(formatPersianNumber(-Infinity)).toBe('-Infinity');
    expect(formatPersianNumber(NaN)).toBe('NaN');
  });

  it('output contains no ASCII digits', () => {
    const result = formatPersianNumber(123456789);
    expect(result).not.toMatch(/[0-9]/);
  });

  it('uses the correct Persian thousand separator (٬)', () => {
    const result = formatPersianNumber(1000);
    expect(result).toContain(PERSIAN_THOUSAND_SEPARATOR);
  });

  it('uses the correct Persian decimal separator (٫)', () => {
    const result = formatPersianNumber(1.5);
    expect(result).toContain(PERSIAN_DECIMAL_SEPARATOR);
  });
});

// ─── formatPersianInteger ────────────────────────────────────────────────────

describe('formatPersianInteger', () => {
  it('truncates decimal places', () => {
    expect(formatPersianInteger(3.7)).toBe('۳');
    expect(formatPersianInteger(99.99)).toBe('۹۹');
  });

  it('formats with thousand separators', () => {
    expect(formatPersianInteger(1500)).toBe('۱٬۵۰۰');
    expect(formatPersianInteger(1000000.99)).toBe('۱٬۰۰۰٬۰۰۰');
  });

  it('handles negative values with truncation', () => {
    expect(formatPersianInteger(-3.7)).toBe('-۳');
    expect(formatPersianInteger(-1500.5)).toBe('-۱٬۵۰۰');
  });
});

// ─── formatPersianDecimal ────────────────────────────────────────────────────

describe('formatPersianDecimal', () => {
  it('formats with specified decimal places', () => {
    expect(formatPersianDecimal(3.14159, 2)).toBe('۳٫۱۴');
    expect(formatPersianDecimal(3.14159, 4)).toBe('۳٫۱۴۱۶');
  });

  it('pads with zeros when needed', () => {
    expect(formatPersianDecimal(5, 2)).toBe('۵٫۰۰');
    expect(formatPersianDecimal(10, 3)).toBe('۱۰٫۰۰۰');
  });

  it('adds thousand separators to integer part', () => {
    expect(formatPersianDecimal(1234.5, 2)).toBe('۱٬۲۳۴٫۵۰');
    expect(formatPersianDecimal(1000000.1, 1)).toBe('۱٬۰۰۰٬۰۰۰٫۱');
  });

  it('handles zero decimal places', () => {
    expect(formatPersianDecimal(3.7, 0)).toBe('۴');
  });

  it('handles negative values', () => {
    expect(formatPersianDecimal(-1234.5, 2)).toBe('-۱٬۲۳۴٫۵۰');
  });

  it('handles special values', () => {
    expect(formatPersianDecimal(Infinity, 2)).toBe('Infinity');
    expect(formatPersianDecimal(NaN, 2)).toBe('NaN');
  });
});

// ─── formatPersianPercent ────────────────────────────────────────────────────

describe('formatPersianPercent', () => {
  it('formats percentage with Persian digits and ٪ symbol', () => {
    expect(formatPersianPercent(75)).toBe('۷۵٪');
    expect(formatPersianPercent(100)).toBe('۱۰۰٪');
  });

  it('rounds to nearest integer by default', () => {
    expect(formatPersianPercent(75.6)).toBe('۷۶٪');
    expect(formatPersianPercent(33.3)).toBe('۳۳٪');
  });

  it('supports decimal places', () => {
    expect(formatPersianPercent(75.5, 1)).toBe('۷۵٫۵٪');
    expect(formatPersianPercent(33.33, 2)).toBe('۳۳٫۳۳٪');
  });

  it('handles zero', () => {
    expect(formatPersianPercent(0)).toBe('۰٪');
  });

  it('handles values over 100', () => {
    expect(formatPersianPercent(150)).toBe('۱۵۰٪');
  });
});

// ─── formatPersianFileSize ───────────────────────────────────────────────────

describe('formatPersianFileSize', () => {
  it('formats bytes', () => {
    expect(formatPersianFileSize(0)).toBe('۰ بایت');
    expect(formatPersianFileSize(500)).toBe('۵۰۰ بایت');
    expect(formatPersianFileSize(1023)).toBe('۱٬۰۲۳ بایت');
  });

  it('formats kilobytes', () => {
    expect(formatPersianFileSize(1024)).toBe('۱ کیلوبایت');
    expect(formatPersianFileSize(1536)).toContain('کیلوبایت');
  });

  it('formats megabytes', () => {
    expect(formatPersianFileSize(1048576)).toBe('۱ مگابایت');
    expect(formatPersianFileSize(5 * 1024 * 1024)).toBe('۵ مگابایت');
  });

  it('formats gigabytes', () => {
    expect(formatPersianFileSize(1073741824)).toBe('۱ گیگابایت');
    expect(formatPersianFileSize(10 * 1024 * 1024 * 1024)).toBe('۱۰ گیگابایت');
  });

  it('formats terabytes', () => {
    expect(formatPersianFileSize(1099511627776)).toBe('۱ ترابایت');
  });

  it('handles negative values as zero', () => {
    expect(formatPersianFileSize(-100)).toBe('۰ بایت');
  });

  it('output contains no ASCII digits', () => {
    const result = formatPersianFileSize(123456789);
    expect(result).not.toMatch(/[0-9]/);
  });
});

// ─── formatPersianCurrency ───────────────────────────────────────────────────

describe('formatPersianCurrency', () => {
  it('formats with thousand separators and ریال suffix', () => {
    expect(formatPersianCurrency(60000)).toBe('۶۰٬۰۰۰ ریال');
    expect(formatPersianCurrency(1500000)).toBe('۱٬۵۰۰٬۰۰۰ ریال');
  });

  it('formats zero', () => {
    expect(formatPersianCurrency(0)).toBe('۰ ریال');
  });

  it('rounds decimal amounts', () => {
    expect(formatPersianCurrency(1000.7)).toBe('۱٬۰۰۱ ریال');
  });

  it('output contains no ASCII digits', () => {
    const result = formatPersianCurrency(850000);
    expect(result).not.toMatch(/[0-9]/);
  });
});

// ─── formatPersianToman ──────────────────────────────────────────────────────

describe('formatPersianToman', () => {
  it('converts Rials to Toman and formats', () => {
    expect(formatPersianToman(600000)).toBe('۶۰٬۰۰۰ تومان');
    expect(formatPersianToman(15000000)).toBe('۱٬۵۰۰٬۰۰۰ تومان');
  });

  it('formats zero', () => {
    expect(formatPersianToman(0)).toBe('۰ تومان');
  });

  it('rounds when dividing by 10', () => {
    expect(formatPersianToman(15)).toBe('۲ تومان'); // 15/10 = 1.5, rounds to 2
  });

  it('output contains no ASCII digits', () => {
    const result = formatPersianToman(8500000);
    expect(result).not.toMatch(/[0-9]/);
  });
});
