"use strict";
var ContentIndexingProcessor_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ContentIndexingProcessor = void 0;
const tslib_1 = require("tslib");
const bull_1 = require("@nestjs/bull");
const common_1 = require("@nestjs/common");
const typesense_service_1 = require("./typesense.service");
let ContentIndexingProcessor = ContentIndexingProcessor_1 = class ContentIndexingProcessor {
    typesenseService;
    logger = new common_1.Logger(ContentIndexingProcessor_1.name);
    constructor(typesenseService) {
        this.typesenseService = typesenseService;
    }
    async handleUpsert(job) {
        const { content } = job.data;
        this.logger.debug(`Processing upsert job for content: ${content.id}`);
        await this.typesenseService.indexContent({
            id: content.id,
            userId: content.userId,
            title: content.title,
            description: content.description,
            type: content.type,
            tags: content.tags,
            category: content.category,
            createdAt: new Date(content.createdAt),
            viewCount: content.viewCount,
        });
        this.logger.log(`Content upserted in index: ${content.id}`);
    }
    async handleDelete(job) {
        const { contentId } = job.data;
        this.logger.debug(`Processing delete job for content: ${contentId}`);
        await this.typesenseService.deleteContent(contentId);
        this.logger.log(`Content deleted from index: ${contentId}`);
    }
};
exports.ContentIndexingProcessor = ContentIndexingProcessor;
tslib_1.__decorate([
    (0, bull_1.Process)('upsert'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ContentIndexingProcessor.prototype, "handleUpsert", null);
tslib_1.__decorate([
    (0, bull_1.Process)('delete'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ContentIndexingProcessor.prototype, "handleDelete", null);
exports.ContentIndexingProcessor = ContentIndexingProcessor = ContentIndexingProcessor_1 = tslib_1.__decorate([
    (0, bull_1.Processor)('content-indexing'),
    tslib_1.__metadata("design:paramtypes", [typesense_service_1.TypesenseService])
], ContentIndexingProcessor);
//# sourceMappingURL=content-indexing.processor.js.map