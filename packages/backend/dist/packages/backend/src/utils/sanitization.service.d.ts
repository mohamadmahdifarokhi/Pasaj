export declare const SAFE_HTML_TAGS: string[];
export declare const SAFE_HTML_ATTRIBUTES: Record<string, string[]>;
export declare const PLAIN_TEXT_OPTIONS: Record<string, unknown>;
export declare const RICH_TEXT_OPTIONS: Record<string, unknown>;
export declare const DOMPURIFY_RICH_TEXT_CONFIG: {
    ALLOWED_TAGS: string[];
    ALLOWED_ATTR: string[];
    ALLOW_DATA_ATTR: boolean;
    FORBID_ATTR: string[];
    FORBID_TAGS: string[];
};
export declare const DOMPURIFY_PLAIN_TEXT_CONFIG: {
    ALLOWED_TAGS: string[];
    ALLOWED_ATTR: string[];
    ALLOW_DATA_ATTR: boolean;
    KEEP_CONTENT: boolean;
};
export declare class SanitizationService {
    sanitizePlainText(input: string): string;
    sanitizeRichText(input: string): string;
    sanitizeHtml(input: string): string;
    sanitizePlainTextArray(inputs: string[]): string[];
    sanitizeUrl(input: string): string;
    isNullByteSafe(input: string): boolean;
    isPersianTextSafe(input: string): boolean;
    sanitizeMongoInput(input: unknown): unknown;
}
export declare const sanitizationService: SanitizationService;
//# sourceMappingURL=sanitization.service.d.ts.map