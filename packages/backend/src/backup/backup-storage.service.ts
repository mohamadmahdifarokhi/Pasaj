import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import * as https from 'https';
import * as http from 'http';

/**
 * S3-compatible backup storage configuration
 */
export interface S3BackupStorageConfig {
  /** S3 endpoint URL (e.g., https://s3.amazonaws.com or https://storage.example.com) */
  endpoint: string;
  /** S3 bucket name */
  bucket: string;
  /** AWS access key ID */
  accessKeyId: string;
  /** AWS secret access key */
  secretAccessKey: string;
  /** AWS region (default: us-east-1) */
  region: string;
  /** Key prefix for backup files (e.g., 'backups/') */
  prefix: string;
}

/**
 * Result of an upload operation
 */
export interface UploadResult {
  /** The S3 key (path) where the file was stored */
  key: string;
  /** The full URL to the uploaded file */
  url: string;
  /** Size of the uploaded file in bytes */
  sizeBytes: number;
  /** SHA-256 checksum of the uploaded file */
  checksum: string;
  /** Timestamp of the upload */
  uploadedAt: Date;
}

/**
 * BackupStorageService — uploads backups to S3-compatible cloud storage
 *
 * Requirement 22.3: Store backups on separate infrastructure from primary servers
 *
 * This service handles uploading backup archives (tar.gz) to an S3-compatible
 * storage provider (AWS S3, MinIO, ArvanCloud Object Storage, etc.), ensuring
 * backups are stored on separate infrastructure from the primary server.
 *
 * Uses AWS Signature V4 for authentication, compatible with any S3-compatible service.
 */
@Injectable()
export class BackupStorageService {
  private readonly logger = new Logger(BackupStorageService.name);

  constructor(private readonly configService: ConfigService) {}

  /**
   * Upload a backup file to S3-compatible cloud storage.
   *
   * @param filePath - Absolute path to the backup file (tar.gz archive)
   * @returns Upload result with key, URL, size, and checksum
   */
  async uploadBackup(filePath: string): Promise<UploadResult> {
    const config = this.getStorageConfig();

    if (!config.endpoint || !config.bucket || !config.accessKeyId || !config.secretAccessKey) {
      throw new Error(
        'Backup storage is not configured. Set BACKUP_S3_ENDPOINT, BACKUP_S3_BUCKET, ' +
          'BACKUP_S3_ACCESS_KEY_ID, and BACKUP_S3_SECRET_ACCESS_KEY environment variables.',
      );
    }

    if (!fs.existsSync(filePath)) {
      throw new Error(`Backup file not found: ${filePath}`);
    }

    const fileName = path.basename(filePath);
    const key = `${config.prefix}${fileName}`;
    const fileBuffer = fs.readFileSync(filePath);
    const sizeBytes = fileBuffer.length;
    const checksum = crypto.createHash('sha256').update(fileBuffer).digest('hex');
    const contentMd5 = crypto.createHash('md5').update(fileBuffer).digest('base64');

    this.logger.log(`Uploading backup to S3: ${key} (${sizeBytes} bytes)`);

    await this.putObject(config, key, fileBuffer, contentMd5);

    const url = this.buildObjectUrl(config, key);

    this.logger.log(`Backup uploaded successfully: ${url}`);

    return {
      key,
      url,
      sizeBytes,
      checksum,
      uploadedAt: new Date(),
    };
  }

  /**
   * List backup files stored in S3.
   *
   * @returns Array of object keys matching the backup prefix
   */
  async listBackups(): Promise<string[]> {
    const config = this.getStorageConfig();

    if (!config.endpoint || !config.bucket || !config.accessKeyId || !config.secretAccessKey) {
      throw new Error('Backup storage is not configured.');
    }

    const response = await this.listObjects(config);
    return response;
  }

  /**
   * Delete a backup file from S3 storage.
   *
   * @param key - The S3 object key to delete
   */
  async deleteBackup(key: string): Promise<void> {
    const config = this.getStorageConfig();

    if (!config.endpoint || !config.bucket || !config.accessKeyId || !config.secretAccessKey) {
      throw new Error('Backup storage is not configured.');
    }

    this.logger.log(`Deleting backup from S3: ${key}`);
    await this.deleteObject(config, key);
    this.logger.log(`Backup deleted successfully: ${key}`);
  }

  /**
   * Check if backup storage is configured and accessible.
   */
  async isConfigured(): Promise<boolean> {
    const config = this.getStorageConfig();
    return !!(config.endpoint && config.bucket && config.accessKeyId && config.secretAccessKey);
  }

  // ─── S3 Operations (AWS Signature V4) ──────────────────────────────────────

  /**
   * PUT an object to S3-compatible storage using AWS Signature V4.
   */
  protected async putObject(
    config: S3BackupStorageConfig,
    key: string,
    body: Buffer,
    contentMd5: string,
  ): Promise<void> {
    const now = new Date();
    const dateStamp = now.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const shortDate = dateStamp.substring(0, 8);

    const parsedEndpoint = new URL(config.endpoint);
    const host = `${config.bucket}.${parsedEndpoint.hostname}`;
    const pathname = `/${key}`;
    const protocol = parsedEndpoint.protocol;

    const headers: Record<string, string> = {
      Host: host,
      'Content-Type': 'application/gzip',
      'Content-Length': body.length.toString(),
      'Content-MD5': contentMd5,
      'x-amz-content-sha256': crypto.createHash('sha256').update(body).digest('hex'),
      'x-amz-date': dateStamp,
    };

    const signedHeaders = Object.keys(headers)
      .map((h) => h.toLowerCase())
      .sort()
      .join(';');

    const canonicalHeaders = Object.keys(headers)
      .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
      .map((h) => `${h.toLowerCase()}:${headers[h].trim()}`)
      .join('\n');

    const payloadHash = headers['x-amz-content-sha256'];

    const canonicalRequest = [
      'PUT',
      pathname,
      '', // query string
      canonicalHeaders + '\n',
      signedHeaders,
      payloadHash,
    ].join('\n');

    const credentialScope = `${shortDate}/${config.region}/s3/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      dateStamp,
      credentialScope,
      crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
    ].join('\n');

    const signingKey = this.getSignatureKey(
      config.secretAccessKey,
      shortDate,
      config.region,
      's3',
    );
    const signature = crypto
      .createHmac('sha256', signingKey)
      .update(stringToSign)
      .digest('hex');

    const authorization = `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    headers['Authorization'] = authorization;

    return new Promise<void>((resolve, reject) => {
      const requestModule = protocol === 'https:' ? https : http;
      const port = parsedEndpoint.port
        ? parseInt(parsedEndpoint.port, 10)
        : protocol === 'https:'
          ? 443
          : 80;

      const req = requestModule.request(
        {
          hostname: host,
          port,
          path: pathname,
          method: 'PUT',
          headers,
        },
        (res) => {
          let responseBody = '';
          res.on('data', (chunk) => (responseBody += chunk));
          res.on('end', () => {
            if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
              resolve();
            } else {
              reject(
                new Error(
                  `S3 PUT failed with status ${res.statusCode}: ${responseBody}`,
                ),
              );
            }
          });
        },
      );

      req.on('error', (err) => reject(new Error(`S3 PUT request error: ${err.message}`)));
      req.write(body);
      req.end();
    });
  }

  /**
   * List objects in the S3 bucket with the configured prefix.
   */
  protected async listObjects(config: S3BackupStorageConfig): Promise<string[]> {
    const now = new Date();
    const dateStamp = now.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const shortDate = dateStamp.substring(0, 8);

    const parsedEndpoint = new URL(config.endpoint);
    const host = `${config.bucket}.${parsedEndpoint.hostname}`;
    const pathname = '/';
    const queryString = `list-type=2&prefix=${encodeURIComponent(config.prefix)}`;
    const protocol = parsedEndpoint.protocol;

    const payloadHash = crypto.createHash('sha256').update('').digest('hex');

    const headers: Record<string, string> = {
      Host: host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': dateStamp,
    };

    const signedHeaders = Object.keys(headers)
      .map((h) => h.toLowerCase())
      .sort()
      .join(';');

    const canonicalHeaders = Object.keys(headers)
      .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
      .map((h) => `${h.toLowerCase()}:${headers[h].trim()}`)
      .join('\n');

    const canonicalRequest = [
      'GET',
      pathname,
      queryString,
      canonicalHeaders + '\n',
      signedHeaders,
      payloadHash,
    ].join('\n');

    const credentialScope = `${shortDate}/${config.region}/s3/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      dateStamp,
      credentialScope,
      crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
    ].join('\n');

    const signingKey = this.getSignatureKey(
      config.secretAccessKey,
      shortDate,
      config.region,
      's3',
    );
    const signature = crypto
      .createHmac('sha256', signingKey)
      .update(stringToSign)
      .digest('hex');

    const authorization = `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    headers['Authorization'] = authorization;

    return new Promise<string[]>((resolve, reject) => {
      const requestModule = protocol === 'https:' ? https : http;
      const port = parsedEndpoint.port
        ? parseInt(parsedEndpoint.port, 10)
        : protocol === 'https:'
          ? 443
          : 80;

      const req = requestModule.request(
        {
          hostname: host,
          port,
          path: `${pathname}?${queryString}`,
          method: 'GET',
          headers,
        },
        (res) => {
          let responseBody = '';
          res.on('data', (chunk) => (responseBody += chunk));
          res.on('end', () => {
            if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
              // Parse XML response to extract keys
              const keys = this.parseListObjectsResponse(responseBody);
              resolve(keys);
            } else {
              reject(
                new Error(
                  `S3 LIST failed with status ${res.statusCode}: ${responseBody}`,
                ),
              );
            }
          });
        },
      );

      req.on('error', (err) => reject(new Error(`S3 LIST request error: ${err.message}`)));
      req.end();
    });
  }

  /**
   * Delete an object from S3-compatible storage.
   */
  protected async deleteObject(config: S3BackupStorageConfig, key: string): Promise<void> {
    const now = new Date();
    const dateStamp = now.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const shortDate = dateStamp.substring(0, 8);

    const parsedEndpoint = new URL(config.endpoint);
    const host = `${config.bucket}.${parsedEndpoint.hostname}`;
    const pathname = `/${key}`;
    const protocol = parsedEndpoint.protocol;

    const payloadHash = crypto.createHash('sha256').update('').digest('hex');

    const headers: Record<string, string> = {
      Host: host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': dateStamp,
    };

    const signedHeaders = Object.keys(headers)
      .map((h) => h.toLowerCase())
      .sort()
      .join(';');

    const canonicalHeaders = Object.keys(headers)
      .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
      .map((h) => `${h.toLowerCase()}:${headers[h].trim()}`)
      .join('\n');

    const canonicalRequest = [
      'DELETE',
      pathname,
      '', // query string
      canonicalHeaders + '\n',
      signedHeaders,
      payloadHash,
    ].join('\n');

    const credentialScope = `${shortDate}/${config.region}/s3/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      dateStamp,
      credentialScope,
      crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
    ].join('\n');

    const signingKey = this.getSignatureKey(
      config.secretAccessKey,
      shortDate,
      config.region,
      's3',
    );
    const signature = crypto
      .createHmac('sha256', signingKey)
      .update(stringToSign)
      .digest('hex');

    const authorization = `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    headers['Authorization'] = authorization;

    return new Promise<void>((resolve, reject) => {
      const requestModule = protocol === 'https:' ? https : http;
      const port = parsedEndpoint.port
        ? parseInt(parsedEndpoint.port, 10)
        : protocol === 'https:'
          ? 443
          : 80;

      const req = requestModule.request(
        {
          hostname: host,
          port,
          path: pathname,
          method: 'DELETE',
          headers,
        },
        (res) => {
          let responseBody = '';
          res.on('data', (chunk) => (responseBody += chunk));
          res.on('end', () => {
            if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
              resolve();
            } else {
              reject(
                new Error(
                  `S3 DELETE failed with status ${res.statusCode}: ${responseBody}`,
                ),
              );
            }
          });
        },
      );

      req.on('error', (err) => reject(new Error(`S3 DELETE request error: ${err.message}`)));
      req.end();
    });
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  /**
   * Parse the XML response from S3 ListObjectsV2 to extract object keys.
   */
  private parseListObjectsResponse(xml: string): string[] {
    const keys: string[] = [];
    const keyRegex = /<Key>(.*?)<\/Key>/g;
    let match: RegExpExecArray | null;
    while ((match = keyRegex.exec(xml)) !== null) {
      keys.push(match[1]);
    }
    return keys;
  }

  /**
   * Derive the AWS Signature V4 signing key.
   */
  private getSignatureKey(
    secretKey: string,
    dateStamp: string,
    region: string,
    service: string,
  ): Buffer {
    const kDate = crypto
      .createHmac('sha256', `AWS4${secretKey}`)
      .update(dateStamp)
      .digest();
    const kRegion = crypto.createHmac('sha256', kDate).update(region).digest();
    const kService = crypto.createHmac('sha256', kRegion).update(service).digest();
    const kSigning = crypto.createHmac('sha256', kService).update('aws4_request').digest();
    return kSigning;
  }

  /**
   * Build the full URL for an uploaded object.
   */
  private buildObjectUrl(config: S3BackupStorageConfig, key: string): string {
    const parsedEndpoint = new URL(config.endpoint);
    return `${parsedEndpoint.protocol}//${config.bucket}.${parsedEndpoint.hostname}/${key}`;
  }

  /**
   * Read S3 storage configuration from environment variables.
   */
  getStorageConfig(): S3BackupStorageConfig {
    return {
      endpoint: this.configService.get<string>('BACKUP_S3_ENDPOINT') || '',
      bucket: this.configService.get<string>('BACKUP_S3_BUCKET') || '',
      accessKeyId: this.configService.get<string>('BACKUP_S3_ACCESS_KEY_ID') || '',
      secretAccessKey: this.configService.get<string>('BACKUP_S3_SECRET_ACCESS_KEY') || '',
      region: this.configService.get<string>('BACKUP_S3_REGION') || 'us-east-1',
      prefix: this.configService.get<string>('BACKUP_S3_PREFIX') || 'backups/',
    };
  }
}
