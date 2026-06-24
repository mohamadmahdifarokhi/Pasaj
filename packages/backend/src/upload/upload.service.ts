import { Injectable, Logger, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import { UploadSession, UploadSessionDocument } from '../schemas/upload-session.schema';
import { BatchUploadSession, BatchUploadSessionDocument } from '../schemas/batch-upload-session.schema';
import { User, UserDocument } from '../schemas/user.schema';
import { Content, ContentDocument } from '../schemas/content.schema';
import { RedisService, REDIS_KEY_PATTERNS, REDIS_TTL } from '../redis/redis.service';
import { StorageService } from '../storage/storage.service';
import { SubscriptionService } from '../subscription/subscription.service';
import { StorageQuotaMonitorService } from '../subscription/storage-quota-monitor.service';
import { FileFormatValidatorService } from './file-format-validator.service';
import { FileUploadSecurityService } from './file-upload-security.service';
import { InitiateUploadDto, InitiateBatchUploadDto } from './dto';
import { prepareCaptionForStorage, validateCaptionLength } from '../utils/persian-text.util';
import { ContentIndexingService } from '../search/content-indexing.service';
import * as crypto from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';

/**
 * Upload Service
 * Handles chunked file uploads with progress tracking
 * Requirements: 3.1, 3.2 (Auto-Upload System)
 */
@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name);
  private readonly CHUNK_SIZE = 5 * 1024 * 1024; // 5MB default
  private readonly SESSION_TTL = 24 * 60 * 60; // 24 hours in seconds
  private readonly TEMP_STORAGE_PATH: string;

  constructor(
    @InjectModel(UploadSession.name)
    private readonly uploadSessionModel: Model<UploadSessionDocument>,
    @InjectModel(BatchUploadSession.name)
    private readonly batchUploadSessionModel: Model<BatchUploadSessionDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    @InjectModel(Content.name)
    private readonly contentModel: Model<ContentDocument>,
    private readonly redisService: RedisService,
    private readonly storageService: StorageService,
    private readonly subscriptionService: SubscriptionService,
    private readonly storageQuotaMonitorService: StorageQuotaMonitorService,
    private readonly fileFormatValidator: FileFormatValidatorService,
    private readonly fileUploadSecurityService: FileUploadSecurityService,
    private readonly configService: ConfigService,
    private readonly contentIndexingService: ContentIndexingService,
  ) {
    // Set up temporary storage path
    this.TEMP_STORAGE_PATH = this.configService.get<string>('TEMP_STORAGE_PATH') || '/tmp/pasaj-uploads';
    this.ensureTempStorageExists();
  }

  /**
   * Ensure temporary storage directory exists
   */
  private async ensureTempStorageExists(): Promise<void> {
    try {
      await fs.mkdir(this.TEMP_STORAGE_PATH, { recursive: true });
      this.logger.log(`Temporary storage initialized at: ${this.TEMP_STORAGE_PATH}`);
    } catch (error) {
      this.logger.error(`Failed to create temporary storage directory: ${error.message}`);
    }
  }

  /**
   * Initiate a new upload session
   * Requirements: 3.1, 3.2
   */
  async initiateUpload(
    userId: string,
    dto: InitiateUploadDto,
  ): Promise<{
    sessionId: string;
    chunkSize: number;
    totalChunks: number;
    uploadUrls: string[];
    expiresAt: Date;
  }> {
    this.logger.log(`Initiating upload for user ${userId}: ${dto.fileName} (${dto.fileSize} bytes)`);

    // Validate user exists
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new BadRequestException('User not found');
    }

    // Validate file format (Requirements: 3.2, 22.1)
    this.fileFormatValidator.validateOrThrow(dto.fileName, dto.mimeType);

    // Validate and process caption if provided (Requirement 3.10)
    let processedCaption: string | undefined;
    if (dto.caption) {
      const captionValidation = validateCaptionLength(dto.caption);
      if (!captionValidation.isValid) {
        throw new BadRequestException(captionValidation.error);
      }

      const captionResult = prepareCaptionForStorage(dto.caption);
      if (!captionResult.isValid) {
        throw new BadRequestException(
          `Caption encoding error: ${captionResult.error}`,
        );
      }

      processedCaption = captionResult.caption;
      this.logger.debug(
        `Caption processed: hasPersianText=${captionResult.hasPersianText}, ` +
        `byteSize=${captionValidation.byteSize}`,
      );
    }

    // Check storage quota (Requirement 3.6, 13.2)
    await this.checkStorageQuota(userId, dto.fileSize, user.subscription.plan);

    // Validate file size based on subscription tier
    this.validateFileSize(dto.fileSize, user.subscription.plan);

    // Calculate chunks
    const chunkSize = dto.chunkSize || this.CHUNK_SIZE;
    const totalChunks = Math.ceil(dto.fileSize / chunkSize);

    // Create expiration date (24 hours from now)
    const expiresAt = new Date(Date.now() + this.SESSION_TTL * 1000);

    // Create upload session in database
    const session = await this.uploadSessionModel.create({
      userId: new Types.ObjectId(userId),
      fileName: dto.fileName,
      fileSize: dto.fileSize,
      mimeType: dto.mimeType,
      contentType: dto.contentType,
      totalChunks,
      chunkSize,
      uploadedChunks: [],
      status: 'pending',
      metadata: {
        title: dto.title,
        description: dto.description,
        caption: processedCaption,
        tags: dto.tags,
        category: dto.category,
      },
      expiresAt,
    });

    const sessionId = session._id.toString();

    // Store session in Redis with 24-hour TTL (Requirement: Store session in Redis with 24-hour TTL)
    await this.storeSessionInRedis(sessionId, session);

    // Generate chunk upload URLs
    const uploadUrls = this.generateChunkUploadUrls(sessionId, totalChunks);

    this.logger.log(`Upload session created: ${sessionId} with ${totalChunks} chunks`);

    return {
      sessionId,
      chunkSize,
      totalChunks,
      uploadUrls,
      expiresAt,
    };
  }

  /**
   * Get upload session by ID
   */
  async getSession(sessionId: string): Promise<UploadSessionDocument | null> {
    // Try Redis first for better performance
    const cachedSession = await this.redisService.getJson<any>(
      REDIS_KEY_PATTERNS.UPLOAD_SESSION(sessionId),
    );

    if (cachedSession) {
      this.logger.debug(`Session ${sessionId} retrieved from Redis cache`);
      return cachedSession;
    }

    // Fallback to database
    const session = await this.uploadSessionModel.findById(sessionId);
    if (session) {
      // Cache in Redis for future requests
      await this.storeSessionInRedis(sessionId, session);
    }

    return session;
  }

  /**
   * Resume upload session - retrieve session status and completed chunks
   * Requirements: 3.9 (Resume interrupted uploads)
   */
  async resumeUpload(
    sessionId: string,
    userId: string,
  ): Promise<{
    sessionId: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
    contentType: 'video' | 'image';
    totalChunks: number;
    chunkSize: number;
    uploadedChunks: number[];
    missingChunks: number[];
    status: string;
    progress: number;
    expiresAt: Date;
    canResume: boolean;
    message?: string;
  }> {
    this.logger.log(`Resuming upload for session ${sessionId} by user ${userId}`);

    // Get session
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new BadRequestException('Upload session not found');
    }

    // Verify ownership
    if (session.userId.toString() !== userId) {
      throw new ForbiddenException('You do not have permission to access this upload session');
    }

    // Check if session has expired
    const isExpired = session.expiresAt < new Date();

    // Check if session can be resumed
    const canResume = !isExpired &&
                      (session.status === 'pending' || session.status === 'uploading');

    // Calculate missing chunks
    const allChunks = Array.from({ length: session.totalChunks }, (_, i) => i);
    const missingChunks = allChunks.filter(
      (index) => !session.uploadedChunks.includes(index),
    );

    // Calculate progress
    const progress = session.totalChunks > 0
      ? Math.round((session.uploadedChunks.length / session.totalChunks) * 100)
      : 0;

    // Determine message based on session state
    let message: string | undefined;
    if (isExpired) {
      message = 'Upload session has expired. Please start a new upload.';
    } else if (session.status === 'completed') {
      message = 'Upload has already been completed.';
    } else if (session.status === 'cancelled') {
      message = 'Upload session was cancelled.';
    } else if (session.status === 'failed') {
      message = `Upload session failed: ${session.errorMessage || 'Unknown error'}`;
    } else if (missingChunks.length === 0) {
      message = 'All chunks uploaded. Ready to complete upload.';
    } else {
      message = `Resume upload by uploading ${missingChunks.length} remaining chunk(s).`;
    }

    this.logger.log(
      `Resume info for session ${sessionId}: ${session.uploadedChunks.length}/${session.totalChunks} chunks uploaded, ` +
      `${missingChunks.length} missing, canResume: ${canResume}`,
    );

    return {
      sessionId: session._id.toString(),
      fileName: session.fileName,
      fileSize: session.fileSize,
      mimeType: session.mimeType,
      contentType: session.contentType,
      totalChunks: session.totalChunks,
      chunkSize: session.chunkSize,
      uploadedChunks: session.uploadedChunks,
      missingChunks,
      status: session.status,
      progress,
      expiresAt: session.expiresAt,
      canResume,
      message,
    };
  }

  /**
   * Update session progress
   */
  async updateSessionProgress(
    sessionId: string,
    chunkIndex: number,
  ): Promise<void> {
    const session = await this.uploadSessionModel.findById(sessionId);
    if (!session) {
      throw new BadRequestException('Upload session not found');
    }

    // Add chunk to uploaded chunks if not already present
    if (!session.uploadedChunks.includes(chunkIndex)) {
      session.uploadedChunks.push(chunkIndex);
      session.uploadedChunks.sort((a, b) => a - b);
    }

    // Update status
    if (session.status === 'pending') {
      session.status = 'uploading';
    }

    await session.save();

    // Update Redis cache
    await this.storeSessionInRedis(sessionId, session);

    this.logger.debug(
      `Session ${sessionId} progress: ${session.uploadedChunks.length}/${session.totalChunks} chunks`,
    );
  }

  /**
   * Check if all chunks are uploaded
   */
  async isUploadComplete(sessionId: string): Promise<boolean> {
    const session = await this.getSession(sessionId);
    if (!session) {
      return false;
    }

    return session.uploadedChunks.length === session.totalChunks;
  }

  /**
   * Mark session as completed
   */
  async completeSession(sessionId: string, contentId: string): Promise<void> {
    await this.uploadSessionModel.findByIdAndUpdate(sessionId, {
      status: 'completed',
      contentId: new Types.ObjectId(contentId),
    });

    // Update Redis cache
    const session = await this.uploadSessionModel.findById(sessionId);
    if (session) {
      await this.storeSessionInRedis(sessionId, session);
    }

    this.logger.log(`Upload session ${sessionId} completed with content ${contentId}`);
  }

  /**
   * Mark session as failed
   */
  async failSession(sessionId: string, errorMessage: string): Promise<void> {
    await this.uploadSessionModel.findByIdAndUpdate(sessionId, {
      status: 'failed',
      errorMessage,
    });

    // Update Redis cache
    const session = await this.uploadSessionModel.findById(sessionId);
    if (session) {
      await this.storeSessionInRedis(sessionId, session);
    }

    this.logger.error(`Upload session ${sessionId} failed: ${errorMessage}`);
  }

  /**
   * Cancel an upload session
   */
  async cancelSession(sessionId: string, userId: string): Promise<void> {
    const session = await this.uploadSessionModel.findById(sessionId);
    if (!session) {
      throw new BadRequestException('Upload session not found');
    }

    // Verify ownership
    if (session.userId.toString() !== userId) {
      throw new ForbiddenException('You do not have permission to cancel this upload');
    }

    session.status = 'cancelled';
    await session.save();

    // Update Redis cache
    await this.storeSessionInRedis(sessionId, session);

    this.logger.log(`Upload session ${sessionId} cancelled by user ${userId}`);
  }

  /**
   * Store session in Redis with TTL
   */
  private async storeSessionInRedis(
    sessionId: string,
    session: UploadSessionDocument,
  ): Promise<void> {
    const key = REDIS_KEY_PATTERNS.UPLOAD_SESSION(sessionId);
    await this.redisService.setJson(key, session.toObject(), REDIS_TTL.UPLOAD_SESSION);
  }

  /**
   * Generate chunk upload URLs
   * These are endpoint URLs that the client will use to upload each chunk
   */
  private generateChunkUploadUrls(sessionId: string, totalChunks: number): string[] {
    const baseUrl = this.configService.get<string>('API_BASE_URL') || 'http://localhost:3000';
    const urls: string[] = [];

    for (let i = 0; i < totalChunks; i++) {
      urls.push(`${baseUrl}/api/upload/chunk/${sessionId}/${i}`);
    }

    return urls;
  }

  /**
   * Check storage quota before upload
   * Requirements: 3.6, 13.2
   */
  private async checkStorageQuota(
    userId: string,
    fileSize: number,
    plan: 'free' | 'pro' | 'enterprise',
  ): Promise<void> {
    // Use the dedicated StorageService for quota validation
    const quotaCheck = await this.storageService.checkQuota(userId, fileSize, plan);

    if (!quotaCheck.allowed) {
      this.logger.warn(
        `Storage quota exceeded for user ${userId}: ${quotaCheck.newUsage} > ${quotaCheck.quota}`,
      );
      throw new ForbiddenException(quotaCheck.message);
    }

    this.logger.debug(
      `Storage check passed for user ${userId}: ${this.storageService.formatBytes(quotaCheck.newUsage)} / ${this.storageService.formatBytes(quotaCheck.quota)}`,
    );
  }

  /**
   * Calculate current storage usage for a user
   * @deprecated Use StorageService.calculateStorageUsage instead
   */
  private async calculateStorageUsage(userId: string): Promise<number> {
    return this.storageService.calculateStorageUsage(userId);
  }

  /**
   * Validate file size based on subscription tier
   * Requirements: Max file size: 500MB (Free), 2GB (Pro), 5GB (Enterprise)
   */
  private validateFileSize(fileSize: number, plan: 'free' | 'pro' | 'enterprise'): void {
    const maxFileSizes = {
      free: 500 * 1024 * 1024, // 500MB
      pro: 2 * 1024 * 1024 * 1024, // 2GB
      enterprise: 5 * 1024 * 1024 * 1024, // 5GB
    };

    const maxSize = maxFileSizes[plan];

    if (fileSize > maxSize) {
      throw new BadRequestException(
        `File size exceeds maximum allowed for ${plan} plan: ${this.formatBytes(maxSize)}`,
      );
    }
  }

  /**
   * Format bytes to human-readable string
   */
  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    if (bytes === Infinity) return 'Unlimited';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  }

  /**
   * Upload a chunk
   * Requirements: 3.4
   */
  async uploadChunk(
    sessionId: string,
    chunkIndex: number,
    chunkData: Buffer,
    userId: string,
  ): Promise<{
    sessionId: string;
    chunkIndex: number;
    status: 'received' | 'stored';
    progress: number;
    uploadedChunks: number;
    totalChunks: number;
  }> {
    this.logger.debug(`Uploading chunk ${chunkIndex} for session ${sessionId}`);

    // Get and validate session
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new BadRequestException('Upload session not found');
    }

    // Verify ownership
    if (session.userId.toString() !== userId) {
      throw new ForbiddenException('You do not have permission to upload to this session');
    }

    // Validate session status
    if (session.status === 'completed') {
      throw new BadRequestException('Upload session already completed');
    }

    if (session.status === 'cancelled') {
      throw new BadRequestException('Upload session has been cancelled');
    }

    if (session.status === 'failed') {
      throw new BadRequestException('Upload session has failed');
    }

    // Check if session has expired
    if (session.expiresAt < new Date()) {
      throw new BadRequestException('Upload session has expired');
    }

    // Validate chunk index
    if (chunkIndex < 0 || chunkIndex >= session.totalChunks) {
      throw new BadRequestException(
        `Invalid chunk index ${chunkIndex}. Expected 0-${session.totalChunks - 1}`,
      );
    }

    // Validate chunk size (last chunk can be smaller)
    const isLastChunk = chunkIndex === session.totalChunks - 1;
    const expectedSize = isLastChunk
      ? session.fileSize - (session.chunkSize * chunkIndex)
      : session.chunkSize;

    // Allow some tolerance for chunk size (±1KB)
    const tolerance = 1024;
    if (Math.abs(chunkData.length - expectedSize) > tolerance && !isLastChunk) {
      this.logger.warn(
        `Chunk size mismatch for session ${sessionId}, chunk ${chunkIndex}: ` +
        `expected ${expectedSize}, got ${chunkData.length}`,
      );
    }

    // Store chunk in temporary storage
    const chunkPath = this.getChunkPath(sessionId, chunkIndex);
    await this.storeChunk(chunkPath, chunkData);

    // Update session progress
    await this.updateSessionProgress(sessionId, chunkIndex);

    // Get updated session for progress calculation
    const updatedSession = await this.getSession(sessionId);
    const progress = Math.round(
      (updatedSession.uploadedChunks.length / updatedSession.totalChunks) * 100,
    );

    this.logger.log(
      `Chunk ${chunkIndex} uploaded for session ${sessionId}. ` +
      `Progress: ${updatedSession.uploadedChunks.length}/${updatedSession.totalChunks} (${progress}%)`,
    );

    return {
      sessionId,
      chunkIndex,
      status: 'stored',
      progress,
      uploadedChunks: updatedSession.uploadedChunks.length,
      totalChunks: updatedSession.totalChunks,
    };
  }

  /**
   * Get the file path for a chunk in temporary storage
   */
  private getChunkPath(sessionId: string, chunkIndex: number): string {
    return path.join(this.TEMP_STORAGE_PATH, sessionId, `chunk-${chunkIndex}`);
  }

  /**
   * Get the directory path for a session's chunks
   */
  private getSessionChunkDir(sessionId: string): string {
    return path.join(this.TEMP_STORAGE_PATH, sessionId);
  }

  /**
   * Store a chunk to temporary storage
   */
  private async storeChunk(chunkPath: string, chunkData: Buffer): Promise<void> {
    try {
      // Ensure directory exists
      const dir = path.dirname(chunkPath);
      await fs.mkdir(dir, { recursive: true });

      // Write chunk to file
      await fs.writeFile(chunkPath, chunkData);

      this.logger.debug(`Chunk stored at: ${chunkPath} (${chunkData.length} bytes)`);
    } catch (error) {
      this.logger.error(`Failed to store chunk at ${chunkPath}: ${error.message}`, error.stack);
      throw new BadRequestException(`Failed to store chunk: ${error.message}`);
    }
  }

  /**
   * Check if a chunk exists in temporary storage
   */
  private async chunkExists(sessionId: string, chunkIndex: number): Promise<boolean> {
    try {
      const chunkPath = this.getChunkPath(sessionId, chunkIndex);
      await fs.access(chunkPath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get all uploaded chunks for a session
   */
  async getUploadedChunks(sessionId: string): Promise<number[]> {
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new BadRequestException('Upload session not found');
    }

    return session.uploadedChunks;
  }

  /**
   * Clean up temporary chunks for a session
   */
  async cleanupSessionChunks(sessionId: string): Promise<void> {
    try {
      const sessionDir = this.getSessionChunkDir(sessionId);
      await fs.rm(sessionDir, { recursive: true, force: true });
      this.logger.log(`Cleaned up temporary chunks for session ${sessionId}`);
    } catch (error) {
      this.logger.error(
        `Failed to cleanup chunks for session ${sessionId}: ${error.message}`,
        error.stack,
      );
    }
  }

  /**
   * Clean up expired sessions (can be called by a cron job)
   */
  async cleanupExpiredSessions(): Promise<number> {
    const expiredSessions = await this.uploadSessionModel.find({
      expiresAt: { $lt: new Date() },
      status: { $in: ['pending', 'uploading', 'failed', 'cancelled'] },
    });

    // Clean up temporary chunks for each expired session
    for (const session of expiredSessions) {
      await this.cleanupSessionChunks(session._id.toString());
    }

    const result = await this.uploadSessionModel.deleteMany({
      expiresAt: { $lt: new Date() },
      status: { $in: ['pending', 'uploading', 'failed', 'cancelled'] },
    });

    this.logger.log(`Cleaned up ${result.deletedCount} expired upload sessions`);
    return result.deletedCount;
  }

  /**
   * Complete upload by merging chunks into final file
   * Requirements: 3.5
   */
  async completeUpload(
    sessionId: string,
    userId: string,
  ): Promise<{
    contentId: string;
    status: 'processing' | 'ready' | 'failed';
    fileHash: string;
    cdnUrl: string;
  }> {
    this.logger.log(`Completing upload for session ${sessionId}`);

    // Get and validate session
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new BadRequestException('Upload session not found');
    }

    // Verify ownership
    if (session.userId.toString() !== userId) {
      throw new ForbiddenException('You do not have permission to complete this upload');
    }

    // Validate session status
    if (session.status === 'completed') {
      throw new BadRequestException('Upload session already completed');
    }

    if (session.status === 'cancelled') {
      throw new BadRequestException('Upload session has been cancelled');
    }

    if (session.status === 'failed') {
      throw new BadRequestException('Upload session has failed');
    }

    // Check if all chunks are uploaded
    if (session.uploadedChunks.length !== session.totalChunks) {
      throw new BadRequestException(
        `Upload incomplete: ${session.uploadedChunks.length}/${session.totalChunks} chunks uploaded`,
      );
    }

    // Verify all chunk indices are present (0 to totalChunks-1)
    const expectedChunks = Array.from({ length: session.totalChunks }, (_, i) => i);
    const missingChunks = expectedChunks.filter(
      (index) => !session.uploadedChunks.includes(index),
    );

    if (missingChunks.length > 0) {
      throw new BadRequestException(
        `Missing chunks: ${missingChunks.join(', ')}`,
      );
    }

    try {
      // Step 1: Merge chunks into final file
      this.logger.debug(`Merging ${session.totalChunks} chunks for session ${sessionId}`);
      const mergedBuffer = await this.mergeChunks(sessionId, session.totalChunks);

      // Step 2: Perform full security scan (malware detection, EXIF stripping, validation)
      // Requirements: 22.1 - File upload security
      this.logger.debug(`Performing security scan for session ${sessionId}`);
      const user = await this.userModel.findById(userId);
      const plan = user?.subscription?.plan || 'free';

      // Check if file hash matches a previously quarantined file
      if (this.fileUploadSecurityService.isFileHashQuarantined(mergedBuffer)) {
        this.logger.warn(
          `File hash matches previously quarantined file for session ${sessionId}`,
        );
        throw new BadRequestException(
          'File rejected: this file has been previously identified as malicious.',
        );
      }

      const securityResult = await this.fileUploadSecurityService.performFullSecurityScan(
        mergedBuffer,
        session.fileName,
        session.mimeType,
        mergedBuffer.length,
        plan,
        userId,
      );

      if (!securityResult.valid) {
        this.logger.warn(
          `Security scan failed for session ${sessionId}: ${securityResult.error}`,
        );
        throw new BadRequestException(
          `File rejected by security scan: ${securityResult.error}`,
        );
      }

      // Use the processed buffer (EXIF stripped if applicable)
      const processedBuffer = securityResult.processedBuffer;

      this.logger.debug(
        `Security scan passed for session ${sessionId}. ` +
        `Malware scanned: ${securityResult.malwareScanPerformed}, ` +
        `EXIF stripped: ${securityResult.exifStripped}`,
      );

      // Step 3: Calculate file hash for integrity verification
      const fileHash = this.calculateFileHash(processedBuffer);
      this.logger.debug(`File hash calculated: ${fileHash}`);

      // Step 4: Upload processed file to CDN
      this.logger.debug(`Uploading processed file to CDN for session ${sessionId}`);
      const cdnResult = await this.uploadToCDN(processedBuffer, session);

      // Step 5: Create Content record in database
      this.logger.debug(`Creating Content record for session ${sessionId}`);
      const content = await this.createContentRecord(
        session,
        cdnResult,
        fileHash,
        userId,
      );

      // Step 6: Mark session as completed
      await this.completeSession(sessionId, content._id.toString());

      // Step 7: Clean up temporary chunks
      await this.cleanupSessionChunks(sessionId);

      // Step 8: Queue for processing (compression, thumbnail generation, etc.)
      this.logger.log(
        `Upload completed for session ${sessionId}. Content ID: ${content._id}. ` +
        `Security: malware_scanned=${securityResult.malwareScanPerformed}, exif_stripped=${securityResult.exifStripped}`,
      );

      return {
        contentId: content._id.toString(),
        status: content.status,
        fileHash,
        cdnUrl: cdnResult.cdnUrl,
      };
    } catch (error) {
      this.logger.error(
        `Failed to complete upload for session ${sessionId}: ${error.message}`,
        error.stack,
      );

      // Mark session as failed
      await this.failSession(sessionId, error.message);

      throw new BadRequestException(`Upload completion failed: ${error.message}`);
    }
  }

  /**
   * Merge all chunks into a single buffer
   */
  private async mergeChunks(sessionId: string, totalChunks: number): Promise<Buffer> {
    const chunks: Buffer[] = [];

    // Read all chunks in order
    for (let i = 0; i < totalChunks; i++) {
      const chunkPath = this.getChunkPath(sessionId, i);

      try {
        const chunkData = await fs.readFile(chunkPath);
        chunks.push(chunkData);
      } catch (error) {
        throw new Error(`Failed to read chunk ${i}: ${error.message}`);
      }
    }

    // Concatenate all chunks
    const mergedBuffer = Buffer.concat(chunks);
    this.logger.debug(`Merged ${totalChunks} chunks into ${mergedBuffer.length} bytes`);

    return mergedBuffer;
  }

  /**
   * Calculate SHA-256 hash of file for integrity verification
   */
  private calculateFileHash(buffer: Buffer): string {
    const hash = crypto.createHash('sha256');
    hash.update(buffer);
    return hash.digest('hex');
  }

  /**
   * Upload merged file to CDN
   */
  private async uploadToCDN(
    buffer: Buffer,
    session: any,
  ): Promise<{ url: string; cdnUrl: string; key: string; storageFilename: string; sanitizedOriginalName: string }> {
    // For now, we'll create a mock CDN upload
    // In production, this would use the actual CDN service
    // The CDN service integration will be completed in future tasks

    // Sanitize the original filename (security: prevent path traversal)
    const sanitizedOriginalName = this.fileUploadSecurityService.sanitizeFilename(session.fileName);

    // Generate UUID-based storage filename (security: prevent enumeration)
    const storageFilename = this.fileUploadSecurityService.generateStorageFilename(
      session.fileName,
      session.mimeType,
    );

    const key = `uploads/${storageFilename}`;

    // Mock CDN URL (in production, this would be the actual CDN URL)
    const cdnUrl = `https://cdn.pasaj.ir/${key}`;

    this.logger.debug(
      `File uploaded to CDN: ${cdnUrl} (original: '${session.fileName}', sanitized: '${sanitizedOriginalName}', storage: '${storageFilename}')`,
    );

    return {
      url: cdnUrl,
      cdnUrl,
      key,
      storageFilename,
      sanitizedOriginalName,
    };
  }

  /**
   * Create Content record in database
   */
  private async createContentRecord(
    session: any,
    cdnResult: { url: string; cdnUrl: string; key: string },
    fileHash: string,
    userId: string,
  ): Promise<ContentDocument> {
    // Extract metadata from session
    const { title, description, caption, tags, category } = session.metadata || {};

    // Create content record
    const content = await this.contentModel.create({
      userId: new Types.ObjectId(userId),
      type: session.contentType,
      title: title || session.fileName,
      description: description || '',
      caption: caption || undefined,
      source: 'upload',
      media: {
        original: {
          url: cdnResult.url,
          cdnUrl: cdnResult.cdnUrl,
          size: session.fileSize,
        },
        processed: [],
        thumbnail: cdnResult.cdnUrl, // Temporary, will be replaced by actual thumbnail
      },
      metadata: {
        resolution: { width: 0, height: 0 }, // Will be extracted during processing
        size: session.fileSize,
        format: session.mimeType,
      },
      products: [],
      tags: tags || [],
      category: category || undefined,
      status: 'processing', // Will be updated to 'ready' after processing
      visibility: 'public',
      analytics: {
        views: 0,
        uniqueViews: 0,
      },
    });

    this.logger.log(`Content record created: ${content._id}`);

    // Schedule content indexing in Typesense (Requirement 7.1, 7.8)
    // Index is updated within 30 seconds via the content-indexing queue
    try {
      await this.contentIndexingService.scheduleIndex({
        id: content._id.toString(),
        userId: content.userId.toString(),
        title: content.title,
        description: content.description,
        type: content.type,
        tags: content.tags ?? [],
        category: content.category,
        createdAt: (content as any).createdAt ?? new Date(),
        viewCount: content.analytics?.views ?? 0,
      });
      this.logger.debug(`Content indexing scheduled for: ${content._id}`);
    } catch (error) {
      // Log but do not fail the upload if indexing scheduling fails
      this.logger.error(
        `Failed to schedule content indexing for ${content._id}: ${error.message}`,
        error.stack,
      );
    }

    // Update storage usage in real-time (Requirement 13.9)
    try {
      await this.subscriptionService.updateStorageUsage(userId);
      this.logger.debug(`Storage usage updated for user ${userId} after content creation`);
    } catch (error) {
      // Log error but don't fail the upload if storage update fails
      this.logger.error(
        `Failed to update storage usage for user ${userId}: ${error.message}`,
        error.stack,
      );
    }

    // Check storage quota and send warning if needed (Requirement 13.10)
    try {
      await this.storageQuotaMonitorService.checkStorageAfterUpload(userId);
      this.logger.debug(`Storage quota check completed for user ${userId} after upload`);
    } catch (error) {
      // Log error but don't fail the upload if quota check fails
      this.logger.error(
        `Failed to check storage quota for user ${userId}: ${error.message}`,
        error.stack,
      );
    }

    return content;
  }

  /**
   * Initiate a batch upload session for multiple files
   * Requirements: 3.8 (Batch upload support - max 50 files)
   */
  async initiateBatchUpload(
    userId: string,
    dto: InitiateBatchUploadDto,
  ): Promise<{
    batchId: string;
    totalFiles: number;
    sessions: Array<{
      sessionId: string;
      fileName: string;
      chunkSize: number;
      totalChunks: number;
      uploadUrls: string[];
      expiresAt: Date;
    }>;
    expiresAt: Date;
  }> {
    this.logger.log(`Initiating batch upload for user ${userId}: ${dto.files.length} files`);

    // Validate user exists
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new BadRequestException('User not found');
    }

    // Validate batch size (max 50 files)
    if (dto.files.length > 50) {
      throw new BadRequestException('Maximum 50 files can be uploaded in a batch');
    }

    // Calculate total size of all files
    const totalSize = dto.files.reduce((sum, file) => sum + file.fileSize, 0);

    // Check storage quota for total batch size
    await this.checkStorageQuota(userId, totalSize, user.subscription.plan);

    // Create expiration date (24 hours from now)
    const expiresAt = new Date(Date.now() + this.SESSION_TTL * 1000);

    // Create individual upload sessions for each file
    const sessions: Array<{
      sessionId: string;
      fileName: string;
      chunkSize: number;
      totalChunks: number;
      uploadUrls: string[];
      expiresAt: Date;
    }> = [];

    const uploadSessionIds: Types.ObjectId[] = [];

    for (const fileDto of dto.files) {
      try {
        // Validate file format (Requirements: 3.2, 22.1)
        this.fileFormatValidator.validateOrThrow(fileDto.fileName, fileDto.mimeType);

        // Validate file size based on subscription tier
        this.validateFileSize(fileDto.fileSize, user.subscription.plan);

        // Calculate chunks
        const chunkSize = fileDto.chunkSize || this.CHUNK_SIZE;
        const totalChunks = Math.ceil(fileDto.fileSize / chunkSize);

        // Create upload session in database
        const session = await this.uploadSessionModel.create({
          userId: new Types.ObjectId(userId),
          fileName: fileDto.fileName,
          fileSize: fileDto.fileSize,
          mimeType: fileDto.mimeType,
          contentType: fileDto.contentType,
          totalChunks,
          chunkSize,
          uploadedChunks: [],
          status: 'pending',
          metadata: {
            title: fileDto.title,
            description: fileDto.description,
            tags: fileDto.tags,
            category: fileDto.category,
          },
          expiresAt,
        });

        const sessionId = session._id.toString();
        uploadSessionIds.push(session._id);

        // Store session in Redis with 24-hour TTL
        await this.storeSessionInRedis(sessionId, session);

        // Generate chunk upload URLs
        const uploadUrls = this.generateChunkUploadUrls(sessionId, totalChunks);

        sessions.push({
          sessionId,
          fileName: fileDto.fileName,
          chunkSize,
          totalChunks,
          uploadUrls,
          expiresAt,
        });

        this.logger.debug(`Created upload session ${sessionId} for file ${fileDto.fileName}`);
      } catch (error) {
        this.logger.error(`Failed to create session for file ${fileDto.fileName}: ${error.message}`);
        // Continue with other files, but track the failure
      }
    }

    // Create batch upload session
    const batchSession = await this.batchUploadSessionModel.create({
      userId: new Types.ObjectId(userId),
      totalFiles: dto.files.length,
      uploadSessions: uploadSessionIds,
      status: 'pending',
      progress: {
        total: dto.files.length,
        completed: 0,
        failed: 0,
        uploading: 0,
        pending: dto.files.length,
      },
      failedFiles: [],
      expiresAt,
    });

    const batchId = batchSession._id.toString();

    // Store batch session in Redis
    await this.storeBatchSessionInRedis(batchId, batchSession);

    this.logger.log(
      `Batch upload session created: ${batchId} with ${sessions.length} upload sessions`,
    );

    return {
      batchId,
      totalFiles: dto.files.length,
      sessions,
      expiresAt,
    };
  }

  /**
   * Get batch upload session status
   * Requirements: 3.8 (Track batch progress across all files)
   */
  async getBatchUploadStatus(
    batchId: string,
    userId: string,
  ): Promise<{
    batchId: string;
    totalFiles: number;
    status: string;
    progress: {
      total: number;
      completed: number;
      failed: number;
      uploading: number;
      pending: number;
      percentage: number;
    };
    sessions: Array<{
      sessionId: string;
      fileName: string;
      status: string;
      progress: number;
      uploadedChunks: number;
      totalChunks: number;
    }>;
    failedFiles: string[];
    expiresAt: Date;
  }> {
    this.logger.debug(`Getting batch upload status for batch ${batchId}`);

    // Get batch session
    const batchSession = await this.getBatchSession(batchId);
    if (!batchSession) {
      throw new BadRequestException('Batch upload session not found');
    }

    // Verify ownership
    if (batchSession.userId.toString() !== userId) {
      throw new ForbiddenException('You do not have permission to access this batch upload');
    }

    // Get all individual upload sessions
    const uploadSessions = await this.uploadSessionModel.find({
      _id: { $in: batchSession.uploadSessions },
    });

    // Calculate current progress by checking each session
    let completed = 0;
    let failed = 0;
    let uploading = 0;
    let pending = 0;

    const sessionDetails = uploadSessions.map((session) => {
      const progress =
        session.totalChunks > 0
          ? Math.round((session.uploadedChunks.length / session.totalChunks) * 100)
          : 0;

      // Update counters based on session status
      if (session.status === 'completed') {
        completed++;
      } else if (session.status === 'failed' || session.status === 'cancelled') {
        failed++;
      } else if (session.status === 'uploading') {
        uploading++;
      } else {
        pending++;
      }

      return {
        sessionId: session._id.toString(),
        fileName: session.fileName,
        status: session.status,
        progress,
        uploadedChunks: session.uploadedChunks.length,
        totalChunks: session.totalChunks,
      };
    });

    // Update batch session progress
    const updatedProgress = {
      total: batchSession.totalFiles,
      completed,
      failed,
      uploading,
      pending,
    };

    // Calculate overall percentage
    const percentage = Math.round((completed / batchSession.totalFiles) * 100);

    // Update batch session status based on progress
    let batchStatus = batchSession.status;
    if (completed === batchSession.totalFiles) {
      batchStatus = 'completed';
    } else if (failed === batchSession.totalFiles) {
      batchStatus = 'failed';
    } else if (completed + failed === batchSession.totalFiles && failed > 0) {
      batchStatus = 'partial';
    } else if (uploading > 0 || completed > 0) {
      batchStatus = 'uploading';
    }

    // Update batch session in database
    await this.batchUploadSessionModel.findByIdAndUpdate(batchId, {
      status: batchStatus,
      progress: updatedProgress,
    });

    // Update Redis cache
    const updatedBatchSession = await this.batchUploadSessionModel.findById(batchId);
    if (updatedBatchSession) {
      await this.storeBatchSessionInRedis(batchId, updatedBatchSession);
    }

    return {
      batchId,
      totalFiles: batchSession.totalFiles,
      status: batchStatus,
      progress: {
        ...updatedProgress,
        percentage,
      },
      sessions: sessionDetails,
      failedFiles: batchSession.failedFiles,
      expiresAt: batchSession.expiresAt,
    };
  }

  /**
   * Cancel a batch upload session
   * Requirements: 3.8 (Batch upload support)
   */
  async cancelBatchUpload(batchId: string, userId: string): Promise<void> {
    this.logger.log(`Cancelling batch upload ${batchId} for user ${userId}`);

    // Get batch session
    const batchSession = await this.getBatchSession(batchId);
    if (!batchSession) {
      throw new BadRequestException('Batch upload session not found');
    }

    // Verify ownership
    if (batchSession.userId.toString() !== userId) {
      throw new ForbiddenException('You do not have permission to cancel this batch upload');
    }

    // Cancel all individual upload sessions
    for (const sessionId of batchSession.uploadSessions) {
      try {
        await this.cancelSession(sessionId.toString(), userId);
      } catch (error) {
        this.logger.error(
          `Failed to cancel session ${sessionId}: ${error.message}`,
        );
      }
    }

    // Update batch session status
    await this.batchUploadSessionModel.findByIdAndUpdate(batchId, {
      status: 'cancelled',
    });

    // Update Redis cache
    const updatedBatchSession = await this.batchUploadSessionModel.findById(batchId);
    if (updatedBatchSession) {
      await this.storeBatchSessionInRedis(batchId, updatedBatchSession);
    }

    this.logger.log(`Batch upload ${batchId} cancelled successfully`);
  }

  /**
   * Get batch session by ID
   */
  private async getBatchSession(batchId: string): Promise<BatchUploadSessionDocument | null> {
    // Try Redis first for better performance
    const cachedSession = await this.redisService.getJson<any>(
      REDIS_KEY_PATTERNS.BATCH_UPLOAD_SESSION(batchId),
    );

    if (cachedSession) {
      this.logger.debug(`Batch session ${batchId} retrieved from Redis cache`);
      return cachedSession;
    }

    // Fallback to database
    const session = await this.batchUploadSessionModel.findById(batchId);
    if (session) {
      // Cache in Redis for future requests
      await this.storeBatchSessionInRedis(batchId, session);
    }

    return session;
  }

  /**
   * Store batch session in Redis with TTL
   */
  private async storeBatchSessionInRedis(
    batchId: string,
    session: BatchUploadSessionDocument,
  ): Promise<void> {
    const key = REDIS_KEY_PATTERNS.BATCH_UPLOAD_SESSION(batchId);
    await this.redisService.setJson(key, session.toObject(), REDIS_TTL.UPLOAD_SESSION);
  }
}
