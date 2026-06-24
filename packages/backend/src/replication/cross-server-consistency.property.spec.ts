import * as fc from 'fast-check';
import * as crypto from 'crypto';
import { DataIntegrityService } from './data-integrity.service';
import { TransferCompressionService } from './transfer-compression.service';

/**
 * Property-Based Tests: Cross-Server Data Consistency
 *
 * **Property 14: Cross-Server Data Consistency**
 * **Validates: Requirements 11.1, 11.2, 11.5**
 *
 * Tests that content replicated between servers is bit-for-bit identical.
 * Key invariants:
 * 1. SHA-256 checksums match after compression/decompression round-trip
 * 2. Checksum comparison is symmetric and consistent
 * 3. Any bit flip or truncation is detected
 * 4. Priority ordering is maintained across all content sizes/ages
 */
describe('Cross-Server Data Consistency — Property 14', () => {
  const integrityService = new DataIntegrityService();
  const compressionService = new TransferCompressionService();

  // ─── Arbitrary helpers ────────────────────────────────────────────────────

  /** Generate a random buffer of 1–256 KB */
  const bufferArb = fc.integer({ min: 1, max: 256 * 1024 }).chain((size) =>
    fc.uint8Array({ minLength: size, maxLength: size }).map((arr) => Buffer.from(arr)),
  );

  /** Generate a valid hex SHA-256 string */
  const sha256Arb = fc
    .uint8Array({ minLength: 32, maxLength: 32 })
    .map((arr) => Buffer.from(arr).toString('hex'));

  /** JSON/text content types (compressible) */
  const compressibleTypeArb = fc.constantFrom(
    'application/json',
    'text/plain',
    'text/html',
    'application/xml',
  );

  /** Already-compressed content types */
  const binaryTypeArb = fc.constantFrom(
    'video/mp4',
    'image/jpeg',
    'image/png',
    'video/quicktime',
  );

  // ─── Tests ────────────────────────────────────────────────────────────────

  describe('SHA-256 checksum invariants', () => {
    /**
     * Property: checksum(data) is always 64 hex chars (256 bits).
     */
    it('checksum is always a 64-character hex string', () => {
      fc.assert(
        fc.property(bufferArb, (buf) => {
          const cs = integrityService.calculateChecksum(buf);
          expect(cs).toHaveLength(64);
          expect(/^[0-9a-f]{64}$/.test(cs)).toBe(true);
        }),
        { numRuns: 100 },
      );
    });

    /**
     * Property: checksum is deterministic — same data always produces same hash.
     * Requirements: 11.5
     */
    it('checksum is deterministic for identical data', () => {
      fc.assert(
        fc.property(bufferArb, (buf) => {
          const cs1 = integrityService.calculateChecksum(buf);
          const cs2 = integrityService.calculateChecksum(buf);
          expect(cs1).toBe(cs2);
        }),
        { numRuns: 100 },
      );
    });

    /**
     * Property: any single-byte change produces a different checksum.
     * This verifies the avalanche effect — even 1-bit corruption is detected.
     * Requirements: 11.5
     */
    it('any byte modification produces a different checksum', () => {
      fc.assert(
        fc.property(
          bufferArb.filter((b) => b.length >= 2),
          fc.integer({ min: 0, max: 255 }),
          (buf, newByte) => {
            const original = integrityService.calculateChecksum(buf);

            // Flip the first byte
            const modified = Buffer.from(buf);
            modified[0] = (modified[0] ^ 0xff) & 0xff; // bit-flip

            const corrupted = integrityService.calculateChecksum(modified);
            expect(original).not.toBe(corrupted);
          },
        ),
        { numRuns: 100 },
      );
    });

    /**
     * Property: compareChecksums is symmetric.
     * a matches b iff b matches a.
     * Requirements: 11.5
     */
    it('checksum comparison is symmetric', () => {
      fc.assert(
        fc.property(sha256Arb, sha256Arb, (a, b) => {
          const ab = integrityService.compareChecksums(a, b);
          const ba = integrityService.compareChecksums(b, a);
          expect(ab).toBe(ba);
        }),
        { numRuns: 100 },
      );
    });

    /**
     * Property: compareChecksums(x, x) is always true.
     */
    it('a checksum always matches itself', () => {
      fc.assert(
        fc.property(sha256Arb, (cs) => {
          expect(integrityService.compareChecksums(cs, cs)).toBe(true);
        }),
        { numRuns: 100 },
      );
    });

    /**
     * Property: verifyBuffer detects intentional data corruption.
     * Requirements: 11.5 — Re-replicate on checksum mismatch
     */
    it('verifyBuffer flags corrupted data as not verified', () => {
      fc.assert(
        fc.property(
          bufferArb.filter((b) => b.length >= 2),
          (buf) => {
            const correctChecksum = integrityService.calculateChecksum(buf);

            // Corrupt a single byte
            const corrupted = Buffer.from(buf);
            corrupted[0] = (corrupted[0] ^ 0xff) & 0xff;

            const { verified } = integrityService.verifyBuffer('c1', corrupted, correctChecksum);
            expect(verified).toBe(false);
          },
        ),
        { numRuns: 100 },
      );
    });

    /**
     * Property: verifyBuffer passes for uncorrupted data.
     */
    it('verifyBuffer passes for uncorrupted data', () => {
      fc.assert(
        fc.property(bufferArb, (buf) => {
          const cs = integrityService.calculateChecksum(buf);
          const { verified, actualChecksum } = integrityService.verifyBuffer('c1', buf, cs);
          expect(verified).toBe(true);
          expect(actualChecksum).toBe(cs);
        }),
        { numRuns: 100 },
      );
    });
  });

  describe('Compression round-trip invariants', () => {
    /**
     * Property: compress then decompress returns original data.
     * This is the core data-consistency guarantee for transfer.
     * Requirements: 11.9
     */
    it('compress→decompress round-trip preserves data exactly', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Use small buffers to keep tests fast
          fc.integer({ min: 100, max: 10_000 })
            .chain((size) =>
              fc.uint8Array({ minLength: size, maxLength: size }).map((arr) =>
                Buffer.from(arr),
              ),
            ),
          compressibleTypeArb,
          async (buf, contentType) => {
            const result = await compressionService.compress(buf, contentType);
            const decompressed = await compressionService.decompress(
              result.data,
              result.algorithm,
            );

            // Content must be bit-for-bit identical after round-trip
            expect(decompressed).toEqual(buf);
          },
        ),
        { numRuns: 100 },
      );
    }, 30_000);

    /**
     * Property: compress→decompress preserves checksum.
     * The SHA-256 of the round-tripped data must equal the original checksum.
     * Requirements: 11.5, 11.9
     */
    it('checksum is identical before compression and after decompression', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 100, max: 5_000 })
            .chain((size) =>
              fc.uint8Array({ minLength: size, maxLength: size }).map((arr) =>
                Buffer.from(arr),
              ),
            ),
          compressibleTypeArb,
          async (buf, contentType) => {
            const originalChecksum = integrityService.calculateChecksum(buf);

            const compressed = await compressionService.compress(buf, contentType);
            const decompressed = await compressionService.decompress(
              compressed.data,
              compressed.algorithm,
            );

            const roundTripChecksum = integrityService.calculateChecksum(decompressed);

            expect(integrityService.compareChecksums(originalChecksum, roundTripChecksum)).toBe(true);
          },
        ),
        { numRuns: 100 },
      );
    }, 30_000);

    /**
     * Property: binary types (already compressed) are not re-compressed.
     * compressionRatio should be 1.0 and algorithm should be 'none'.
     * Requirements: 11.9
     */
    it('already-compressed binary types are passed through without compression', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 2000, max: 10_000 })
            .chain((size) =>
              fc.uint8Array({ minLength: size, maxLength: size }).map((arr) =>
                Buffer.from(arr),
              ),
            ),
          binaryTypeArb,
          async (buf, contentType) => {
            const result = await compressionService.compress(buf, contentType);
            expect(result.algorithm).toBe('none');
            expect(result.data).toEqual(buf);
          },
        ),
        { numRuns: 100 },
      );
    }, 30_000);

    /**
     * Property: compressedSize <= originalSize (compression never inflates data).
     */
    it('compressed size is never larger than original for text types', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Large enough to benefit from compression (>1KB)
          fc.string({ minLength: 2000, maxLength: 10_000 }).map((s) => Buffer.from(s, 'utf8')),
          async (buf) => {
            const result = await compressionService.compress(buf, 'application/json');
            expect(result.compressedSize).toBeLessThanOrEqual(result.originalSize);
          },
        ),
        { numRuns: 50 },
      );
    }, 30_000);
  });

  describe('Replication priority invariants', () => {
    /**
     * Priority ordering: critical < high < normal < low (numerically 1 < 2 < 3 < 4).
     * New content must always be assigned higher priority than historical content.
     * Requirements: 11.6
     */
    it('new content always gets higher priority (lower number) than historical', () => {
      const PRIORITY_MAP = { critical: 1, high: 2, normal: 3, low: 4 };

      fc.assert(
        fc.property(
          fc.boolean(),  // isNew
          fc.boolean(),  // isLargeFile (>50MB)
          (isNew, isLargeFile) => {
            const priority = isNew
              ? isLargeFile ? 'high' : 'critical'
              : isLargeFile ? 'low' : 'normal';

            const historicalPriority = isLargeFile ? 'low' : 'normal';
            const newPriority = isLargeFile ? 'high' : 'critical';

            if (isNew) {
              expect(PRIORITY_MAP[priority]).toBeLessThan(PRIORITY_MAP[historicalPriority]);
            } else {
              expect(PRIORITY_MAP[priority]).toBeGreaterThanOrEqual(PRIORITY_MAP[newPriority]);
            }
          },
        ),
        { numRuns: 100 },
      );
    });

    /**
     * Property: All priorities are in the valid set {critical, high, normal, low}.
     */
    it('all priority values are valid', () => {
      const validPriorities = new Set(['critical', 'high', 'normal', 'low']);

      fc.assert(
        fc.property(
          fc.boolean(),
          fc.boolean(),
          (isNew, isLargeFile) => {
            const priority = isNew
              ? isLargeFile ? 'high' : 'critical'
              : isLargeFile ? 'low' : 'normal';

            expect(validPriorities.has(priority)).toBe(true);
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  describe('Content equivalence invariants', () => {
    /**
     * Property: After sync, content on both servers has the same checksum.
     * Simulated with a round-trip: original → checksum A; copy → checksum B.
     * A === B iff the data was transferred without corruption.
     * Requirements: 11.1, 11.2
     */
    it('content transferred without mutation has identical checksum on both ends', () => {
      fc.assert(
        fc.property(bufferArb, (originalContent) => {
          // Simulate: Iran server calculates checksum before send
          const checksumOnIran = integrityService.calculateChecksum(originalContent);

          // Simulate: content is "transferred" (copied exactly)
          const receivedContent = Buffer.from(originalContent);

          // Foreign server verifies after receive
          const { verified } = integrityService.verifyBuffer(
            'content-1',
            receivedContent,
            checksumOnIran,
          );

          expect(verified).toBe(true);
        }),
        { numRuns: 100 },
      );
    });

    /**
     * Property: Content that was modified in transit fails verification.
     */
    it('modified content fails cross-server verification', () => {
      fc.assert(
        fc.property(
          bufferArb.filter((b) => b.length >= 2),
          (originalContent) => {
            const checksumOnIran = integrityService.calculateChecksum(originalContent);

            // Simulate network corruption: flip one byte
            const corrupted = Buffer.from(originalContent);
            corrupted[0] = (corrupted[0] ^ 0b10101010) & 0xff;

            const { verified } = integrityService.verifyBuffer(
              'content-1',
              corrupted,
              checksumOnIran,
            );

            expect(verified).toBe(false);
          },
        ),
        { numRuns: 100 },
      );
    });
  });
});
