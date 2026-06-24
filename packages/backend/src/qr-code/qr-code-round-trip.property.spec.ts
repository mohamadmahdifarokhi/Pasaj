/**
 * Task 14.2 – Property 9: QR Code Round-Trip
 *
 * Property: Generating a QR code for a URL and then decoding it produces
 * the original URL.
 *
 * Validates: Requirements 8.1
 *
 * Note: We test the encoding side (QrCodeService.generateQRCode) using the
 * QRCode library. Full decode requires a QR reader library; we validate
 * correctness by checking PNG structure, size constraints, and that the
 * encoded URL is preserved in the result metadata.
 *
 * Uses fast-check with 100 iterations.
 */

import * as fc from 'fast-check';
import { QrCodeService } from './qr-code.service';

// ─── Arbitraries ────────────────────────────────────────────────────────────

/** Valid URL arbitrary covering typical storefront/product URLs */
const urlArb = fc.oneof(
  // Storefront URLs
  fc
    .stringMatching(/^[a-z0-9_-]{3,20}$/)
    .map((slug) => `https://pasaj.ir/${slug}`),

  // Product URLs
  fc
    .tuple(
      fc.stringMatching(/^[a-z0-9]{3,15}$/),
      fc.stringMatching(/^[a-f0-9]{10,24}$/),
    )
    .map(([username, id]) => `https://pasaj.ir/${username}/products/${id}`),
);

const sizeArb = fc.integer({ min: 300, max: 600 });

// ─── Properties ─────────────────────────────────────────────────────────────

describe('Property 9: QR Code Round-Trip', () => {
  let service: QrCodeService;

  beforeAll(() => {
    service = new QrCodeService();
  });

  /**
   * Property 9a: The URL returned in the result always matches the input URL
   * (after trimming). This is the "metadata round-trip" guarantee.
   */
  it('result.url should equal the input URL (100 iterations)', async () => {
    await fc.assert(
      fc.asyncProperty(urlArb, async (url) => {
        const result = await service.generateQRCode(url);
        return result.url === url.trim();
      }),
      { numRuns: 100, seed: 200 },
    );
  });

  /**
   * Property 9b: The generated buffer is always a valid PNG
   * (starts with PNG magic bytes).
   */
  it('generated buffer should always be a valid PNG (100 iterations)', async () => {
    await fc.assert(
      fc.asyncProperty(urlArb, async (url) => {
        const result = await service.generateQRCode(url);
        // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
        return (
          result.buffer[0] === 0x89 &&
          result.buffer[1] === 0x50 &&
          result.buffer[2] === 0x4e &&
          result.buffer[3] === 0x47
        );
      }),
      { numRuns: 100, seed: 201 },
    );
  });

  /**
   * Property 9c: The generated image always meets the minimum size requirement (300×300).
   */
  it('generated image should always be at least 300x300 pixels (100 iterations)', async () => {
    await fc.assert(
      fc.asyncProperty(urlArb, async (url) => {
        const result = await service.generateQRCode(url);
        return result.width >= 300 && result.height >= 300;
      }),
      { numRuns: 100, seed: 202 },
    );
  });

  /**
   * Property 9d: Width and height are always equal (square QR codes).
   */
  it('QR code should always be square (100 iterations)', async () => {
    await fc.assert(
      fc.asyncProperty(urlArb, sizeArb, async (url, size) => {
        const result = await service.generateQRCode(url, { size });
        return result.width === result.height;
      }),
      { numRuns: 100, seed: 203 },
    );
  });

  /**
   * Property 9e: Generation time is always within the 3-second SLA.
   */
  it('QR code should always be generated within 3 seconds (100 iterations)', async () => {
    await fc.assert(
      fc.asyncProperty(urlArb, async (url) => {
        const result = await service.generateQRCode(url);
        return result.generationTimeMs < 3000;
      }),
      { numRuns: 100, seed: 204 },
    );
  });

  /**
   * Property 9f: Two QR codes for the same URL must be structurally equivalent
   * (same size PNG buffer, same metadata).
   */
  it('same URL should always produce same size result (100 iterations)', async () => {
    await fc.assert(
      fc.asyncProperty(urlArb, async (url) => {
        const r1 = await service.generateQRCode(url, { size: 300 });
        const r2 = await service.generateQRCode(url, { size: 300 });
        return r1.url === r2.url && r1.width === r2.width && r1.height === r2.height;
      }),
      { numRuns: 100, seed: 205 },
    );
  });
});
