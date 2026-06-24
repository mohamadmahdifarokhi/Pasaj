import { Injectable, Logger } from '@nestjs/common';
import * as zlib from 'zlib';
import { promisify } from 'util';

const gzip = promisify(zlib.gzip);
const gunzip = promisify(zlib.gunzip);
const brotliCompress = promisify(zlib.brotliCompress);
const brotliDecompress = promisify(zlib.brotliDecompress);

/**
 * Supported compression algorithms for transfer.
 */
export type CompressionAlgorithm = 'gzip' | 'brotli' | 'none';

/**
 * Result of a compression operation.
 */
export interface CompressionResult {
  data: Buffer;
  algorithm: CompressionAlgorithm;
  originalSize: number;
  compressedSize: number;
  compressionRatio: number;
}

/**
 * TransferCompressionService
 *
 * Compresses files before inter-server transfer and decompresses on arrival.
 * Reduces bandwidth usage during replication, particularly for metadata and
 * JSON payloads. Large binary files (already compressed) are skipped.
 *
 * Requirements: 11.9 — Minimize bandwidth usage via compression
 */
@Injectable()
export class TransferCompressionService {
  private readonly logger = new Logger(TransferCompressionService.name);

  /**
   * Minimum size threshold for compression (1 KB).
   * Very small payloads are not worth the compression overhead.
   */
  private static readonly MIN_SIZE_BYTES = 1_024;

  /**
   * MIME types that are already compressed — skip these to avoid wasting CPU.
   */
  private static readonly ALREADY_COMPRESSED_TYPES = new Set([
    'video/mp4',
    'video/quicktime',
    'video/x-msvideo',
    'video/webm',
    'video/hevc',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/heic',
    'application/zip',
    'application/gzip',
    'application/x-bzip2',
  ]);

  /**
   * Compress data for transfer.
   *
   * Uses Brotli for JSON/text payloads (best ratio) and gzip as fallback.
   * Skips already-compressed media types.
   *
   * Requirements: 11.9
   *
   * @param data - Buffer to compress
   * @param contentType - MIME type of the data
   * @param algorithm - Override algorithm (default: auto-select)
   */
  async compress(
    data: Buffer,
    contentType: string,
    algorithm: CompressionAlgorithm = 'auto' as CompressionAlgorithm,
  ): Promise<CompressionResult> {
    const originalSize = data.length;

    // Skip compression for tiny payloads
    if (originalSize < TransferCompressionService.MIN_SIZE_BYTES) {
      return {
        data,
        algorithm: 'none',
        originalSize,
        compressedSize: originalSize,
        compressionRatio: 1.0,
      };
    }

    // Skip compression for already-compressed types
    const baseType = contentType.split(';')[0].trim().toLowerCase();
    if (TransferCompressionService.ALREADY_COMPRESSED_TYPES.has(baseType)) {
      this.logger.debug(
        `Skipping compression for ${contentType} (already compressed format)`,
      );
      return {
        data,
        algorithm: 'none',
        originalSize,
        compressedSize: originalSize,
        compressionRatio: 1.0,
      };
    }

    // Auto-select: prefer Brotli for text/JSON, gzip otherwise
    const selectedAlgorithm =
      (algorithm as string) === 'auto'
        ? this.selectAlgorithm(contentType)
        : (algorithm as CompressionAlgorithm);

    try {
      let compressed: Buffer;

      if (selectedAlgorithm === 'brotli') {
        compressed = await brotliCompress(data, {
          params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 }, // Balance speed vs ratio
        });
      } else {
        compressed = await gzip(data, { level: 6 });
      }

      const compressionRatio = originalSize / compressed.length;

      // Only use compressed version if it actually saves space
      if (compressed.length >= originalSize) {
        this.logger.debug(
          `Compression ineffective for ${contentType} — sending uncompressed`,
        );
        return { data, algorithm: 'none', originalSize, compressedSize: originalSize, compressionRatio: 1.0 };
      }

      this.logger.debug(
        `Compressed ${originalSize} → ${compressed.length} bytes ` +
          `(${Math.round((1 - compressed.length / originalSize) * 100)}% reduction, ${selectedAlgorithm})`,
      );

      return {
        data: compressed,
        algorithm: selectedAlgorithm,
        originalSize,
        compressedSize: compressed.length,
        compressionRatio,
      };
    } catch (error) {
      this.logger.error(
        `Compression failed for ${contentType}: ${error instanceof Error ? error.message : String(error)} — sending uncompressed`,
      );
      return {
        data,
        algorithm: 'none',
        originalSize,
        compressedSize: originalSize,
        compressionRatio: 1.0,
      };
    }
  }

  /**
   * Decompress data received from the other server.
   *
   * Requirements: 11.9
   *
   * @param data - Compressed buffer
   * @param algorithm - Algorithm used to compress
   */
  async decompress(
    data: Buffer,
    algorithm: CompressionAlgorithm,
  ): Promise<Buffer> {
    if (algorithm === 'none') {
      return data;
    }

    try {
      if (algorithm === 'brotli') {
        return await brotliDecompress(data);
      }
      return await gunzip(data);
    } catch (error) {
      this.logger.error(
        `Decompression failed (${algorithm}): ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new Error(
        `Failed to decompress data with ${algorithm}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Wrap a metadata/JSON payload with compression headers for HTTP transfer.
   * Returns the compressed buffer and the Content-Encoding header value.
   *
   * Requirements: 11.9
   */
  async compressPayload(payload: object): Promise<{
    buffer: Buffer;
    contentEncoding: string;
    originalSize: number;
    compressedSize: number;
  }> {
    const json = JSON.stringify(payload);
    const jsonBuffer = Buffer.from(json, 'utf8');

    const result = await this.compress(jsonBuffer, 'application/json');

    return {
      buffer: result.data,
      contentEncoding: result.algorithm === 'none' ? 'identity' : result.algorithm,
      originalSize: result.originalSize,
      compressedSize: result.compressedSize,
    };
  }

  /**
   * Decompress and parse a JSON payload.
   * Requirements: 11.9
   */
  async decompressPayload<T>(
    data: Buffer,
    algorithm: CompressionAlgorithm,
  ): Promise<T> {
    const decompressed = await this.decompress(data, algorithm);
    return JSON.parse(decompressed.toString('utf8')) as T;
  }

  /**
   * Calculate bandwidth savings from compression across multiple transfers.
   */
  calculateBandwidthSavings(results: CompressionResult[]): {
    totalOriginalBytes: number;
    totalCompressedBytes: number;
    savedBytes: number;
    savedPercent: number;
  } {
    const totalOriginalBytes = results.reduce((sum, r) => sum + r.originalSize, 0);
    const totalCompressedBytes = results.reduce((sum, r) => sum + r.compressedSize, 0);
    const savedBytes = totalOriginalBytes - totalCompressedBytes;
    const savedPercent =
      totalOriginalBytes > 0
        ? Math.round((savedBytes / totalOriginalBytes) * 100 * 10) / 10
        : 0;

    return { totalOriginalBytes, totalCompressedBytes, savedBytes, savedPercent };
  }

  // ─── Private Helpers ──────────────────────────────────────────────────────

  private selectAlgorithm(contentType: string): 'gzip' | 'brotli' {
    const type = contentType.split(';')[0].trim().toLowerCase();

    // Brotli gives better ratios for text/JSON
    if (
      type.includes('json') ||
      type.includes('text') ||
      type.includes('xml') ||
      type.includes('html') ||
      type.includes('javascript') ||
      type.includes('css')
    ) {
      return 'brotli';
    }

    // Gzip for everything else
    return 'gzip';
  }
}
