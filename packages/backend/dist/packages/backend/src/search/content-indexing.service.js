"use strict";
var ContentIndexingService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ContentIndexingService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const bull_1 = require("@nestjs/bull");
const typesense_service_1 = require("./typesense.service");
let ContentIndexingService = ContentIndexingService_1 = class ContentIndexingService {
    typesenseService;
    indexingQueue;
    logger = new common_1.Logger(ContentIndexingService_1.name);
    constructor(typesenseService, indexingQueue) {
        this.typesenseService = typesenseService;
        this.indexingQueue = indexingQueue;
    }
    async scheduleIndex(content) {
        await this.indexingQueue.add('upsert', { content }, {
            attempts: 3,
            backoff: { type: 'exponential', delay: 2000 },
            removeOnComplete: true,
            removeOnFail: false,
        });
        this.logger.debug(`Scheduled index upsert for content: ${content.id}`);
    }
    async scheduleDelete(contentId) {
        await this.indexingQueue.add('delete', { contentId }, {
            attempts: 3,
            backoff: { type: 'exponential', delay: 2000 },
            removeOnComplete: true,
            removeOnFail: false,
        });
        this.logger.debug(`Scheduled index delete for content: ${contentId}`);
    }
    async indexNow(content) {
        try {
            await this.typesenseService.indexContent({
                id: content.id,
                userId: content.userId,
                title: content.title,
                description: content.description,
                type: content.type,
                tags: content.tags,
                category: content.category,
                createdAt: content.createdAt,
                viewCount: content.viewCount,
            });
            this.logger.log(`Content indexed successfully: ${content.id}`);
        }
        catch (error) {
            this.logger.error(`Failed to index content ${content.id}`, error);
            throw error;
        }
    }
    async deleteNow(contentId) {
        try {
            await this.typesenseService.deleteContent(contentId);
            this.logger.log(`Content removed from index: ${contentId}`);
        }
        catch (error) {
            this.logger.error(`Failed to remove content ${contentId} from index`, error);
            throw error;
        }
    }
};
exports.ContentIndexingService = ContentIndexingService;
exports.ContentIndexingService = ContentIndexingService = ContentIndexingService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(1, (0, bull_1.InjectQueue)('content-indexing')),
    tslib_1.__metadata("design:paramtypes", [typesense_service_1.TypesenseService, Object])
], ContentIndexingService);
//# sourceMappingURL=content-indexing.service.js.map