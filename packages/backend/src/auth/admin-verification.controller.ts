import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  Request,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { AdminRoleGuard } from './guards/admin-role.guard';
import { CsrfGuard } from './guards/csrf.guard';
import { VerificationService } from './verification.service';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  VerificationRequest,
  VerificationRequestDocument,
  VerificationStatus,
} from '../schemas/verification-request.schema';
import { User, UserDocument } from '../schemas/user.schema';

/**
 * AdminVerificationController
 *
 * Endpoints for admin to list and review Instagram verification requests.
 * All endpoints require JWT + isAdmin.
 */
@Controller('admin/verification')
@UseGuards(JwtAuthGuard, AdminRoleGuard)
export class AdminVerificationController {
  constructor(
    private readonly verificationService: VerificationService,
    @InjectModel(VerificationRequest.name)
    private readonly verificationModel: Model<VerificationRequestDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
  ) {}

  /**
   * GET /api/admin/verification/pending
   * List all verification requests (filterable by status)
   */
  @Get('pending')
  async listRequests(
    @Query('status') status?: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page = 1,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit = 50,
  ) {
    const filter: any = {};

    if (status && status !== 'all') {
      if (status === 'pending') {
        filter.status = { $in: ['pending', 'in_progress', VerificationStatus.PENDING, VerificationStatus.IN_PROGRESS] };
      } else if (status === 'approved') {
        filter.status = { $in: ['completed', VerificationStatus.COMPLETED] };
      } else if (status === 'rejected') {
        filter.status = { $in: ['failed', VerificationStatus.FAILED] };
      }
    } else {
      // Default: show all (no filter)
    }

    const [requests, total] = await Promise.all([
      this.verificationModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('userId', 'email username profile')
        .lean(),
      this.verificationModel.countDocuments(filter),
    ]);

    // Map to frontend-friendly format
    const mapped = requests.map((r: any) => ({
      _id: r._id.toString(),
      userId: r.userId?._id?.toString() || r.userId?.toString(),
      instagramUsername: r.instagramUsername,
      code: r.verificationCode || '—',
      method: r.method,
      platform: r.platform || 'instagram',
      status: this.mapStatus(r.status),
      createdAt: r.createdAt,
      botReceivedAt: r.botReceivedAt || null,
      botSenderId: r.botSenderId || null,
      userEmail: r.userId?.email || '',
      userUsername: r.userId?.username || '',
      notes: r.failureReason,
      attempts: r.attempts,
    }));

    return { requests: mapped, total, page, limit };
  }

  /**
   * POST /api/admin/verification/:id/review
   * Approve or reject a verification request
   */
  @Post(':id/review')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  async reviewRequest(
    @Param('id') id: string,
    @Body() body: { approved: boolean; notes?: string },
  ) {
    await this.verificationService.manualReview(
      id,
      body.approved,
      body.notes || (body.approved ? 'تایید توسط ادمین' : 'رد توسط ادمین'),
    );

    return {
      success: true,
      message: body.approved ? 'درخواست تایید شد' : 'درخواست رد شد',
    };
  }

  /**
   * GET /api/admin/verification/stats
   * Quick stats for the admin dashboard badge
   */
  @Get('stats')
  async getStats() {
    const [pending, approved, rejected] = await Promise.all([
      this.verificationModel.countDocuments({
        status: { $in: ['pending', 'in_progress', VerificationStatus.PENDING, VerificationStatus.IN_PROGRESS] },
      }),
      this.verificationModel.countDocuments({ status: { $in: ['completed', VerificationStatus.COMPLETED] } }),
      this.verificationModel.countDocuments({ status: { $in: ['failed', VerificationStatus.FAILED] } }),
    ]);
    return { pending, approved, rejected, total: pending + approved + rejected };
  }

  private mapStatus(dbStatus: string): 'pending' | 'approved' | 'rejected' {
    if (dbStatus === 'completed' || dbStatus === VerificationStatus.COMPLETED) return 'approved';
    if (dbStatus === 'failed' || dbStatus === VerificationStatus.FAILED) return 'rejected';
    return 'pending'; // pending + in_progress → pending
  }
}
