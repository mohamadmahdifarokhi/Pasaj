import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  UseGuards,
  Query,
  BadRequestException,
} from '@nestjs/common';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CsrfGuard } from './guards/csrf.guard';
import { VerificationService } from './verification.service';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  VerificationRequest,
  VerificationRequestDocument,
  VerificationMethod,
  VerificationStatus,
} from '../schemas/verification-request.schema';

/**
 * Admin controller for managing verification requests
 * Requirement 2.8: Build admin review interface
 *
 * This controller provides endpoints for admins to:
 * 1. List pending verification requests
 * 2. View verification request details
 * 3. Approve or reject verification requests
 *
 * Note: In production, this should be protected with admin role guards
 */
@Controller('admin/verification')
@UseGuards(JwtAuthGuard, CsrfGuard)
export class AdminController {
  constructor(
    private readonly verificationService: VerificationService,
    @InjectModel(VerificationRequest.name)
    private verificationRequestModel: Model<VerificationRequestDocument>,
  ) {}

  /**
   * Get pending verification requests for manual review
   * Requirement 2.8: Admin review interface
   *
   * Query parameters:
   * - status: Filter by status (default: 'in_progress')
   * - method: Filter by method (optional, if not provided shows all methods)
   * - limit: Number of results (default: 50)
   * - skip: Number of results to skip (default: 0)
   */
  @Get('pending')
  @HttpCode(HttpStatus.OK)
  async getPendingVerifications(
    @Query('status') status?: string,
    @Query('method') method?: string,
    @Query('limit') limit?: string,
    @Query('skip') skip?: string,
  ) {
    const query: any = {};

    // Filter by status — support 'pending' as alias for 'in_progress'
    if (status) {
      if (status === 'pending') {
        query.status = { $in: ['pending', 'in_progress'] };
      } else if (status === 'approved') {
        query.status = 'completed';
      } else if (status === 'rejected') {
        query.status = 'failed';
      } else {
        query.status = status;
      }
    }
    // No status filter = show all

    // Filter by method only if explicitly provided
    if (method) {
      query.method = method;
    }
    // If no method filter, show all methods (DM, screenshot, etc.)

    const limitNum = limit ? parseInt(limit, 10) : 50;
    const skipNum = skip ? parseInt(skip, 10) : 0;

    // Use raw MongoDB collection to avoid Mongoose cast issues with $in on enum fields
    const col = (this.verificationRequestModel as any).collection;
    const [rawRequests, total] = await Promise.all([
      col.find(query).sort({ createdAt: -1 }).limit(limitNum).skip(skipNum).toArray(),
      col.countDocuments(query),
    ]);

    // Fetch user info separately
    const userIds = rawRequests.map((r: any) => r.userId).filter(Boolean);
    const users = userIds.length > 0
      ? await (this.verificationRequestModel as any).db.collection('users')
          .find({ _id: { $in: userIds } }, { projection: { email: 1, username: 1 } })
          .toArray()
      : [];
    const userMap = new Map(users.map((u: any) => [u._id.toString(), u]));

    return {
      requests: rawRequests.map((req: any) => {
        const user = userMap.get(req.userId?.toString());
        return {
          _id: req._id.toString(),
          id: req._id.toString(),
          userId: req.userId?.toString(),
          instagramUsername: req.instagramUsername,
          code: req.verificationCode || '—',
          method: req.method,
          status: this.mapStatus(req.status),
          createdAt: req.createdAt,
          userEmail: (user as any)?.email || '',
          userUsername: (user as any)?.username || '',
          notes: req.failureReason,
        };
      }),
      total,
      limit: limitNum,
      skip: skipNum,
    };
  }

  private mapStatus(dbStatus: string): 'pending' | 'approved' | 'rejected' {
    if (dbStatus === 'completed') return 'approved';
    if (dbStatus === 'failed') return 'rejected';
    return 'pending';
  }

  /**
   * Get verification statistics — must be BEFORE :requestId to avoid route conflict
   */
  @Get('stats')
  @HttpCode(HttpStatus.OK)
  async getVerificationStats() {
    const [pending, approved, rejected] = await Promise.all([
      this.verificationRequestModel.countDocuments({ status: { $in: ['pending', 'in_progress'] } }),
      this.verificationRequestModel.countDocuments({ status: 'completed' }),
      this.verificationRequestModel.countDocuments({ status: 'failed' }),
    ]);
    return { pending, approved, rejected, total: pending + approved + rejected };
  }

  /**
   * Get verification request details — AFTER static routes
   */
  @Get(':requestId')
  @HttpCode(HttpStatus.OK)
  async getVerificationRequest(@Param('requestId') requestId: string) {
    const request = await this.verificationRequestModel
      .findById(requestId)
      .populate('userId', 'email username phone profile instagram')
      .exec();

    if (!request) {
      throw new BadRequestException('درخواست تأیید یافت نشد');
    }

    return {
      id: (request as any)._id.toString(),
      userId: request.userId,
      instagramUsername: request.instagramUsername,
      method: request.method,
      status: request.status,
      verificationCode: request.verificationCode,
      verificationUrl: request.verificationUrl,
      screenshotUrl: request.screenshotUrl,
      attempts: request.attempts,
      verifiedAt: request.verifiedAt,
      expiresAt: request.expiresAt,
      failureReason: request.failureReason,
      createdAt: request.createdAt,
      updatedAt: request.updatedAt,
      // Calculate time since submission
      hoursSinceSubmission: request.createdAt
        ? (Date.now() - request.createdAt.getTime()) / (1000 * 60 * 60)
        : 0,
    };
  }

  /**
   * Review verification request (approve or reject)
   * Requirement 2.8: Admin review interface
   *
   * Body:
   * - approved: boolean - Whether to approve the verification
   * - notes: string - Admin's review notes
   */
  @Post(':requestId/review')
  @HttpCode(HttpStatus.OK)
  async reviewVerification(
    @Param('requestId') requestId: string,
    @Body() body: { approved: boolean; notes: string },
  ) {
    const { approved, notes } = body;

    if (typeof approved !== 'boolean') {
      throw new BadRequestException('وضعیت تأیید الزامی است');
    }

    if (!notes || notes.trim().length === 0) {
      // notes is optional — use default
      body.notes = body.approved ? 'تایید توسط ادمین' : 'رد توسط ادمین';
    }

    // Perform manual review
    await this.verificationService.manualReview(requestId, approved, notes);

    return {
      success: true,
      message: approved
        ? 'درخواست تأیید با موفقیت تأیید شد'
        : 'درخواست تأیید رد شد',
      approved,
    };
  }
}
