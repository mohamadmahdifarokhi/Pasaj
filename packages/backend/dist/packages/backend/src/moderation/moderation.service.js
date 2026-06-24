"use strict";
var ModerationService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ModerationService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const moderation_schema_1 = require("../schemas/moderation.schema");
const content_schema_1 = require("../schemas/content.schema");
const user_schema_1 = require("../schemas/user.schema");
const email_service_1 = require("../email/email.service");
let ModerationService = ModerationService_1 = class ModerationService {
    moderationModel;
    contentModel;
    userModel;
    emailService;
    logger = new common_1.Logger(ModerationService_1.name);
    AUTO_HIDE_THRESHOLD = 3;
    constructor(moderationModel, contentModel, userModel, emailService) {
        this.moderationModel = moderationModel;
        this.contentModel = contentModel;
        this.userModel = userModel;
        this.emailService = emailService;
    }
    async flagContent(contentId, dto) {
        if (!mongoose_2.Types.ObjectId.isValid(contentId)) {
            throw new common_1.BadRequestException('شناسه محتوا نامعتبر است');
        }
        const content = await this.contentModel.findById(contentId).exec();
        if (!content) {
            throw new common_1.NotFoundException('محتوا یافت نشد');
        }
        let record = await this.moderationModel.findOne({
            contentId: new mongoose_2.Types.ObjectId(contentId),
        }).exec();
        if (!record) {
            record = new this.moderationModel({
                contentId: new mongoose_2.Types.ObjectId(contentId),
                contentOwnerId: content.userId,
                status: moderation_schema_1.ModerationStatus.PENDING,
                flagCount: 0,
                isHidden: false,
                auditLog: [],
            });
        }
        record.flagCount += 1;
        record.auditLog.push({
            action: moderation_schema_1.ModerationAction.FLAG,
            performedByRole: 'visitor',
            reason: dto.reason,
            timestamp: new Date(),
        });
        if (record.flagCount >= this.AUTO_HIDE_THRESHOLD && !record.isHidden) {
            record.isHidden = true;
            record.auditLog.push({
                action: moderation_schema_1.ModerationAction.FLAG,
                performedByRole: 'system',
                notes: `محتوا به دلیل ${this.AUTO_HIDE_THRESHOLD} گزارش خودکار پنهان شد`,
                timestamp: new Date(),
            });
            await this.contentModel.updateOne({ _id: new mongoose_2.Types.ObjectId(contentId) }, { visibility: 'unlisted' }).exec();
            this.logger.log(`Content ${contentId} auto-hidden after ${record.flagCount} flags`);
        }
        const saved = await record.save();
        return saved;
    }
    async listFlaggedContent(options = {}) {
        const page = Math.max(1, options.page || 1);
        const limit = Math.min(100, Math.max(1, options.limit || 20));
        const skip = (page - 1) * limit;
        const query = {};
        if (options.status) {
            query.status = options.status;
        }
        else {
            query.status = moderation_schema_1.ModerationStatus.PENDING;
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
    async getModerationRecord(recordId) {
        if (!mongoose_2.Types.ObjectId.isValid(recordId)) {
            throw new common_1.BadRequestException('شناسه رکورد نامعتبر است');
        }
        const record = await this.moderationModel
            .findById(recordId)
            .populate('contentId', 'title type media status visibility userId description caption')
            .populate('contentOwnerId', 'email username profile.displayName phone instagram')
            .populate('moderatedBy', 'email username')
            .exec();
        if (!record) {
            throw new common_1.NotFoundException('رکورد مدیریت محتوا یافت نشد');
        }
        return record;
    }
    async getModerationRecordByContentId(contentId) {
        if (!mongoose_2.Types.ObjectId.isValid(contentId)) {
            throw new common_1.BadRequestException('شناسه محتوا نامعتبر است');
        }
        return this.moderationModel
            .findOne({ contentId: new mongoose_2.Types.ObjectId(contentId) })
            .populate('contentId', 'title type media status visibility userId description caption')
            .populate('contentOwnerId', 'email username profile.displayName')
            .exec();
    }
    async moderateContent(recordId, adminId, dto) {
        if (!mongoose_2.Types.ObjectId.isValid(recordId)) {
            throw new common_1.BadRequestException('شناسه رکورد نامعتبر است');
        }
        const record = await this.moderationModel.findById(recordId).exec();
        if (!record) {
            throw new common_1.NotFoundException('رکورد مدیریت محتوا یافت نشد');
        }
        if (record.status === moderation_schema_1.ModerationStatus.REMOVED ||
            record.status === moderation_schema_1.ModerationStatus.APPROVED) {
            throw new common_1.ConflictException('این محتوا قبلاً بررسی شده است');
        }
        const adminObjectId = new mongoose_2.Types.ObjectId(adminId);
        const now = new Date();
        if (dto.action === 'remove') {
            record.status = moderation_schema_1.ModerationStatus.REMOVED;
            record.removalReason = dto.reason;
            record.moderatedBy = adminObjectId;
            record.moderatedAt = now;
            record.isHidden = true;
            record.auditLog.push({
                action: moderation_schema_1.ModerationAction.REMOVE,
                performedBy: adminObjectId,
                performedByRole: 'admin',
                reason: dto.reason,
                notes: dto.notes,
                timestamp: now,
            });
            await this.contentModel.updateOne({ _id: record.contentId }, { visibility: 'private', status: 'failed', errorMessage: 'محتوا توسط مدیر حذف شد' }).exec();
            await this.notifyContentOwnerOfRemoval(record, dto.reason);
            this.logger.log(`Content ${record.contentId} removed by admin ${adminId}. Reason: ${dto.reason}`);
        }
        else {
            record.status = moderation_schema_1.ModerationStatus.APPROVED;
            record.moderatedBy = adminObjectId;
            record.moderatedAt = now;
            record.isHidden = false;
            record.auditLog.push({
                action: moderation_schema_1.ModerationAction.APPROVE,
                performedBy: adminObjectId,
                performedByRole: 'admin',
                notes: dto.notes,
                timestamp: now,
            });
            await this.contentModel.updateOne({ _id: record.contentId }, { visibility: 'public' }).exec();
            this.logger.log(`Content ${record.contentId} approved by admin ${adminId}`);
        }
        const saved = await record.save();
        return saved;
    }
    async submitAppeal(contentId, ownerId, dto) {
        if (!mongoose_2.Types.ObjectId.isValid(contentId)) {
            throw new common_1.BadRequestException('شناسه محتوا نامعتبر است');
        }
        const record = await this.moderationModel.findOne({
            contentId: new mongoose_2.Types.ObjectId(contentId),
            contentOwnerId: new mongoose_2.Types.ObjectId(ownerId),
        }).exec();
        if (!record) {
            throw new common_1.NotFoundException('رکورد مدیریت محتوا یافت نشد');
        }
        if (record.status !== moderation_schema_1.ModerationStatus.REMOVED) {
            throw new common_1.BadRequestException('فقط محتوای حذف‌شده قابل تجدیدنظر است');
        }
        record.status = moderation_schema_1.ModerationStatus.APPEALED;
        record.appealText = dto.appealText;
        record.appealedAt = new Date();
        record.auditLog.push({
            action: moderation_schema_1.ModerationAction.APPEAL,
            performedBy: new mongoose_2.Types.ObjectId(ownerId),
            performedByRole: 'admin',
            reason: dto.appealText,
            timestamp: new Date(),
        });
        const saved = await record.save();
        this.logger.log(`Appeal submitted for content ${contentId} by owner ${ownerId}`);
        return saved;
    }
    async resolveAppeal(recordId, adminId, approved, notes) {
        if (!mongoose_2.Types.ObjectId.isValid(recordId)) {
            throw new common_1.BadRequestException('شناسه رکورد نامعتبر است');
        }
        const record = await this.moderationModel.findById(recordId).exec();
        if (!record) {
            throw new common_1.NotFoundException('رکورد مدیریت محتوا یافت نشد');
        }
        if (record.status !== moderation_schema_1.ModerationStatus.APPEALED) {
            throw new common_1.BadRequestException('این رکورد در وضعیت تجدیدنظر نیست');
        }
        const adminObjectId = new mongoose_2.Types.ObjectId(adminId);
        const now = new Date();
        if (approved) {
            record.status = moderation_schema_1.ModerationStatus.APPROVED;
            record.isHidden = false;
            record.moderatedBy = adminObjectId;
            record.moderatedAt = now;
            record.auditLog.push({
                action: moderation_schema_1.ModerationAction.APPEAL_APPROVED,
                performedBy: adminObjectId,
                performedByRole: 'admin',
                notes,
                timestamp: now,
            });
            await this.contentModel.updateOne({ _id: record.contentId }, { visibility: 'public', status: 'ready', errorMessage: undefined }).exec();
            this.logger.log(`Appeal approved for content ${record.contentId} by admin ${adminId}`);
        }
        else {
            record.status = moderation_schema_1.ModerationStatus.REMOVED;
            record.moderatedBy = adminObjectId;
            record.moderatedAt = now;
            record.auditLog.push({
                action: moderation_schema_1.ModerationAction.APPEAL_REJECTED,
                performedBy: adminObjectId,
                performedByRole: 'admin',
                notes,
                timestamp: now,
            });
            this.logger.log(`Appeal rejected for content ${record.contentId} by admin ${adminId}`);
        }
        return record.save();
    }
    async getModerationStats() {
        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const rawCol = this.moderationModel.collection;
        const [pending, appealed, removedLast24h, approvedLast24h, autoHidden] = await Promise.all([
            rawCol.countDocuments({ status: moderation_schema_1.ModerationStatus.PENDING }),
            rawCol.countDocuments({ status: moderation_schema_1.ModerationStatus.APPEALED }),
            rawCol.countDocuments({
                status: moderation_schema_1.ModerationStatus.REMOVED,
                moderatedAt: { $gte: twentyFourHoursAgo, $type: 'date' },
            }),
            rawCol.countDocuments({
                status: moderation_schema_1.ModerationStatus.APPROVED,
                moderatedAt: { $gte: twentyFourHoursAgo, $type: 'date' },
            }),
            rawCol.countDocuments({ isHidden: true, status: moderation_schema_1.ModerationStatus.PENDING }),
        ]);
        return { pending, appealed, removedLast24h, approvedLast24h, autoHidden };
    }
    async notifyContentOwnerOfRemoval(record, reason) {
        try {
            const owner = await this.userModel.findById(record.contentOwnerId).exec();
            if (!owner) {
                this.logger.warn(`Cannot notify owner: user ${record.contentOwnerId} not found`);
                return;
            }
            const content = await this.contentModel.findById(record.contentId).exec();
            const contentTitle = content?.title || content?.caption || 'محتوای شما';
            const removalReason = reason || 'نقض قوانین و مقررات پلتفرم';
            const result = await this.emailService.sendContentRemovedEmail(owner.email, contentTitle, removalReason);
            if (result.accepted) {
                record.ownerNotified = true;
                this.logger.log(`Content removal notification sent to ${owner.email} for content ${record.contentId}`);
            }
            else {
                this.logger.warn(`Failed to send content removal notification to ${owner.email}: ${result.error}`);
            }
        }
        catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            this.logger.error(`Error sending content removal notification for record ${record._id}: ${msg}`);
        }
    }
};
exports.ModerationService = ModerationService;
exports.ModerationService = ModerationService = ModerationService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(moderation_schema_1.ModerationRecord.name)),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(content_schema_1.Content.name)),
    tslib_1.__param(2, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        email_service_1.EmailService])
], ModerationService);
//# sourceMappingURL=moderation.service.js.map