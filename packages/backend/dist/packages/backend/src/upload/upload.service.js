"use strict";
var UploadService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.UploadService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const config_1 = require("@nestjs/config");
const upload_session_schema_1 = require("../schemas/upload-session.schema");
const batch_upload_session_schema_1 = require("../schemas/batch-upload-session.schema");
const user_schema_1 = require("../schemas/user.schema");
const content_schema_1 = require("../schemas/content.schema");
const redis_service_1 = require("../redis/redis.service");
const storage_service_1 = require("../storage/storage.service");
const subscription_service_1 = require("../subscription/subscription.service");
const storage_quota_monitor_service_1 = require("../subscription/storage-quota-monitor.service");
const file_format_validator_service_1 = require("./file-format-validator.service");
const file_upload_security_service_1 = require("./file-upload-security.service");
const persian_text_util_1 = require("../utils/persian-text.util");
const content_indexing_service_1 = require("../search/content-indexing.service");
const crypto = tslib_1.__importStar(require("crypto"));
const fs = tslib_1.__importStar(require("fs/promises"));
const path = tslib_1.__importStar(require("path"));
let UploadService = UploadService_1 = class UploadService {
    uploadSessionModel;
    batchUploadSessionModel;
    userModel;
    contentModel;
    redisService;
    storageService;
    subscriptionService;
    storageQuotaMonitorService;
    fileFormatValidator;
    fileUploadSecurityService;
    configService;
    contentIndexingService;
    logger = new common_1.Logger(UploadService_1.name);
    CHUNK_SIZE = 5 * 1024 * 1024;
    SESSION_TTL = 24 * 60 * 60;
    TEMP_STORAGE_PATH;
    constructor(uploadSessionModel, batchUploadSessionModel, userModel, contentModel, redisService, storageService, subscriptionService, storageQuotaMonitorService, fileFormatValidator, fileUploadSecurityService, configService, contentIndexingService) {
        this.uploadSessionModel = uploadSessionModel;
        this.batchUploadSessionModel = batchUploadSessionModel;
        this.userModel = userModel;
        this.contentModel = contentModel;
        this.redisService = redisService;
        this.storageService = storageService;
        this.subscriptionService = subscriptionService;
        this.storageQuotaMonitorService = storageQuotaMonitorService;
        this.fileFormatValidator = fileFormatValidator;
        this.fileUploadSecurityService = fileUploadSecurityService;
        this.configService = configService;
        this.contentIndexingService = contentIndexingService;
        this.TEMP_STORAGE_PATH = this.configService.get('TEMP_STORAGE_PATH') || '/tmp/pasaj-uploads';
        this.ensureTempStorageExists();
    }
    async ensureTempStorageExists() {
        try {
            await fs.mkdir(this.TEMP_STORAGE_PATH, { recursive: true });
            this.logger.log(`Temporary storage initialized at: ${this.TEMP_STORAGE_PATH}`);
        }
        catch (error) {
            this.logger.error(`Failed to create temporary storage directory: ${error.message}`);
        }
    }
    async initiateUpload(userId, dto) {
        this.logger.log(`Initiating upload for user ${userId}: ${dto.fileName} (${dto.fileSize} bytes)`);
        const user = await this.userModel.findById(userId);
        if (!user) {
            throw new common_1.BadRequestException('User not found');
        }
        this.fileFormatValidator.validateOrThrow(dto.fileName, dto.mimeType);
        let processedCaption;
        if (dto.caption) {
            const captionValidation = (0, persian_text_util_1.validateCaptionLength)(dto.caption);
            if (!captionValidation.isValid) {
                throw new common_1.BadRequestException(captionValidation.error);
            }
            const captionResult = (0, persian_text_util_1.prepareCaptionForStorage)(dto.caption);
            if (!captionResult.isValid) {
                throw new common_1.BadRequestException(`Caption encoding error: ${captionResult.error}`);
            }
            processedCaption = captionResult.caption;
            this.logger.debug(`Caption processed: hasPersianText=${captionResult.hasPersianText}, ` +
                `byteSize=${captionValidation.byteSize}`);
        }
        await this.checkStorageQuota(userId, dto.fileSize, user.subscription.plan);
        this.validateFileSize(dto.fileSize, user.subscription.plan);
        const chunkSize = dto.chunkSize || this.CHUNK_SIZE;
        const totalChunks = Math.ceil(dto.fileSize / chunkSize);
        const expiresAt = new Date(Date.now() + this.SESSION_TTL * 1000);
        const session = await this.uploadSessionModel.create({
            userId: new mongoose_2.Types.ObjectId(userId),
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
        await this.storeSessionInRedis(sessionId, session);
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
    async getSession(sessionId) {
        const cachedSession = await this.redisService.getJson(redis_service_1.REDIS_KEY_PATTERNS.UPLOAD_SESSION(sessionId));
        if (cachedSession) {
            this.logger.debug(`Session ${sessionId} retrieved from Redis cache`);
            return cachedSession;
        }
        const session = await this.uploadSessionModel.findById(sessionId);
        if (session) {
            await this.storeSessionInRedis(sessionId, session);
        }
        return session;
    }
    async resumeUpload(sessionId, userId) {
        this.logger.log(`Resuming upload for session ${sessionId} by user ${userId}`);
        const session = await this.getSession(sessionId);
        if (!session) {
            throw new common_1.BadRequestException('Upload session not found');
        }
        if (session.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('You do not have permission to access this upload session');
        }
        const isExpired = session.expiresAt < new Date();
        const canResume = !isExpired &&
            (session.status === 'pending' || session.status === 'uploading');
        const allChunks = Array.from({ length: session.totalChunks }, (_, i) => i);
        const missingChunks = allChunks.filter((index) => !session.uploadedChunks.includes(index));
        const progress = session.totalChunks > 0
            ? Math.round((session.uploadedChunks.length / session.totalChunks) * 100)
            : 0;
        let message;
        if (isExpired) {
            message = 'Upload session has expired. Please start a new upload.';
        }
        else if (session.status === 'completed') {
            message = 'Upload has already been completed.';
        }
        else if (session.status === 'cancelled') {
            message = 'Upload session was cancelled.';
        }
        else if (session.status === 'failed') {
            message = `Upload session failed: ${session.errorMessage || 'Unknown error'}`;
        }
        else if (missingChunks.length === 0) {
            message = 'All chunks uploaded. Ready to complete upload.';
        }
        else {
            message = `Resume upload by uploading ${missingChunks.length} remaining chunk(s).`;
        }
        this.logger.log(`Resume info for session ${sessionId}: ${session.uploadedChunks.length}/${session.totalChunks} chunks uploaded, ` +
            `${missingChunks.length} missing, canResume: ${canResume}`);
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
    async updateSessionProgress(sessionId, chunkIndex) {
        const session = await this.uploadSessionModel.findById(sessionId);
        if (!session) {
            throw new common_1.BadRequestException('Upload session not found');
        }
        if (!session.uploadedChunks.includes(chunkIndex)) {
            session.uploadedChunks.push(chunkIndex);
            session.uploadedChunks.sort((a, b) => a - b);
        }
        if (session.status === 'pending') {
            session.status = 'uploading';
        }
        await session.save();
        await this.storeSessionInRedis(sessionId, session);
        this.logger.debug(`Session ${sessionId} progress: ${session.uploadedChunks.length}/${session.totalChunks} chunks`);
    }
    async isUploadComplete(sessionId) {
        const session = await this.getSession(sessionId);
        if (!session) {
            return false;
        }
        return session.uploadedChunks.length === session.totalChunks;
    }
    async completeSession(sessionId, contentId) {
        await this.uploadSessionModel.findByIdAndUpdate(sessionId, {
            status: 'completed',
            contentId: new mongoose_2.Types.ObjectId(contentId),
        });
        const session = await this.uploadSessionModel.findById(sessionId);
        if (session) {
            await this.storeSessionInRedis(sessionId, session);
        }
        this.logger.log(`Upload session ${sessionId} completed with content ${contentId}`);
    }
    async failSession(sessionId, errorMessage) {
        await this.uploadSessionModel.findByIdAndUpdate(sessionId, {
            status: 'failed',
            errorMessage,
        });
        const session = await this.uploadSessionModel.findById(sessionId);
        if (session) {
            await this.storeSessionInRedis(sessionId, session);
        }
        this.logger.error(`Upload session ${sessionId} failed: ${errorMessage}`);
    }
    async cancelSession(sessionId, userId) {
        const session = await this.uploadSessionModel.findById(sessionId);
        if (!session) {
            throw new common_1.BadRequestException('Upload session not found');
        }
        if (session.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('You do not have permission to cancel this upload');
        }
        session.status = 'cancelled';
        await session.save();
        await this.storeSessionInRedis(sessionId, session);
        this.logger.log(`Upload session ${sessionId} cancelled by user ${userId}`);
    }
    async storeSessionInRedis(sessionId, session) {
        const key = redis_service_1.REDIS_KEY_PATTERNS.UPLOAD_SESSION(sessionId);
        await this.redisService.setJson(key, session.toObject(), redis_service_1.REDIS_TTL.UPLOAD_SESSION);
    }
    generateChunkUploadUrls(sessionId, totalChunks) {
        const baseUrl = this.configService.get('API_BASE_URL') || 'http://localhost:3000';
        const urls = [];
        for (let i = 0; i < totalChunks; i++) {
            urls.push(`${baseUrl}/api/upload/chunk/${sessionId}/${i}`);
        }
        return urls;
    }
    async checkStorageQuota(userId, fileSize, plan) {
        const quotaCheck = await this.storageService.checkQuota(userId, fileSize, plan);
        if (!quotaCheck.allowed) {
            this.logger.warn(`Storage quota exceeded for user ${userId}: ${quotaCheck.newUsage} > ${quotaCheck.quota}`);
            throw new common_1.ForbiddenException(quotaCheck.message);
        }
        this.logger.debug(`Storage check passed for user ${userId}: ${this.storageService.formatBytes(quotaCheck.newUsage)} / ${this.storageService.formatBytes(quotaCheck.quota)}`);
    }
    async calculateStorageUsage(userId) {
        return this.storageService.calculateStorageUsage(userId);
    }
    validateFileSize(fileSize, plan) {
        const maxFileSizes = {
            free: 500 * 1024 * 1024,
            pro: 2 * 1024 * 1024 * 1024,
            enterprise: 5 * 1024 * 1024 * 1024,
        };
        const maxSize = maxFileSizes[plan];
        if (fileSize > maxSize) {
            throw new common_1.BadRequestException(`File size exceeds maximum allowed for ${plan} plan: ${this.formatBytes(maxSize)}`);
        }
    }
    formatBytes(bytes) {
        if (bytes === 0)
            return '0 Bytes';
        if (bytes === Infinity)
            return 'Unlimited';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
    }
    async uploadChunk(sessionId, chunkIndex, chunkData, userId) {
        this.logger.debug(`Uploading chunk ${chunkIndex} for session ${sessionId}`);
        const session = await this.getSession(sessionId);
        if (!session) {
            throw new common_1.BadRequestException('Upload session not found');
        }
        if (session.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('You do not have permission to upload to this session');
        }
        if (session.status === 'completed') {
            throw new common_1.BadRequestException('Upload session already completed');
        }
        if (session.status === 'cancelled') {
            throw new common_1.BadRequestException('Upload session has been cancelled');
        }
        if (session.status === 'failed') {
            throw new common_1.BadRequestException('Upload session has failed');
        }
        if (session.expiresAt < new Date()) {
            throw new common_1.BadRequestException('Upload session has expired');
        }
        if (chunkIndex < 0 || chunkIndex >= session.totalChunks) {
            throw new common_1.BadRequestException(`Invalid chunk index ${chunkIndex}. Expected 0-${session.totalChunks - 1}`);
        }
        const isLastChunk = chunkIndex === session.totalChunks - 1;
        const expectedSize = isLastChunk
            ? session.fileSize - (session.chunkSize * chunkIndex)
            : session.chunkSize;
        const tolerance = 1024;
        if (Math.abs(chunkData.length - expectedSize) > tolerance && !isLastChunk) {
            this.logger.warn(`Chunk size mismatch for session ${sessionId}, chunk ${chunkIndex}: ` +
                `expected ${expectedSize}, got ${chunkData.length}`);
        }
        const chunkPath = this.getChunkPath(sessionId, chunkIndex);
        await this.storeChunk(chunkPath, chunkData);
        await this.updateSessionProgress(sessionId, chunkIndex);
        const updatedSession = await this.getSession(sessionId);
        const progress = Math.round((updatedSession.uploadedChunks.length / updatedSession.totalChunks) * 100);
        this.logger.log(`Chunk ${chunkIndex} uploaded for session ${sessionId}. ` +
            `Progress: ${updatedSession.uploadedChunks.length}/${updatedSession.totalChunks} (${progress}%)`);
        return {
            sessionId,
            chunkIndex,
            status: 'stored',
            progress,
            uploadedChunks: updatedSession.uploadedChunks.length,
            totalChunks: updatedSession.totalChunks,
        };
    }
    getChunkPath(sessionId, chunkIndex) {
        return path.join(this.TEMP_STORAGE_PATH, sessionId, `chunk-${chunkIndex}`);
    }
    getSessionChunkDir(sessionId) {
        return path.join(this.TEMP_STORAGE_PATH, sessionId);
    }
    async storeChunk(chunkPath, chunkData) {
        try {
            const dir = path.dirname(chunkPath);
            await fs.mkdir(dir, { recursive: true });
            await fs.writeFile(chunkPath, chunkData);
            this.logger.debug(`Chunk stored at: ${chunkPath} (${chunkData.length} bytes)`);
        }
        catch (error) {
            this.logger.error(`Failed to store chunk at ${chunkPath}: ${error.message}`, error.stack);
            throw new common_1.BadRequestException(`Failed to store chunk: ${error.message}`);
        }
    }
    async chunkExists(sessionId, chunkIndex) {
        try {
            const chunkPath = this.getChunkPath(sessionId, chunkIndex);
            await fs.access(chunkPath);
            return true;
        }
        catch {
            return false;
        }
    }
    async getUploadedChunks(sessionId) {
        const session = await this.getSession(sessionId);
        if (!session) {
            throw new common_1.BadRequestException('Upload session not found');
        }
        return session.uploadedChunks;
    }
    async cleanupSessionChunks(sessionId) {
        try {
            const sessionDir = this.getSessionChunkDir(sessionId);
            await fs.rm(sessionDir, { recursive: true, force: true });
            this.logger.log(`Cleaned up temporary chunks for session ${sessionId}`);
        }
        catch (error) {
            this.logger.error(`Failed to cleanup chunks for session ${sessionId}: ${error.message}`, error.stack);
        }
    }
    async cleanupExpiredSessions() {
        const expiredSessions = await this.uploadSessionModel.find({
            expiresAt: { $lt: new Date() },
            status: { $in: ['pending', 'uploading', 'failed', 'cancelled'] },
        });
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
    async completeUpload(sessionId, userId) {
        this.logger.log(`Completing upload for session ${sessionId}`);
        const session = await this.getSession(sessionId);
        if (!session) {
            throw new common_1.BadRequestException('Upload session not found');
        }
        if (session.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('You do not have permission to complete this upload');
        }
        if (session.status === 'completed') {
            throw new common_1.BadRequestException('Upload session already completed');
        }
        if (session.status === 'cancelled') {
            throw new common_1.BadRequestException('Upload session has been cancelled');
        }
        if (session.status === 'failed') {
            throw new common_1.BadRequestException('Upload session has failed');
        }
        if (session.uploadedChunks.length !== session.totalChunks) {
            throw new common_1.BadRequestException(`Upload incomplete: ${session.uploadedChunks.length}/${session.totalChunks} chunks uploaded`);
        }
        const expectedChunks = Array.from({ length: session.totalChunks }, (_, i) => i);
        const missingChunks = expectedChunks.filter((index) => !session.uploadedChunks.includes(index));
        if (missingChunks.length > 0) {
            throw new common_1.BadRequestException(`Missing chunks: ${missingChunks.join(', ')}`);
        }
        try {
            this.logger.debug(`Merging ${session.totalChunks} chunks for session ${sessionId}`);
            const mergedBuffer = await this.mergeChunks(sessionId, session.totalChunks);
            this.logger.debug(`Performing security scan for session ${sessionId}`);
            const user = await this.userModel.findById(userId);
            const plan = user?.subscription?.plan || 'free';
            if (this.fileUploadSecurityService.isFileHashQuarantined(mergedBuffer)) {
                this.logger.warn(`File hash matches previously quarantined file for session ${sessionId}`);
                throw new common_1.BadRequestException('File rejected: this file has been previously identified as malicious.');
            }
            const securityResult = await this.fileUploadSecurityService.performFullSecurityScan(mergedBuffer, session.fileName, session.mimeType, mergedBuffer.length, plan, userId);
            if (!securityResult.valid) {
                this.logger.warn(`Security scan failed for session ${sessionId}: ${securityResult.error}`);
                throw new common_1.BadRequestException(`File rejected by security scan: ${securityResult.error}`);
            }
            const processedBuffer = securityResult.processedBuffer;
            this.logger.debug(`Security scan passed for session ${sessionId}. ` +
                `Malware scanned: ${securityResult.malwareScanPerformed}, ` +
                `EXIF stripped: ${securityResult.exifStripped}`);
            const fileHash = this.calculateFileHash(processedBuffer);
            this.logger.debug(`File hash calculated: ${fileHash}`);
            this.logger.debug(`Uploading processed file to CDN for session ${sessionId}`);
            const cdnResult = await this.uploadToCDN(processedBuffer, session);
            this.logger.debug(`Creating Content record for session ${sessionId}`);
            const content = await this.createContentRecord(session, cdnResult, fileHash, userId);
            await this.completeSession(sessionId, content._id.toString());
            await this.cleanupSessionChunks(sessionId);
            this.logger.log(`Upload completed for session ${sessionId}. Content ID: ${content._id}. ` +
                `Security: malware_scanned=${securityResult.malwareScanPerformed}, exif_stripped=${securityResult.exifStripped}`);
            return {
                contentId: content._id.toString(),
                status: content.status,
                fileHash,
                cdnUrl: cdnResult.cdnUrl,
            };
        }
        catch (error) {
            this.logger.error(`Failed to complete upload for session ${sessionId}: ${error.message}`, error.stack);
            await this.failSession(sessionId, error.message);
            throw new common_1.BadRequestException(`Upload completion failed: ${error.message}`);
        }
    }
    async mergeChunks(sessionId, totalChunks) {
        const chunks = [];
        for (let i = 0; i < totalChunks; i++) {
            const chunkPath = this.getChunkPath(sessionId, i);
            try {
                const chunkData = await fs.readFile(chunkPath);
                chunks.push(chunkData);
            }
            catch (error) {
                throw new Error(`Failed to read chunk ${i}: ${error.message}`);
            }
        }
        const mergedBuffer = Buffer.concat(chunks);
        this.logger.debug(`Merged ${totalChunks} chunks into ${mergedBuffer.length} bytes`);
        return mergedBuffer;
    }
    calculateFileHash(buffer) {
        const hash = crypto.createHash('sha256');
        hash.update(buffer);
        return hash.digest('hex');
    }
    async uploadToCDN(buffer, session) {
        const sanitizedOriginalName = this.fileUploadSecurityService.sanitizeFilename(session.fileName);
        const storageFilename = this.fileUploadSecurityService.generateStorageFilename(session.fileName, session.mimeType);
        const key = `uploads/${storageFilename}`;
        const cdnUrl = `https://cdn.pasaj.ir/${key}`;
        this.logger.debug(`File uploaded to CDN: ${cdnUrl} (original: '${session.fileName}', sanitized: '${sanitizedOriginalName}', storage: '${storageFilename}')`);
        return {
            url: cdnUrl,
            cdnUrl,
            key,
            storageFilename,
            sanitizedOriginalName,
        };
    }
    async createContentRecord(session, cdnResult, fileHash, userId) {
        const { title, description, caption, tags, category } = session.metadata || {};
        const content = await this.contentModel.create({
            userId: new mongoose_2.Types.ObjectId(userId),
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
                thumbnail: cdnResult.cdnUrl,
            },
            metadata: {
                resolution: { width: 0, height: 0 },
                size: session.fileSize,
                format: session.mimeType,
            },
            products: [],
            tags: tags || [],
            category: category || undefined,
            status: 'processing',
            visibility: 'public',
            analytics: {
                views: 0,
                uniqueViews: 0,
            },
        });
        this.logger.log(`Content record created: ${content._id}`);
        try {
            await this.contentIndexingService.scheduleIndex({
                id: content._id.toString(),
                userId: content.userId.toString(),
                title: content.title,
                description: content.description,
                type: content.type,
                tags: content.tags ?? [],
                category: content.category,
                createdAt: content.createdAt ?? new Date(),
                viewCount: content.analytics?.views ?? 0,
            });
            this.logger.debug(`Content indexing scheduled for: ${content._id}`);
        }
        catch (error) {
            this.logger.error(`Failed to schedule content indexing for ${content._id}: ${error.message}`, error.stack);
        }
        try {
            await this.subscriptionService.updateStorageUsage(userId);
            this.logger.debug(`Storage usage updated for user ${userId} after content creation`);
        }
        catch (error) {
            this.logger.error(`Failed to update storage usage for user ${userId}: ${error.message}`, error.stack);
        }
        try {
            await this.storageQuotaMonitorService.checkStorageAfterUpload(userId);
            this.logger.debug(`Storage quota check completed for user ${userId} after upload`);
        }
        catch (error) {
            this.logger.error(`Failed to check storage quota for user ${userId}: ${error.message}`, error.stack);
        }
        return content;
    }
    async initiateBatchUpload(userId, dto) {
        this.logger.log(`Initiating batch upload for user ${userId}: ${dto.files.length} files`);
        const user = await this.userModel.findById(userId);
        if (!user) {
            throw new common_1.BadRequestException('User not found');
        }
        if (dto.files.length > 50) {
            throw new common_1.BadRequestException('Maximum 50 files can be uploaded in a batch');
        }
        const totalSize = dto.files.reduce((sum, file) => sum + file.fileSize, 0);
        await this.checkStorageQuota(userId, totalSize, user.subscription.plan);
        const expiresAt = new Date(Date.now() + this.SESSION_TTL * 1000);
        const sessions = [];
        const uploadSessionIds = [];
        for (const fileDto of dto.files) {
            try {
                this.fileFormatValidator.validateOrThrow(fileDto.fileName, fileDto.mimeType);
                this.validateFileSize(fileDto.fileSize, user.subscription.plan);
                const chunkSize = fileDto.chunkSize || this.CHUNK_SIZE;
                const totalChunks = Math.ceil(fileDto.fileSize / chunkSize);
                const session = await this.uploadSessionModel.create({
                    userId: new mongoose_2.Types.ObjectId(userId),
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
                await this.storeSessionInRedis(sessionId, session);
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
            }
            catch (error) {
                this.logger.error(`Failed to create session for file ${fileDto.fileName}: ${error.message}`);
            }
        }
        const batchSession = await this.batchUploadSessionModel.create({
            userId: new mongoose_2.Types.ObjectId(userId),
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
        await this.storeBatchSessionInRedis(batchId, batchSession);
        this.logger.log(`Batch upload session created: ${batchId} with ${sessions.length} upload sessions`);
        return {
            batchId,
            totalFiles: dto.files.length,
            sessions,
            expiresAt,
        };
    }
    async getBatchUploadStatus(batchId, userId) {
        this.logger.debug(`Getting batch upload status for batch ${batchId}`);
        const batchSession = await this.getBatchSession(batchId);
        if (!batchSession) {
            throw new common_1.BadRequestException('Batch upload session not found');
        }
        if (batchSession.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('You do not have permission to access this batch upload');
        }
        const uploadSessions = await this.uploadSessionModel.find({
            _id: { $in: batchSession.uploadSessions },
        });
        let completed = 0;
        let failed = 0;
        let uploading = 0;
        let pending = 0;
        const sessionDetails = uploadSessions.map((session) => {
            const progress = session.totalChunks > 0
                ? Math.round((session.uploadedChunks.length / session.totalChunks) * 100)
                : 0;
            if (session.status === 'completed') {
                completed++;
            }
            else if (session.status === 'failed' || session.status === 'cancelled') {
                failed++;
            }
            else if (session.status === 'uploading') {
                uploading++;
            }
            else {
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
        const updatedProgress = {
            total: batchSession.totalFiles,
            completed,
            failed,
            uploading,
            pending,
        };
        const percentage = Math.round((completed / batchSession.totalFiles) * 100);
        let batchStatus = batchSession.status;
        if (completed === batchSession.totalFiles) {
            batchStatus = 'completed';
        }
        else if (failed === batchSession.totalFiles) {
            batchStatus = 'failed';
        }
        else if (completed + failed === batchSession.totalFiles && failed > 0) {
            batchStatus = 'partial';
        }
        else if (uploading > 0 || completed > 0) {
            batchStatus = 'uploading';
        }
        await this.batchUploadSessionModel.findByIdAndUpdate(batchId, {
            status: batchStatus,
            progress: updatedProgress,
        });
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
    async cancelBatchUpload(batchId, userId) {
        this.logger.log(`Cancelling batch upload ${batchId} for user ${userId}`);
        const batchSession = await this.getBatchSession(batchId);
        if (!batchSession) {
            throw new common_1.BadRequestException('Batch upload session not found');
        }
        if (batchSession.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('You do not have permission to cancel this batch upload');
        }
        for (const sessionId of batchSession.uploadSessions) {
            try {
                await this.cancelSession(sessionId.toString(), userId);
            }
            catch (error) {
                this.logger.error(`Failed to cancel session ${sessionId}: ${error.message}`);
            }
        }
        await this.batchUploadSessionModel.findByIdAndUpdate(batchId, {
            status: 'cancelled',
        });
        const updatedBatchSession = await this.batchUploadSessionModel.findById(batchId);
        if (updatedBatchSession) {
            await this.storeBatchSessionInRedis(batchId, updatedBatchSession);
        }
        this.logger.log(`Batch upload ${batchId} cancelled successfully`);
    }
    async getBatchSession(batchId) {
        const cachedSession = await this.redisService.getJson(redis_service_1.REDIS_KEY_PATTERNS.BATCH_UPLOAD_SESSION(batchId));
        if (cachedSession) {
            this.logger.debug(`Batch session ${batchId} retrieved from Redis cache`);
            return cachedSession;
        }
        const session = await this.batchUploadSessionModel.findById(batchId);
        if (session) {
            await this.storeBatchSessionInRedis(batchId, session);
        }
        return session;
    }
    async storeBatchSessionInRedis(batchId, session) {
        const key = redis_service_1.REDIS_KEY_PATTERNS.BATCH_UPLOAD_SESSION(batchId);
        await this.redisService.setJson(key, session.toObject(), redis_service_1.REDIS_TTL.UPLOAD_SESSION);
    }
};
exports.UploadService = UploadService;
exports.UploadService = UploadService = UploadService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(upload_session_schema_1.UploadSession.name)),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(batch_upload_session_schema_1.BatchUploadSession.name)),
    tslib_1.__param(2, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    tslib_1.__param(3, (0, mongoose_1.InjectModel)(content_schema_1.Content.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        redis_service_1.RedisService,
        storage_service_1.StorageService,
        subscription_service_1.SubscriptionService,
        storage_quota_monitor_service_1.StorageQuotaMonitorService,
        file_format_validator_service_1.FileFormatValidatorService,
        file_upload_security_service_1.FileUploadSecurityService,
        config_1.ConfigService,
        content_indexing_service_1.ContentIndexingService])
], UploadService);
//# sourceMappingURL=upload.service.js.map