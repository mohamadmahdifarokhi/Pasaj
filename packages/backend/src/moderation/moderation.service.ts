import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  ModerationRecord,
  ModerationDocument,
  ModerationStatus,
  ModerationAction,
} from '../schemas/moderation.schema';
import { Content, ContentDocument } from '../schemas/content.schema';
import { User, UserDocument } from '../schemas/user.schema';
import { EmailService } from '../email/email.service';

export interface FlagContentDto {
  reason: string;
}

export interface ModerateContentDto {
  action: 'approve' | 'remove';
  reason?: string;
  notes?: string;
}

export interface AppealDto {
  appealText: string;
}

export interface ModerationListOptions {
  status?: ModerationStatus;
  page?: number;
  limit?: number;
}

export interface PaginatedModerationResponse {
  items: ModerationDocument[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

/**
 * ModerationService
 *
 * Handles all content moderation logic.
 *
 * Requirements:
 * - 21.1: Admin interface for reviewing flagged Content_Items
 * - 21.2: Allow platform administrators to remove Content_Items
 * - 21.3: Notify Store_Owner within 1 hour when content is removed
 * - 21.4: Maintain audit log of all moderation actions
 * - 21.5: Allow Store_Owners to appeal content removal decisions
 * - 21.6: Reporting mechanism for visitors to flag inappropriate content
 * - 21.7: Auto-hide content flagged 3 times pending review
 * - 21.8: Review flagged content within 24 hours
 */
@Injectable()
export class ModerationService {
  private readonly logger = new Logger(ModerationService.name);

  /** Number of flags required to auto-hide content (Requirement 21.7) */
  private readonly AUTO_HIDE_THRESHOLD = 3;

  constructor(
    @InjectModel(ModerationRecord.name)
    private moderationModel: Model<ModerationDocument>,
    @InjectModel(Content.name)
    private contentModel: Model<ContentDocument>,
    @InjectModel(User.name)
    private userModel: Model<UserDocument>,
    private readonly emailService: EmailService,
  ) {}

  /**
   * Flag a content item as inappropriate.
   * Requirement 21.6: Reporting mechanism for visitors to flag inappropriate content.
   * Requirement 21.7: Auto-hide content flagged 3 times.
   */
  async flagContent(contentId: string, dto: FlagContentDto): Promise<ModerationDocument> {
    if (!Types.ObjectId.isValid(contentId)) {
      throw new BadRequestException('شناسه محتوا نامعتبر است');
    }

    const content = await this.contentModel.findById(contentId).exec();
    if (!content) {
      throw new NotFoundException('محتوا یافت نشد');
    }

    // Find or create moderation record for this content
    let record = await this.moderationModel.findOne({
      contentId: new Types.ObjectId(contentId),
    }).exec();

    if (!record) {
      record = new this.moderationModel({
        contentId: new Types.ObjectId(contentId),
        contentOwnerId: content.userId,
        status: ModerationStatus.PENDING,
        flagCount: 0,
        isHidden: false,
        auditLog: [],
      });
    }

    // Increment flag count
    record.flagCount += 1;

    // Add audit log entry
    record.auditLog.push({
      action: ModerationAction.FLAG,
      performedByRole: 'visitor',
      reason: dto.reason,
      timestamp: new Date(),
    });

    // Auto-hide if threshold reached (Requirement 21.7)
    if (record.flagCount >= this.AUTO_HIDE_THRESHOLD && !record.isHidden) {
      record.isHidden = true;
      record.auditLog.push({
        action: ModerationAction.FLAG,
        performedByRole: 'system',
        notes: `محتوا به دلیل ${this.AUTO_HIDE_THRESHOLD} گزارش خودکار پنهان شد`,
        timestamp: new Date(),
      });

      // Hide the content on the content document
      await this.contentModel.updateOne(
        { _id: new Types.ObjectId(contentId) },
        { visibility: 'unlisted' },
      ).exec();

      this.logger.log(
        `Content ${contentId} auto-hidden after ${record.flagCount} flags`,
      );
    }

    const saved = await record.save();
    return saved;
  }

  /**
   * List flagged content for admin review.
   * Requirement 21.1: Admin interface for reviewing flagged Content_Items.
   */
  async listFlaggedContent(
    options: ModerationListOptions = {},
  ): Promise<PaginatedModerationResponse> {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 20));
    const skip = (page - 1) * limit;

    const query: any = {};
    if (options.status) {
      query.status = options.status;
    } else {
      // Default: show pending items
      query.status = ModerationStatus.PENDING;
    }

    const [items, total] = await Promise.all([
      this.moderationModel
        .find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('contentId', 'title type media.thumbnail status visibility userId')
        .populate('contentOwnerId', 'email username profile.displayName')
        .populate('moderatedBy', 'email username')
        .exec(),
      this.moderationModel.countDocuments(query).exec(),
    ]);

    return {
      items,
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
    };
  }

  /**
   * Get a single moderation record by ID.
   */
  async getModerationRecord(recordId: string): Promise<ModerationDocument> {
    if (!Types.ObjectId.isValid(recordId)) {
      throw new BadRequestException('شناسه رکورد نامعتبر است');
    }

    const record = await this.moderationModel
      .findById(recordId)
      .populate('contentId', 'title type media status visibility userId description caption')
      .populate('contentOwnerId', 'email username profile.displayName phone instagram')
      .populate('moderatedBy', 'email username')
      .exec();

    if (!record) {
      throw new NotFoundException('رکورد مدیریت محتوا یافت نشد');
    }

    return record;
  }

  /**
   * Get moderation record by content ID.
   */
  async getModerationRecordByContentId(contentId: string): Promise<ModerationDocument | null> {
    if (!Types.ObjectId.isValid(contentId)) {
      throw new BadRequestException('شناسه محتوا نامعتبر است');
    }

    return this.moderationModel
      .findOne({ contentId: new Types.ObjectId(contentId) })
      .populate('contentId', 'title type media status visibility userId description caption')
      .populate('contentOwnerId', 'email username profile.displayName')
      .exec();
  }

  /**
   * Admin action: approve or remove flagged content.
   * Requirements:
   * - 21.2: Allow platform administrators to remove Content_Items
   * - 21.3: Notify Store_Owner within 1 hour when content is removed
   * - 21.4: Maintain audit log of all moderation actions
   */
  async moderateContent(
    recordId: string,
    adminId: string,
    dto: ModerateContentDto,
  ): Promise<ModerationDocument> {
    if (!Types.ObjectId.isValid(recordId)) {
      throw new BadRequestException('شناسه رکورد نامعتبر است');
    }

    const record = await this.moderationModel.findById(recordId).exec();
    if (!record) {
      throw new NotFoundException('رکورد مدیریت محتوا یافت نشد');
    }

    if (
      record.status === ModerationStatus.REMOVED ||
      record.status === ModerationStatus.APPROVED
    ) {
      throw new ConflictException('این محتوا قبلاً بررسی شده است');
    }

    const adminObjectId = new Types.ObjectId(adminId);
    const now = new Date();

    if (dto.action === 'remove') {
      // Remove the content
      record.status = ModerationStatus.REMOVED;
      record.removalReason = dto.reason;
      record.moderatedBy = adminObjectId;
      record.moderatedAt = now;
      record.isHidden = true;

      record.auditLog.push({
        action: ModerationAction.REMOVE,
        performedBy: adminObjectId,
        performedByRole: 'admin',
        reason: dto.reason,
        notes: dto.notes,
        timestamp: now,
      });

      // Update content visibility to private (effectively removed from public view)
      await this.contentModel.updateOne(
        { _id: record.contentId },
        { visibility: 'private', status: 'failed', errorMessage: 'محتوا توسط مدیر حذف شد' },
      ).exec();

      // Send notification to store owner (Requirement 21.3: within 1 hour)
      await this.notifyContentOwnerOfRemoval(record, dto.reason);

      this.logger.log(
        `Content ${record.contentId} removed by admin ${adminId}. Reason: ${dto.reason}`,
      );
    } else {
      // Approve the content (clear flags, restore visibility)
      record.status = ModerationStatus.APPROVED;
      record.moderatedBy = adminObjectId;
      record.moderatedAt = now;
      record.isHidden = false;

      record.auditLog.push({
        action: ModerationAction.APPROVE,
        performedBy: adminObjectId,
        performedByRole: 'admin',
        notes: dto.notes,
        timestamp: now,
      });

      // Restore content visibility
      await this.contentModel.updateOne(
        { _id: record.contentId },
        { visibility: 'public' },
      ).exec();

      this.logger.log(`Content ${record.contentId} approved by admin ${adminId}`);
    }

    const saved = await record.save();
    return saved;
  }

  /**
   * Store owner submits an appeal for removed content.
   * Requirement 21.5: Allow Store_Owners to appeal content removal decisions.
   */
  async submitAppeal(
    contentId: string,
    ownerId: string,
    dto: AppealDto,
  ): Promise<ModerationDocument> {
    if (!Types.ObjectId.isValid(contentId)) {
      throw new BadRequestException('شناسه محتوا نامعتبر است');
    }

    const record = await this.moderationModel.findOne({
      contentId: new Types.ObjectId(contentId),
      contentOwnerId: new Types.ObjectId(ownerId),
    }).exec();

    if (!record) {
      throw new NotFoundException('رکورد مدیریت محتوا یافت نشد');
    }

    if (record.status !== ModerationStatus.REMOVED) {
      throw new BadRequestException('فقط محتوای حذف‌شده قابل تجدیدنظر است');
    }

    record.status = ModerationStatus.APPEALED;
    record.appealText = dto.appealText;
    record.appealedAt = new Date();

    record.auditLog.push({
      action: ModerationAction.APPEAL,
      performedBy: new Types.ObjectId(ownerId),
      performedByRole: 'admin', // owner acting on their own content
      reason: dto.appealText,
      timestamp: new Date(),
    });

    const saved = await record.save();
    this.logger.log(`Appeal submitted for content ${contentId} by owner ${ownerId}`);
    return saved;
  }

  /**
   * Admin resolves an appeal.
   * Requirement 21.5: Allow Store_Owners to appeal content removal decisions.
   */
  async resolveAppeal(
    recordId: string,
    adminId: string,
    approved: boolean,
    notes?: string,
  ): Promise<ModerationDocument> {
    if (!Types.ObjectId.isValid(recordId)) {
      throw new BadRequestException('شناسه رکورد نامعتبر است');
    }

    const record = await this.moderationModel.findById(recordId).exec();
    if (!record) {
      throw new NotFoundException('رکورد مدیریت محتوا یافت نشد');
    }

    if (record.status !== ModerationStatus.APPEALED) {
      throw new BadRequestException('این رکورد در وضعیت تجدیدنظر نیست');
    }

    const adminObjectId = new Types.ObjectId(adminId);
    const now = new Date();

    if (approved) {
      // Appeal approved: restore content
      record.status = ModerationStatus.APPROVED;
      record.isHidden = false;
      record.moderatedBy = adminObjectId;
      record.moderatedAt = now;

      record.auditLog.push({
        action: ModerationAction.APPEAL_APPROVED,
        performedBy: adminObjectId,
        performedByRole: 'admin',
        notes,
        timestamp: now,
      });

      await this.contentModel.updateOne(
        { _id: record.contentId },
        { visibility: 'public', status: 'ready', errorMessage: undefined },
      ).exec();

      this.logger.log(`Appeal approved for content ${record.contentId} by admin ${adminId}`);
    } else {
      // Appeal rejected: keep removed
      record.status = ModerationStatus.REMOVED;
      record.moderatedBy = adminObjectId;
      record.moderatedAt = now;

      record.auditLog.push({
        action: ModerationAction.APPEAL_REJECTED,
        performedBy: adminObjectId,
        performedByRole: 'admin',
        notes,
        timestamp: now,
      });

      this.logger.log(`Appeal rejected for content ${record.contentId} by admin ${adminId}`);
    }

    return record.save();
  }

  /**
   * Get moderation statistics for the admin dashboard.
   */
  async getModerationStats(): Promise<{
    pending: number;
    appealed: number;
    removedLast24h: number;
    approvedLast24h: number;
    autoHidden: number;
  }> {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    // Use raw collection to avoid Mongoose 8 date casting issues with corrupted moderatedAt fields
    const rawCol = (this.moderationModel as any).collection;

    const [pending, appealed, removedLast24h, approvedLast24h, autoHidden] = await Promise.all([
      rawCol.countDocuments({ status: ModerationStatus.PENDING }),
      rawCol.countDocuments({ status: ModerationStatus.APPEALED }),
      rawCol.countDocuments({
        status: ModerationStatus.REMOVED,
        moderatedAt: { $gte: twentyFourHoursAgo, $type: 'date' },
      }),
      rawCol.countDocuments({
        status: ModerationStatus.APPROVED,
        moderatedAt: { $gte: twentyFourHoursAgo, $type: 'date' },
      }),
      rawCol.countDocuments({ isHidden: true, status: ModerationStatus.PENDING }),
    ]);

    return { pending, appealed, removedLast24h, approvedLast24h, autoHidden };
  }

  // ─── Private Helpers ──────────────────────────────────────────────────────

  /**
   * Notify the content owner that their content has been removed.
   *
   * Requirement 21.3: Notify Store_Owner within 1 hour when content is removed.
   *
   * Sends an email notification immediately upon removal (well within the 1-hour SLA).
   * Updates the ownerNotified flag on the moderation record for audit purposes.
   */
  private async notifyContentOwnerOfRemoval(
    record: ModerationDocument,
    reason?: string,
  ): Promise<void> {
    try {
      // Look up the content owner's email
      const owner = await this.userModel.findById(record.contentOwnerId).exec();
      if (!owner) {
        this.logger.warn(
          `Cannot notify owner: user ${record.contentOwnerId} not found`,
        );
        return;
      }

      // Look up the content title for the notification
      const content = await this.contentModel.findById(record.contentId).exec();
      const contentTitle = content?.title || content?.caption || 'محتوای شما';

      const removalReason = reason || 'نقض قوانین و مقررات پلتفرم';

      // Send the notification email
      const result = await this.emailService.sendContentRemovedEmail(
        owner.email,
        contentTitle,
        removalReason,
      );

      if (result.accepted) {
        record.ownerNotified = true;
        this.logger.log(
          `Content removal notification sent to ${owner.email} for content ${record.contentId}`,
        );
      } else {
        this.logger.warn(
          `Failed to send content removal notification to ${owner.email}: ${result.error}`,
        );
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Error sending content removal notification for record ${record._id}: ${msg}`,
      );
      // Don't throw - notification failure should not block the moderation action
    }
  }
}
