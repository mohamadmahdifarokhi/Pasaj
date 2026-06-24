import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import * as https from 'https';
import * as http from 'http';

/**
 * Result of a checksum verification.
 */
export interface ChecksumVerificationResult {
  contentId: string;
  fileUrl: string;
  expectedChecksum: string;
  actualChecksum: string;
  verified: boolean;
  downloadedBytes: number;
}

/**
 * DataIntegrityService
 *
 * Provides SHA-256 checksum calculation and verification for replicated files.
 * After every replication job, the receiving server downloads the file and
 * verifies its checksum against the one provided by the sender.
 * On mismatch, the file is flagged for re-replication.
 *
 * Requirements: 11.5 — Verify data integrity using SHA-256 checksums
 */
@Injectable()
export class DataIntegrityService {
  private readonly logger = new Logger(DataIntegrityService.name);

  /**
   * Calculate the SHA-256 checksum of a Buffer.
   * Requirements: 11.5
   */
  calculateChecksum(data: Buffer): string {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  /**
   * Calculate the SHA-256 checksum of a string.
   */
  calculateChecksumFromString(data: string): string {
    return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
  }

  /**
   * Compare two checksums in a timing-safe manner.
   * Prevents timing-based side-channel attacks.
   * Requirements: 11.5
   */
  compareChecksums(a: string, b: string): boolean {
    const bufA = Buffer.from(a.toLowerCase(), 'hex');
    const bufB = Buffer.from(b.toLowerCase(), 'hex');

    if (bufA.length !== bufB.length) {
      return false;
    }

    try {
      return crypto.timingSafeEqual(bufA, bufB);
    } catch {
      return false;
    }
  }

  /**
   * Download a remote file and verify its SHA-256 checksum.
   *
   * If verification fails, the caller should trigger re-replication.
   * Requirements: 11.5 — Re-replicate on checksum mismatch
   *
   * @param contentId - Content ID for logging
   * @param fileUrl - URL to download and verify
   * @param expectedChecksum - Expected SHA-256 hex string
   * @returns Verification result including actual checksum and downloaded bytes
   */
  async verifyRemoteFile(
    contentId: string,
    fileUrl: string,
    expectedChecksum: string,
  ): Promise<ChecksumVerificationResult> {
    this.logger.debug(
      `Verifying integrity of content ${contentId} at ${fileUrl}`,
    );

    try {
      const { buffer, downloadedBytes } = await this.downloadToBuffer(fileUrl);
      const actualChecksum = this.calculateChecksum(buffer);
      const verified = this.compareChecksums(actualChecksum, expectedChecksum);

      if (!verified) {
        this.logger.warn(
          `Checksum mismatch for content ${contentId}: ` +
            `expected=${expectedChecksum.slice(0, 16)}…, ` +
            `actual=${actualChecksum.slice(0, 16)}… — re-replication required`,
        );
      } else {
        this.logger.debug(
          `Checksum verified for content ${contentId} (${downloadedBytes} bytes)`,
        );
      }

      return {
        contentId,
        fileUrl,
        expectedChecksum,
        actualChecksum,
        verified,
        downloadedBytes,
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Failed to verify content ${contentId} at ${fileUrl}: ${errorMsg}`,
      );

      return {
        contentId,
        fileUrl,
        expectedChecksum,
        actualChecksum: '',
        verified: false,
        downloadedBytes: 0,
      };
    }
  }

  /**
   * Verify a buffer against an expected checksum.
   * For in-memory verification after download (avoids double download).
   *
   * Requirements: 11.5
   */
  verifyBuffer(
    contentId: string,
    buffer: Buffer,
    expectedChecksum: string,
  ): { verified: boolean; actualChecksum: string } {
    const actualChecksum = this.calculateChecksum(buffer);
    const verified = this.compareChecksums(actualChecksum, expectedChecksum);

    if (!verified) {
      this.logger.warn(
        `Buffer checksum mismatch for content ${contentId}: ` +
          `expected=${expectedChecksum.slice(0, 16)}…, actual=${actualChecksum.slice(0, 16)}…`,
      );
    }

    return { verified, actualChecksum };
  }

  /**
   * Verify multiple files in parallel and return a summary.
   *
   * Requirements: 11.5
   *
   * @param items - Array of {contentId, fileUrl, expectedChecksum}
   * @param concurrency - Max parallel downloads (default 5)
   */
  async verifyBatch(
    items: Array<{ contentId: string; fileUrl: string; expectedChecksum: string }>,
    concurrency = 5,
  ): Promise<{
    results: ChecksumVerificationResult[];
    totalVerified: number;
    totalFailed: number;
    failedItems: string[];
  }> {
    const results: ChecksumVerificationResult[] = [];

    // Process in chunks to respect concurrency limit
    for (let i = 0; i < items.length; i += concurrency) {
      const chunk = items.slice(i, i + concurrency);
      const chunkResults = await Promise.all(
        chunk.map((item) =>
          this.verifyRemoteFile(item.contentId, item.fileUrl, item.expectedChecksum),
        ),
      );
      results.push(...chunkResults);
    }

    const totalVerified = results.filter((r) => r.verified).length;
    const totalFailed = results.filter((r) => !r.verified).length;
    const failedItems = results
      .filter((r) => !r.verified)
      .map((r) => r.contentId);

    this.logger.log(
      `Batch verification complete: ${totalVerified}/${results.length} verified, ` +
        `${totalFailed} failed`,
    );

    return { results, totalVerified, totalFailed, failedItems };
  }

  // ─── Private Helpers ──────────────────────────────────────────────────────

  /**
   * Download a remote URL to a buffer.
   * Follows up to 3 redirects.
   */
  private downloadToBuffer(
    url: string,
    redirectCount = 0,
  ): Promise<{ buffer: Buffer; downloadedBytes: number }> {
    const MAX_REDIRECTS = 3;
    const DOWNLOAD_TIMEOUT_MS = 60_000;

    return new Promise((resolve, reject) => {
      if (redirectCount > MAX_REDIRECTS) {
        reject(new Error(`Too many redirects (>${MAX_REDIRECTS}) for URL: ${url}`));
        return;
      }

      const urlObj = new URL(url);
      const client = urlObj.protocol === 'https:' ? https : http;
      const chunks: Buffer[] = [];

      const req = client.get(url, (res) => {
        const { statusCode, headers } = res;

        if (statusCode && statusCode >= 300 && statusCode < 400 && headers.location) {
          res.resume();
          this.downloadToBuffer(headers.location, redirectCount + 1)
            .then(resolve)
            .catch(reject);
          return;
        }

        if (!statusCode || statusCode < 200 || statusCode >= 300) {
          res.resume();
          reject(new Error(`HTTP ${statusCode} when downloading ${url}`));
          return;
        }

        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          const buffer = Buffer.concat(chunks);
          resolve({ buffer, downloadedBytes: buffer.length });
        });
        res.on('error', reject);
      });

      req.on('error', reject);
      req.setTimeout(DOWNLOAD_TIMEOUT_MS, () => {
        req.destroy(new Error(`Download timeout after ${DOWNLOAD_TIMEOUT_MS}ms for ${url}`));
      });
    });
  }
}
