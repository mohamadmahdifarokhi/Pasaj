"use strict";
var ContentFilterService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ContentFilterService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const content_schema_1 = require("../schemas/content.schema");
const moderation_schema_1 = require("../schemas/moderation.schema");
const PROHIBITED_KEYWORDS = [
    'خشونت',
    'کلاهبرداری',
    'فریب',
    'تقلب',
];
let ContentFilterService = ContentFilterService_1 = class ContentFilterService {
    contentModel;
    moderationModel;
    logger = new common_1.Logger(ContentFilterService_1.name);
    prohibitedKeywords = new Set(PROHIBITED_KEYWORDS.map((k) => k.toLowerCase()));
    constructor(contentModel, moderationModel) {
        this.contentModel = contentModel;
        this.moderationModel = moderationModel;
    }
    async scanContent(contentId) {
        const content = await this.contentModel.findById(contentId).exec();
        if (!content) {
            return { flagged: false, matchedKeywords: [], contentId };
        }
        const textToScan = [
            content.title,
            content.description,
            content.caption,
        ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
        const matchedKeywords = [];
        for (const keyword of this.prohibitedKeywords) {
            if (textToScan.includes(keyword)) {
                matchedKeywords.push(keyword);
            }
        }
        if (matchedKeywords.length > 0) {
            await this.autoFlagContent(content, matchedKeywords);
            this.logger.warn(`Content ${contentId} auto-flagged for keywords: ${matchedKeywords.join(', ')}`);
        }
        return { flagged: matchedKeywords.length > 0, matchedKeywords, contentId };
    }
    async scanBatch(contentIds) {
        return Promise.all(contentIds.map((id) => this.scanContent(id)));
    }
    addKeyword(keyword) {
        this.prohibitedKeywords.add(keyword.toLowerCase().trim());
        this.logger.log(`Prohibited keyword added: ${keyword}`);
    }
    removeKeyword(keyword) {
        this.prohibitedKeywords.delete(keyword.toLowerCase().trim());
        this.logger.log(`Prohibited keyword removed: ${keyword}`);
    }
    getKeywords() {
        return Array.from(this.prohibitedKeywords).sort();
    }
    checkText(text) {
        const lower = text.toLowerCase();
        const matched = Array.from(this.prohibitedKeywords).filter((kw) => lower.includes(kw));
        return { flagged: matched.length > 0, matchedKeywords: matched };
    }
    async autoFlagContent(content, matchedKeywords) {
        const contentId = content._id;
        let record = await this.moderationModel
            .findOne({ contentId })
            .exec();
        if (!record) {
            record = new this.moderationModel({
                contentId,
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
            performedByRole: 'system',
            reason: `کلمات ممنوعه یافت شد: ${matchedKeywords.join(', ')}`,
            timestamp: new Date(),
        });
        if (record.flagCount >= 3 && !record.isHidden) {
            record.isHidden = true;
            await this.contentModel.updateOne({ _id: contentId }, { visibility: 'unlisted' }).exec();
        }
        await record.save();
    }
};
exports.ContentFilterService = ContentFilterService;
exports.ContentFilterService = ContentFilterService = ContentFilterService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(content_schema_1.Content.name)),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(moderation_schema_1.ModerationRecord.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model])
], ContentFilterService);
//# sourceMappingURL=content-filter.service.js.map