import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type BackupDocument = Backup & Document;

export enum BackupType {
  FULL = 'full',
  INCREMENTAL = 'incremental',
}

export enum BackupStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
  VERIFIED = 'verified',
}

/**
 * Backup metadata schema
 * Requirement 22.1: Full database backup every 24 hours
 * Requirement 22.2: Retain daily backups for minimum 30 days
 */
@Schema({ collection: 'backups', timestamps: true })
export class Backup {
  @Prop({ required: true, enum: BackupType })
  type!: BackupType;

  @Prop({ required: true, enum: BackupStatus, default: BackupStatus.PENDING })
  status!: BackupStatus;

  /** Timestamp when the backup was initiated */
  @Prop({ required: true })
  startedAt!: Date;

  /** Timestamp when the backup completed (or failed) */
  @Prop()
  completedAt?: Date;

  /** File size in bytes */
  @Prop({ default: 0 })
  sizeBytes!: number;

  /** Filesystem path or remote location of the backup file */
  @Prop({ required: true })
  location!: string;

  /** SHA-256 checksum for integrity verification (Requirement 22.5) */
  @Prop()
  checksum?: string;

  /** Error message if backup failed */
  @Prop()
  errorMessage?: string;

  /** Duration of the backup in milliseconds */
  @Prop()
  durationMs?: number;

  /** MongoDB database name that was backed up */
  @Prop({ required: true })
  databaseName!: string;

  /** Whether the backup has been verified (Requirement 22.5) */
  @Prop({ default: false })
  verified!: boolean;

  /** Expiry date — backups older than this should be cleaned up */
  @Prop({ required: true })
  expiresAt!: Date;

  /** Remote storage URL (S3-compatible) — Requirement 22.3 */
  @Prop()
  remoteLocation?: string;

  /** Remote storage object key (S3 key) */
  @Prop()
  remoteKey?: string;

  // Timestamps (automatically managed by Mongoose)
  createdAt?: Date;
  updatedAt?: Date;
}

export const BackupSchema = SchemaFactory.createForClass(Backup);

// Index for efficient querying by type and status
BackupSchema.index({ type: 1, status: 1 });
BackupSchema.index({ startedAt: -1 });
BackupSchema.index({ expiresAt: 1 });
