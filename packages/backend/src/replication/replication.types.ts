/**
 * Types for the content replication queue system.
 * Manages content synchronization between Iran and foreign servers.
 *
 * Requirements: 11.2, 11.3, 11.6, 11.7
 */

/**
 * Replication status for a content item
 */
export type ReplicationStatus =
  | 'pending'
  | 'queued'
  | 'in_progress'
  | 'completed'
  | 'failed'
  | 'retrying';

/**
 * Priority levels for replication jobs.
 * New content gets higher priority over historical content.
 * Requirement 11.6: Prioritize replication of new content over historical content
 */
export type ReplicationPriority = 'critical' | 'high' | 'normal' | 'low';

/**
 * Direction of replication
 */
export type ReplicationDirection = 'iran_to_foreign' | 'foreign_to_iran';

/**
 * Data for a replication queue job
 */
export interface ReplicationJobData {
  /** Content ID being replicated */
  contentId: string;
  /** User who owns the content */
  userId: string;
  /** Direction of replication */
  direction: ReplicationDirection;
  /** Source file URL to replicate */
  sourceFileUrl: string;
  /** File name for storage */
  fileName: string;
  /** MIME type of the content */
  contentType: string;
  /** SHA-256 checksum for integrity verification */
  checksumSha256: string;
  /** File size in bytes */
  fileSize: number;
  /** Priority level */
  priority: ReplicationPriority;
  /** Whether this is new content (uploaded recently) vs historical */
  isNewContent: boolean;
  /** Timestamp when the content was originally created */
  contentCreatedAt: Date;
  /** Number of retry attempts so far */
  attemptCount: number;
  /** Maximum retry attempts before giving up */
  maxAttempts: number;
  /** Metadata for tracking */
  metadata?: {
    title?: string;
    type?: 'video' | 'image';
    originalSource?: 'upload' | 'instagram' | 'scrape';
  };
}

/**
 * Result of a replication job execution
 */
export interface ReplicationJobResult {
  success: boolean;
  contentId: string;
  direction: ReplicationDirection;
  destinationUrl?: string;
  checksumVerified: boolean;
  processingTimeMs: number;
  error?: string;
}

/**
 * Options for adding a job to the replication queue
 */
export interface AddReplicationJobOptions {
  contentId: string;
  userId: string;
  direction: ReplicationDirection;
  sourceFileUrl: string;
  fileName: string;
  contentType: string;
  checksumSha256: string;
  fileSize: number;
  isNewContent?: boolean;
  contentCreatedAt?: Date;
  metadata?: {
    title?: string;
    type?: 'video' | 'image';
    originalSource?: 'upload' | 'instagram' | 'scrape';
  };
}

/**
 * Queue statistics for monitoring
 */
export interface ReplicationQueueStats {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  totalProcessed: number;
}

/**
 * Replication status summary for a content item
 */
export interface ContentReplicationStatus {
  contentId: string;
  iranToForeign: {
    status: ReplicationStatus;
    lastAttemptAt?: Date;
    completedAt?: Date;
    error?: string;
    attempts: number;
  };
  foreignToIran: {
    status: ReplicationStatus;
    lastAttemptAt?: Date;
    completedAt?: Date;
    error?: string;
    attempts: number;
  };
}
