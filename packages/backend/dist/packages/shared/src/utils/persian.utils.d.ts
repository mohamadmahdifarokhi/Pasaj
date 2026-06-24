export declare function normalizePersianText(text: string): string;
export declare function removePersianDiacritics(text: string): string;
export declare function toPersianDigits(text: string): string;
export declare function toEnglishDigits(text: string): string;
export declare function hasPersianCharacters(text: string): boolean;
export declare const PERSIAN_THOUSAND_SEPARATOR = "\u066C";
export declare const PERSIAN_DECIMAL_SEPARATOR = "\u066B";
export declare function formatPersianNumber(value: number): string;
export declare function formatPersianInteger(value: number): string;
export declare function formatPersianDecimal(value: number, decimalPlaces: number): string;
export declare function formatPersianPercent(value: number, decimalPlaces?: number): string;
export declare function formatPersianFileSize(bytes: number): string;
export declare function formatPersianCurrency(amount: number): string;
export declare function formatPersianToman(amountInRials: number): string;
export declare function getTextDirection(text: string): 'rtl' | 'ltr';
//# sourceMappingURL=persian.utils.d.ts.map