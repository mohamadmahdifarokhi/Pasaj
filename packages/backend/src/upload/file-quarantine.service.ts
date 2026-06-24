import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';

/**
 * Quarantine status for a suspicious file
 */
export interface QuarantineRecord {
  /** Original file path before quarantine */
  originalPath: string;
  /** Path in quarantine directory */
  quarantinePath: string;
  /** SHA-256 hash of the file */
  fileHash: string;
  /** Reason for quarantine */
  reason: string;
  /** Timestamp when quarantined */
  quarantinedAt: Date;
  /** User ID who uploaded the file */
  userId?: string;
  /** Original filename */
  originalFilename?: string;
}

/**
 * File Quarantine Service
 *
 * Moves suspicious or potentially malicious files to an isolated quarantine
 * directory where they cannot be served or executed. Maintains a quarantine
 * log for audit purposes.
 *
 * Requirements: 3.2, 22.1 (file upload security)
 */
@Injectable()
export class FileQuarantineService {
  private readonly logger = new Logger(FileQuarantineService.name);

  /** Directory where quarantined files are stored */
  private readonly QUARANTINE_DIR: string;

  /** In-memory quarantine log (in production, persist to DB) */
  private readonly quarantineLog: QuarantineRecord[] = [];

  constructor() {
    this.QUARANTINE_DIR = process.env.QUARANTINE_DIR || '/tmp/pasaj-quarantine';
    this.ensureQuarantineDirExists();
  }

  /**
   * Quarantine a suspicious file buffer (in-memory, no disk path needed)
   * Used when a file is rejected before being written to disk.
   *
   * @param fileBuffer - The file content to quarantine
   * @param reason - Why the file is being quarantined
   * @param userId - The user who uploaded the file
   * @param originalFilename - The original filename
   * @returns The quarantine record
   */
  async quarantineBuffer(
    fileBuffer: Buffer,
    reason: string,
    userId?: string,
    originalFilename?: string,
  ): Promise<QuarantineRecord> {
    const fileHash = this.calculateHash(fileBuffer);
    const quarantineFilename = `${Date.now()}-${fileHash.slice(0, 16)}.quarantine`;
    const quarantinePath = path.join(this.QUARANTINE_DIR, quarantineFilename);

    try {
      await fs.writeFile(quarantinePath, fileBuffer, { mode: 0o600 }); // Owner read/write only
      this.logger.warn(
        `File quarantined: ${quarantineFilename} | Reason: ${reason} | User: ${userId || 'unknown'} | Original: ${originalFilename || 'unknown'}`,
      );
    } catch (error) {
      this.logger.error(`Failed to write quarantine file: ${error.message}`);
      // Even if we can't write to disk, log the quarantine event
    }

    const record: QuarantineRecord = {
      originalPath: 'in-memory',
      quarantinePath,
      fileHash,
      reason,
      quarantinedAt: new Date(),
      userId,
      originalFilename,
    };

    this.quarantineLog.push(record);
    return record;
  }

  /**
   * Quarantine a file from disk
   *
   * @param filePath - Path to the file to quarantine
   * @param reason - Why the file is being quarantined
   * @param userId - The user who uploaded the file
   * @param originalFilename - The original filename
   * @returns The quarantine record
   */
  async quarantineFile(
    filePath: string,
    reason: string,
    userId?: string,
    originalFilename?: string,
  ): Promise<QuarantineRecord> {
    let fileHash = 'unknown';

    try {
      const fileBuffer = await fs.readFile(filePath);
      fileHash = this.calculateHash(fileBuffer);
    } catch (error) {
      this.logger.error(`Could not read file for hashing: ${error.message}`);
    }

    const quarantineFilename = `${Date.now()}-${fileHash.slice(0, 16)}.quarantine`;
    const quarantinePath = path.join(this.QUARANTINE_DIR, quarantineFilename);

    try {
      // Move file to quarantine (rename if same filesystem, otherwise copy+delete)
      await fs.rename(filePath, quarantinePath);
      // Restrict permissions on quarantined file
      await fs.chmod(quarantinePath, 0o600);
      this.logger.warn(
        `File moved to quarantine: ${quarantineFilename} | Reason: ${reason} | User: ${userId || 'unknown'}`,
      );
    } catch (error) {
      // If rename fails (cross-device), try copy + delete
      try {
        const fileBuffer = await fs.readFile(filePath);
        await fs.writeFile(quarantinePath, fileBuffer, { mode: 0o600 });
        await fs.unlink(filePath);
        this.logger.warn(`File copied to quarantine (cross-device): ${quarantineFilename}`);
      } catch (copyError) {
        this.logger.error(`Failed to quarantine file: ${copyError.message}`);
      }
    }

    const record: QuarantineRecord = {
      originalPath: filePath,
      quarantinePath,
      fileHash,
      reason,
      quarantinedAt: new Date(),
      userId,
      originalFilename,
    };

    this.quarantineLog.push(record);
    return record;
  }

  /**
   * Get the quarantine log for audit purposes
   * Requirements: 22.1 (audit trail)
   */
  getQuarantineLog(): QuarantineRecord[] {
    return [...this.quarantineLog];
  }

  /**
   * Get quarantine records for a specific user
   */
  getQuarantineLogForUser(userId: string): QuarantineRecord[] {
    return this.quarantineLog.filter((r) => r.userId === userId);
  }

  /**
   * Check if a file hash has been previously quarantined
   * Useful for blocking re-uploads of known malicious files
   */
  isHashQuarantined(fileHash: string): boolean {
    return this.quarantineLog.some((r) => r.fileHash === fileHash);
  }

  /**
   * Calculate SHA-256 hash of a buffer
   */
  calculateHash(buffer: Buffer): string {
    return crypto.createHash('sha256').update(buffer).digest('hex');
  }

  /**
   * Ensure the quarantine directory exists with restricted permissions
   */
  private async ensureQuarantineDirExists(): Promise<void> {
    try {
      await fs.mkdir(this.QUARANTINE_DIR, { recursive: true, mode: 0o700 }); // Owner only
      this.logger.log(`Quarantine directory initialized: ${this.QUARANTINE_DIR}`);
    } catch (error) {
      this.logger.error(`Failed to create quarantine directory: ${error.message}`);
    }
  }
}
