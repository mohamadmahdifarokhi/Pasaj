import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
  BadRequestException,
  UploadedFile,
  UseInterceptors,
  ParseIntPipe,
  Res,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { UploadService } from './upload.service';
import { InitiateUploadDto, InitiateBatchUploadDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { StorageQuotaGuard } from '../subscription/guards/storage-quota.guard';
import { FileUploadSecurityService } from './file-upload-security.service';
import { UploadSecurityInterceptor } from './upload-security.interceptor';

/**
 * Upload Controller
 * Handles upload session initialization and management
 * Requirements: 3.1, 3.2 (Auto-Upload System)
 */
@Controller('upload')
@UseGuards(JwtAuthGuard)
@UseInterceptors(UploadSecurityInterceptor)
export class UploadController {
  constructor(
    private readonly uploadService: UploadService,
    private readonly fileUploadSecurityService: FileUploadSecurityService,
  ) {}

  /**
   * Initiate a new upload session
   * POST /api/upload/initiate
   * Requirements: 3.1, 3.2, 13.2 (Storage quota enforcement)
   */
  @Post('initiate')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(StorageQuotaGuard)
  async initiateUpload(
    @Request() req: any,
    @Body() dto: InitiateUploadDto,
  ) {
    const userId = req.user.userId;
    return await this.uploadService.initiateUpload(userId, dto);
  }

  /**
   * Get upload session status
   * GET /api/upload/session/:sessionId
   */
  @Get('session/:sessionId')
  async getSessionStatus(@Param('sessionId') sessionId: string) {
    const session = await this.uploadService.getSession(sessionId);

    if (!session) {
      throw new BadRequestException('Upload session not found');
    }

    const progress = session.totalChunks > 0
      ? Math.round((session.uploadedChunks.length / session.totalChunks) * 100)
      : 0;

    return {
      sessionId: session._id.toString(),
      fileName: session.fileName,
      fileSize: session.fileSize,
      mimeType: session.mimeType,
      contentType: session.contentType,
      totalChunks: session.totalChunks,
      uploadedChunks: session.uploadedChunks,
      status: session.status,
      progress,
      expiresAt: session.expiresAt,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    };
  }

  /**
   * Resume an interrupted upload
   * GET /api/upload/resume/:sessionId
   * Requirements: 3.9 (Resume interrupted uploads)
   */
  @Get('resume/:sessionId')
  async resumeUpload(
    @Request() req: any,
    @Param('sessionId') sessionId: string,
  ) {
    const userId = req.user.userId;
    return await this.uploadService.resumeUpload(sessionId, userId);
  }

  /**
   * Cancel an upload session
   * POST /api/upload/session/:sessionId/cancel
   */
  @Post('session/:sessionId/cancel')
  @HttpCode(HttpStatus.OK)
  async cancelSession(
    @Request() req: any,
    @Param('sessionId') sessionId: string,
  ) {
    const userId = req.user.userId;
    await this.uploadService.cancelSession(sessionId, userId);

    return {
      message: 'Upload session cancelled successfully',
      sessionId,
    };
  }

  /**
   * Upload a chunk
   * POST /api/upload/chunk/:sessionId/:chunkIndex
   * Requirements: 3.4, 22.1 (security validation on first chunk)
   */
  @Post('chunk/:sessionId/:chunkIndex')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('chunk'))
  async uploadChunk(
    @Request() req: any,
    @Param('sessionId') sessionId: string,
    @Param('chunkIndex', ParseIntPipe) chunkIndex: number,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('No chunk data provided');
    }

    const userId = req.user.userId;

    // For the first chunk, perform magic bytes validation
    // This validates that the actual file content matches the declared MIME type
    if (chunkIndex === 0) {
      const session = await this.uploadService.getSession(sessionId);
      if (session) {
        const securityResult = await this.fileUploadSecurityService.performFullSecurityScan(
          file.buffer,
          session.fileName,
          session.mimeType,
          file.buffer.length,
          'free', // Plan is not available at chunk level; size already validated at initiation
          userId,
        );

        if (!securityResult.valid) {
          throw new BadRequestException(
            `File security validation failed: ${securityResult.error}`,
          );
        }
      }
    }

    // Upload the chunk and get progress
    const result = await this.uploadService.uploadChunk(
      sessionId,
      chunkIndex,
      file.buffer,
      userId,
    );

    return result;
  }

  /**
   * Complete upload by merging chunks
   * POST /api/upload/complete/:sessionId
   * Requirements: 3.5
   */
  @Post('complete/:sessionId')
  @HttpCode(HttpStatus.OK)
  async completeUpload(
    @Request() req: any,
    @Param('sessionId') sessionId: string,
  ) {
    const userId = req.user.userId;

    const result = await this.uploadService.completeUpload(sessionId, userId);

    return {
      message: 'Upload completed successfully',
      ...result,
    };
  }

  /**
   * Initiate a batch upload session for multiple files
   * POST /api/upload/batch/initiate
   * Requirements: 3.8 (Batch upload support - max 50 files), 13.2 (Storage quota enforcement)
   */
  @Post('batch/initiate')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(StorageQuotaGuard)
  async initiateBatchUpload(
    @Request() req: any,
    @Body() dto: InitiateBatchUploadDto,
  ) {
    const userId = req.user.userId;
    return await this.uploadService.initiateBatchUpload(userId, dto);
  }

  /**
   * Get batch upload status
   * GET /api/upload/batch/:batchId
   * Requirements: 3.8 (Track batch progress across all files)
   */
  @Get('batch/:batchId')
  async getBatchUploadStatus(
    @Request() req: any,
    @Param('batchId') batchId: string,
  ) {
    const userId = req.user.userId;
    return await this.uploadService.getBatchUploadStatus(batchId, userId);
  }

  /**
   * Cancel a batch upload session
   * POST /api/upload/batch/:batchId/cancel
   * Requirements: 3.8 (Batch upload support)
   */
  @Post('batch/:batchId/cancel')
  @HttpCode(HttpStatus.OK)
  async cancelBatchUpload(
    @Request() req: any,
    @Param('batchId') batchId: string,
  ) {
    const userId = req.user.userId;
    await this.uploadService.cancelBatchUpload(batchId, userId);

    return {
      message: 'Batch upload cancelled successfully',
      batchId,
    };
  }
}
