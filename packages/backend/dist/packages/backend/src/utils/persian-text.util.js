"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PERSIAN_UNICODE_RANGES = exports.RTL_MARKERS = void 0;
exports.containsPersianText = containsPersianText;
exports.validateUtf8Encoding = validateUtf8Encoding;
exports.addRtlMarkers = addRtlMarkers;
exports.removeRtlMarkers = removeRtlMarkers;
exports.normalizePersianText = normalizePersianText;
exports.prepareCaptionForStorage = prepareCaptionForStorage;
exports.prepareCaptionForDisplay = prepareCaptionForDisplay;
exports.detectTextDirection = detectTextDirection;
exports.getUtf8ByteSize = getUtf8ByteSize;
exports.validateCaptionLength = validateCaptionLength;
exports.RTL_MARKERS = {
    RLM: '\u200F',
    RLE: '\u202B',
    PDF: '\u202C',
    RLO: '\u202E',
    RLI: '\u2067',
    PDI: '\u2069',
};
exports.PERSIAN_UNICODE_RANGES = {
    ARABIC: /[\u0600-\u06FF]/,
    ARABIC_SUPPLEMENT: /[\u0750-\u077F]/,
    ARABIC_EXTENDED_A: /[\u08A0-\u08FF]/,
    ARABIC_PRESENTATION_A: /[\uFB50-\uFDFF]/,
    ARABIC_PRESENTATION_B: /[\uFE70-\uFEFF]/,
};
function containsPersianText(text) {
    if (!text)
        return false;
    return Object.values(exports.PERSIAN_UNICODE_RANGES).some((range) => range.test(text));
}
function validateUtf8Encoding(text) {
    if (!text)
        return true;
    try {
        const buffer = Buffer.from(text, 'utf8');
        const decoded = buffer.toString('utf8');
        return decoded === text;
    }
    catch (error) {
        return false;
    }
}
function addRtlMarkers(text) {
    if (!text)
        return text;
    if (!containsPersianText(text)) {
        return text;
    }
    return `${exports.RTL_MARKERS.RLI}${text}${exports.RTL_MARKERS.PDI}`;
}
function removeRtlMarkers(text) {
    if (!text)
        return text;
    return text.replace(/[\u200F\u202B\u202C\u202E\u2067\u2069]/g, '');
}
function normalizePersianText(text) {
    if (!text)
        return text;
    return text
        .replace(/\u064A/g, '\u06CC')
        .replace(/\u0643/g, '\u06A9')
        .replace(/\u200C/g, '')
        .replace(/\u200D/g, '')
        .replace(/\u200B/g, '');
}
function prepareCaptionForStorage(caption) {
    if (!caption) {
        return {
            caption: '',
            isValid: true,
            hasPersianText: false,
        };
    }
    if (!validateUtf8Encoding(caption)) {
        return {
            caption,
            isValid: false,
            hasPersianText: false,
            error: 'Invalid UTF-8 encoding detected',
        };
    }
    const hasPersianText = containsPersianText(caption);
    let processedCaption = caption;
    if (hasPersianText) {
        processedCaption = normalizePersianText(caption);
    }
    if (hasPersianText) {
        processedCaption = addRtlMarkers(processedCaption);
    }
    return {
        caption: processedCaption,
        isValid: true,
        hasPersianText,
    };
}
function prepareCaptionForDisplay(caption) {
    if (!caption)
        return '';
    return removeRtlMarkers(caption);
}
function detectTextDirection(text) {
    if (!text)
        return 'auto';
    const hasPersian = containsPersianText(text);
    if (hasPersian) {
        return 'rtl';
    }
    return 'ltr';
}
function getUtf8ByteSize(text) {
    if (!text)
        return 0;
    return Buffer.byteLength(text, 'utf8');
}
function validateCaptionLength(caption, maxBytes = 5000) {
    if (!caption) {
        return { isValid: true, byteSize: 0 };
    }
    const byteSize = getUtf8ByteSize(caption);
    if (byteSize > maxBytes) {
        return {
            isValid: false,
            byteSize,
            error: `Caption exceeds maximum size of ${maxBytes} bytes (current: ${byteSize} bytes)`,
        };
    }
    return { isValid: true, byteSize };
}
//# sourceMappingURL=persian-text.util.js.map