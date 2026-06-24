/**
 * Mock for the `file-type` ESM-only package.
 * The real package uses ES modules which are not compatible with Jest's CommonJS transform.
 * This mock provides the same API surface used by the application.
 *
 * The mock detects file types based on magic bytes (file signatures) to simulate
 * the real library's behavior in tests.
 */

export interface FileTypeResult {
  ext: string;
  mime: string;
}

/**
 * Detect file type from buffer based on magic bytes.
 * Supports the MIME types used by the Pasaj upload system.
 */
export async function fromBuffer(buffer: Buffer): Promise<FileTypeResult | undefined> {
  if (!buffer || buffer.length < 4) {
    return undefined;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4E &&
    buffer[3] === 0x47
  ) {
    return { ext: 'png', mime: 'image/png' };
  }

  // MP4/MOV: look for 'ftyp' box at offset 4
  if (buffer.length >= 8) {
    const ftypSignature = buffer.slice(4, 8).toString('ascii');
    if (ftypSignature === 'ftyp') {
      // Check brand to distinguish MP4 vs MOV
      if (buffer.length >= 12) {
        const brand = buffer.slice(8, 12).toString('ascii');
        if (brand === 'qt  ') {
          return { ext: 'mov', mime: 'video/quicktime' };
        }
      }
      return { ext: 'mp4', mime: 'video/mp4' };
    }
  }

  // HEVC: 00 00 00 01 (NAL unit start code)
  if (
    buffer[0] === 0x00 &&
    buffer[1] === 0x00 &&
    buffer[2] === 0x00 &&
    buffer[3] === 0x01
  ) {
    return { ext: 'hevc', mime: 'video/hevc' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer[0] === 0x52 && // R
    buffer[1] === 0x49 && // I
    buffer[2] === 0x46 && // F
    buffer[3] === 0x46 && // F
    buffer.length >= 12 &&
    buffer[8] === 0x57 && // W
    buffer[9] === 0x45 && // E
    buffer[10] === 0x42 && // B
    buffer[11] === 0x50   // P
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }

  // Unknown type
  return undefined;
}
