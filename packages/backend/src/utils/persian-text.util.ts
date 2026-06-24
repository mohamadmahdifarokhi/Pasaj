/**
 * Persian Text Utility
 * Handles Persian (Farsi) text encoding, validation, and RTL markers
 * Requirements: 3.10, 18.6
 */

/**
 * Unicode RTL markers
 */
export const RTL_MARKERS = {
  // Right-to-Left Mark (RLM) - U+200F
  RLM: '\u200F',
  // Right-to-Left Embedding (RLE) - U+202B
  RLE: '\u202B',
  // Pop Directional Formatting (PDF) - U+202C
  PDF: '\u202C',
  // Right-to-Left Override (RLO) - U+202E
  RLO: '\u202E',
  // Right-to-Left Isolate (RLI) - U+2067
  RLI: '\u2067',
  // Pop Directional Isolate (PDI) - U+2069
  PDI: '\u2069',
} as const;

/**
 * Persian/Arabic Unicode ranges
 */
export const PERSIAN_UNICODE_RANGES = {
  // Arabic (includes Persian letters)
  ARABIC: /[\u0600-\u06FF]/,
  // Arabic Supplement
  ARABIC_SUPPLEMENT: /[\u0750-\u077F]/,
  // Arabic Extended-A
  ARABIC_EXTENDED_A: /[\u08A0-\u08FF]/,
  // Arabic Presentation Forms-A
  ARABIC_PRESENTATION_A: /[\uFB50-\uFDFF]/,
  // Arabic Presentation Forms-B
  ARABIC_PRESENTATION_B: /[\uFE70-\uFEFF]/,
} as const;

/**
 * Check if text contains Persian/Arabic characters
 */
export function containsPersianText(text: string): boolean {
  if (!text) return false;

  return Object.values(PERSIAN_UNICODE_RANGES).some((range) => range.test(text));
}

/**
 * Validate that text is properly UTF-8 encoded
 * Returns true if text can be safely encoded/decoded without corruption
 */
export function validateUtf8Encoding(text: string): boolean {
  if (!text) return true;

  try {
    // Test encoding to UTF-8 buffer and decoding back
    const buffer = Buffer.from(text, 'utf8');
    const decoded = buffer.toString('utf8');

    // Check if decoded text matches original
    return decoded === text;
  } catch (error) {
    return false;
  }
}

/**
 * Add RTL markers to Persian text for proper rendering
 * Uses RLI (Right-to-Left Isolate) and PDI (Pop Directional Isolate)
 * for better isolation from surrounding text
 */
export function addRtlMarkers(text: string): string {
  if (!text) return text;

  // Only add markers if text contains Persian characters
  if (!containsPersianText(text)) {
    return text;
  }

  // Wrap text with RLI and PDI for proper isolation
  return `${RTL_MARKERS.RLI}${text}${RTL_MARKERS.PDI}`;
}

/**
 * Remove RTL markers from text
 */
export function removeRtlMarkers(text: string): string {
  if (!text) return text;

  // Remove all RTL control characters
  return text.replace(/[\u200F\u202B\u202C\u202E\u2067\u2069]/g, '');
}

/**
 * Normalize Persian text by:
 * - Converting Arabic Yeh (ي) to Persian Yeh (ی)
 * - Converting Arabic Kaf (ك) to Persian Kaf (ک)
 * - Removing zero-width characters
 */
export function normalizePersianText(text: string): string {
  if (!text) return text;

  return text
    // Arabic Yeh to Persian Yeh
    .replace(/\u064A/g, '\u06CC')
    // Arabic Kaf to Persian Kaf
    .replace(/\u0643/g, '\u06A9')
    // Remove zero-width non-joiner
    .replace(/\u200C/g, '')
    // Remove zero-width joiner
    .replace(/\u200D/g, '')
    // Remove zero-width space
    .replace(/\u200B/g, '');
}

/**
 * Prepare caption for storage:
 * - Validate UTF-8 encoding
 * - Add RTL markers if Persian text is detected
 * - Normalize Persian characters
 */
export function prepareCaptionForStorage(caption: string): {
  caption: string;
  isValid: boolean;
  hasPersianText: boolean;
  error?: string;
} {
  if (!caption) {
    return {
      caption: '',
      isValid: true,
      hasPersianText: false,
    };
  }

  // Validate UTF-8 encoding
  if (!validateUtf8Encoding(caption)) {
    return {
      caption,
      isValid: false,
      hasPersianText: false,
      error: 'Invalid UTF-8 encoding detected',
    };
  }

  const hasPersianText = containsPersianText(caption);

  // Normalize Persian text
  let processedCaption = caption;
  if (hasPersianText) {
    processedCaption = normalizePersianText(caption);
  }

  // Add RTL markers for Persian text
  if (hasPersianText) {
    processedCaption = addRtlMarkers(processedCaption);
  }

  return {
    caption: processedCaption,
    isValid: true,
    hasPersianText,
  };
}

/**
 * Prepare caption for display:
 * - Remove RTL markers (they're handled by CSS/HTML dir attribute)
 * - Keep normalized Persian text
 */
export function prepareCaptionForDisplay(caption: string): string {
  if (!caption) return '';

  // Remove RTL markers for display (CSS will handle directionality)
  return removeRtlMarkers(caption);
}

/**
 * Detect text direction based on content
 */
export function detectTextDirection(text: string): 'rtl' | 'ltr' | 'auto' {
  if (!text) return 'auto';

  const hasPersian = containsPersianText(text);

  // If text contains Persian, it's RTL
  if (hasPersian) {
    return 'rtl';
  }

  // Otherwise, assume LTR
  return 'ltr';
}

/**
 * Get byte size of text in UTF-8 encoding
 */
export function getUtf8ByteSize(text: string): number {
  if (!text) return 0;

  return Buffer.byteLength(text, 'utf8');
}

/**
 * Validate caption length (in bytes, not characters)
 * Persian characters can be 2-3 bytes each
 */
export function validateCaptionLength(
  caption: string,
  maxBytes: number = 5000,
): { isValid: boolean; byteSize: number; error?: string } {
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
