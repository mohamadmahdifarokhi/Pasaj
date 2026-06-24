export declare const RTL_MARKERS: {
    readonly RLM: "‏";
    readonly RLE: "‫";
    readonly PDF: "‬";
    readonly RLO: "‮";
    readonly RLI: "⁧";
    readonly PDI: "⁩";
};
export declare const PERSIAN_UNICODE_RANGES: {
    readonly ARABIC: RegExp;
    readonly ARABIC_SUPPLEMENT: RegExp;
    readonly ARABIC_EXTENDED_A: RegExp;
    readonly ARABIC_PRESENTATION_A: RegExp;
    readonly ARABIC_PRESENTATION_B: RegExp;
};
export declare function containsPersianText(text: string): boolean;
export declare function validateUtf8Encoding(text: string): boolean;
export declare function addRtlMarkers(text: string): string;
export declare function removeRtlMarkers(text: string): string;
export declare function normalizePersianText(text: string): string;
export declare function prepareCaptionForStorage(caption: string): {
    caption: string;
    isValid: boolean;
    hasPersianText: boolean;
    error?: string;
};
export declare function prepareCaptionForDisplay(caption: string): string;
export declare function detectTextDirection(text: string): 'rtl' | 'ltr' | 'auto';
export declare function getUtf8ByteSize(text: string): number;
export declare function validateCaptionLength(caption: string, maxBytes?: number): {
    isValid: boolean;
    byteSize: number;
    error?: string;
};
//# sourceMappingURL=persian-text.util.d.ts.map