"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImportJobService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const import_job_schema_1 = require("../schemas/import-job.schema");
let ImportJobService = class ImportJobService {
    importJobModel;
    constructor(importJobModel) {
        this.importJobModel = importJobModel;
    }
    async createImportJob(userId, source, sourceUsername, options, server = 'iran') {
        const job = new this.importJobModel({
            userId: new mongoose_2.Types.ObjectId(userId),
            source,
            sourceUsername,
            options: {
                contentTypes: options.contentTypes,
                dateRange: options.dateRange,
                maxItems: options.maxItems,
                includeCarousels: options.includeCarousels ?? true,
            },
            status: 'pending',
            progress: { total: 0, completed: 0, failed: 0 },
            items: [],
            errors: [],
            server,
        });
        return job.save();
    }
    async getImportJob(jobId) {
        const job = await this.importJobModel.findById(jobId).exec();
        if (!job) {
            throw new common_1.NotFoundException(`Import job ${jobId} not found`);
        }
        return job;
    }
    async listImportJobs(userId, status) {
        const filter = { userId: new mongoose_2.Types.ObjectId(userId) };
        if (status) {
            filter.status = status;
        }
        return this.importJobModel.find(filter).sort({ createdAt: -1 }).exec();
    }
    async updateStatus(jobId, status) {
        const update = { status };
        if (status === 'processing') {
            update.startedAt = new Date();
        }
        else if (status === 'completed' || status === 'failed' || status === 'cancelled') {
            update.completedAt = new Date();
        }
        const job = await this.importJobModel.findByIdAndUpdate(jobId, { $set: update }, { new: true }).exec();
        if (!job) {
            throw new common_1.NotFoundException(`Import job ${jobId} not found`);
        }
        return job;
    }
    async updateProgress(jobId, progress) {
        const update = {};
        if (progress.total !== undefined)
            update['progress.total'] = progress.total;
        if (progress.completed !== undefined)
            update['progress.completed'] = progress.completed;
        if (progress.failed !== undefined)
            update['progress.failed'] = progress.failed;
        if (progress.currentItem !== undefined)
            update['progress.currentItem'] = progress.currentItem;
        const job = await this.importJobModel.findByIdAndUpdate(jobId, { $set: update }, { new: true }).exec();
        if (!job) {
            throw new common_1.NotFoundException(`Import job ${jobId} not found`);
        }
        return job;
    }
    async addItem(jobId, item) {
        const job = await this.importJobModel
            .findByIdAndUpdate(jobId, {
            $push: {
                items: {
                    sourceId: item.sourceId,
                    sourceUrl: item.sourceUrl,
                    contentId: item.contentId,
                    status: item.status ?? 'pending',
                    error: item.error,
                },
            },
        }, { new: true })
            .exec();
        if (!job) {
            throw new common_1.NotFoundException(`Import job ${jobId} not found`);
        }
        return job;
    }
    async updateItemStatus(jobId, sourceId, status, contentId, error) {
        const update = {
            'items.$.status': status,
        };
        if (contentId)
            update['items.$.contentId'] = new mongoose_2.Types.ObjectId(contentId);
        if (error)
            update['items.$.error'] = error;
        const job = await this.importJobModel
            .findOneAndUpdate({ _id: new mongoose_2.Types.ObjectId(jobId), 'items.sourceId': sourceId }, { $set: update }, { new: true })
            .exec();
        if (!job) {
            throw new common_1.NotFoundException(`Import job ${jobId} or item ${sourceId} not found`);
        }
        return job;
    }
    async addError(jobId, error) {
        const job = await this.importJobModel
            .findByIdAndUpdate(jobId, {
            $push: {
                errors: {
                    item: error.item,
                    error: error.error,
                    timestamp: new Date(),
                },
            },
        }, { new: true })
            .exec();
        if (!job) {
            throw new common_1.NotFoundException(`Import job ${jobId} not found`);
        }
        return job;
    }
    async cancelImportJob(jobId) {
        return this.updateStatus(jobId, 'cancelled');
    }
    getProgressPercentage(job) {
        const { total, completed, failed } = job.progress;
        if (total === 0)
            return 0;
        return Math.round(((completed + failed) / total) * 100);
    }
};
exports.ImportJobService = ImportJobService;
exports.ImportJobService = ImportJobService = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(import_job_schema_1.ImportJob.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model])
], ImportJobService);
//# sourceMappingURL=import-job.service.js.map