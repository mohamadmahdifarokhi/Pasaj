"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sanitizationService = exports.SanitizationService = exports.DOMPURIFY_PLAIN_TEXT_CONFIG = exports.DOMPURIFY_RICH_TEXT_CONFIG = exports.RICH_TEXT_OPTIONS = exports.PLAIN_TEXT_OPTIONS = exports.SAFE_HTML_ATTRIBUTES = exports.SAFE_HTML_TAGS = void 0;
function getSanitizeHtml() {
    try {
        return require('sanitize-html');
    }
    catch {
        return (s) => s;
    }
}
function getDOMPurify() {
    try {
        const { JSDOM } = require('jsdom');
        const createDOMPurify = require('dompurify');
        const window = new JSDOM('').window;
        return createDOMPurify(window);
    }
    catch {
        return { sanitize: (s) => s };
    }
}
const DOMPurify = getDOMPurify();
const sanitizeHtmlFn = getSanitizeHtml();
exports.SAFE_HTML_TAGS = ['b', 'i', 'em', 'strong', 'u', 'br', 'p', 'span'];
exports.SAFE_HTML_ATTRIBUTES = {
    span: ['dir', 'lang'],
    p: ['dir'],
};
exports.PLAIN_TEXT_OPTIONS = {
    allowedTags: [],
    allowedAttributes: {},
    disallowedTagsMode: 'discard',
};
exports.RICH_TEXT_OPTIONS = {
    allowedTags: exports.SAFE_HTML_TAGS,
    allowedAttributes: exports.SAFE_HTML_ATTRIBUTES,
    disallowedTagsMode: 'discard',
    allowedSchemes: ['http', 'https', 'mailto'],
};
exports.DOMPURIFY_RICH_TEXT_CONFIG = {
    ALLOWED_TAGS: exports.SAFE_HTML_TAGS,
    ALLOWED_ATTR: ['dir', 'lang'],
    ALLOW_DATA_ATTR: false,
    FORBID_ATTR: ['style', 'class', 'id', 'onclick', 'onerror', 'onload', 'onmouseover'],
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'link', 'meta'],
};
exports.DOMPURIFY_PLAIN_TEXT_CONFIG = {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: true,
};
class SanitizationService {
    sanitizePlainText(input) {
        if (typeof input !== 'string')
            return input;
        const purified = DOMPurify.sanitize(input, exports.DOMPURIFY_PLAIN_TEXT_CONFIG);
        return sanitizeHtmlFn(purified, exports.PLAIN_TEXT_OPTIONS).trim();
    }
    sanitizeRichText(input) {
        if (typeof input !== 'string')
            return input;
        const purified = DOMPurify.sanitize(input, exports.DOMPURIFY_RICH_TEXT_CONFIG);
        return sanitizeHtmlFn(purified, exports.RICH_TEXT_OPTIONS).trim();
    }
    sanitizeHtml(input) {
        if (typeof input !== 'string')
            return input;
        return DOMPurify.sanitize(input, exports.DOMPURIFY_RICH_TEXT_CONFIG);
    }
    sanitizePlainTextArray(inputs) {
        if (!Array.isArray(inputs))
            return inputs;
        return inputs.map((item) => this.sanitizePlainText(item));
    }
    sanitizeUrl(input) {
        if (typeof input !== 'string')
            return input;
        const trimmed = input.trim();
        const dangerousSchemes = /^(javascript|data|vbscript|file):/i;
        if (dangerousSchemes.test(trimmed)) {
            return '';
        }
        return this.sanitizePlainText(trimmed);
    }
    isNullByteSafe(input) {
        return !input.includes('\0');
    }
    isPersianTextSafe(input) {
        if (typeof input !== 'string')
            return false;
        return !/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(input);
    }
    sanitizeMongoInput(input) {
        if (typeof input === 'string') {
            return this.sanitizePlainText(input);
        }
        if (typeof input === 'object' && input !== null && !Array.isArray(input)) {
            const sanitized = {};
            for (const [key, value] of Object.entries(input)) {
                if (key.startsWith('$')) {
                    continue;
                }
                sanitized[key] = this.sanitizeMongoInput(value);
            }
            return sanitized;
        }
        if (Array.isArray(input)) {
            return input.map((item) => this.sanitizeMongoInput(item));
        }
        return input;
    }
}
exports.SanitizationService = SanitizationService;
exports.sanitizationService = new SanitizationService();
//# sourceMappingURL=sanitization.service.js.map