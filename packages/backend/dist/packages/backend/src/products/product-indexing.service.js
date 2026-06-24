"use strict";
var ProductIndexingService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductIndexingService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const bull_1 = require("@nestjs/bull");
const typesense_service_1 = require("../search/typesense.service");
let ProductIndexingService = ProductIndexingService_1 = class ProductIndexingService {
    typesenseService;
    indexingQueue;
    logger = new common_1.Logger(ProductIndexingService_1.name);
    constructor(typesenseService, indexingQueue) {
        this.typesenseService = typesenseService;
        this.indexingQueue = indexingQueue;
    }
    async scheduleIndex(product) {
        await this.indexingQueue.add('upsert', { product }, {
            attempts: 3,
            backoff: { type: 'exponential', delay: 2000 },
            removeOnComplete: true,
            removeOnFail: false,
        });
        this.logger.debug(`Scheduled index upsert for product: ${product.id}`);
    }
    async scheduleDelete(productId) {
        await this.indexingQueue.add('delete', { productId }, {
            attempts: 3,
            backoff: { type: 'exponential', delay: 2000 },
            removeOnComplete: true,
            removeOnFail: false,
        });
        this.logger.debug(`Scheduled index delete for product: ${productId}`);
    }
    async indexProduct(product) {
        try {
            const doc = this.toIndexDocument(product);
            await this.indexNow(doc);
            this.logger.debug(`Product indexed successfully: ${product._id}`);
        }
        catch (error) {
            this.logger.error(`Failed to index product ${product._id}: ${error.message}`, error.stack);
        }
    }
    async indexNow(product) {
        try {
            await this.typesenseService.indexProduct({
                id: product.id,
                userId: product.userId,
                name: product.name,
                description: product.description,
                price: product.price,
                category: product.category,
                tags: product.tags,
                status: product.status,
                sku: product.sku,
            });
            this.logger.log(`Product indexed in Typesense: ${product.id}`);
        }
        catch (error) {
            this.logger.error(`Failed to index product ${product.id}`, error);
            throw error;
        }
    }
    async deleteNow(productId) {
        try {
            await this.typesenseService.deleteProduct(productId);
            this.logger.log(`Product removed from index: ${productId}`);
        }
        catch (error) {
            this.logger.error(`Failed to remove product ${productId} from index`, error);
            throw error;
        }
    }
    async updateProductIndex(product) {
        try {
            const doc = this.toIndexDocument(product);
            await this.scheduleIndex(doc);
        }
        catch (error) {
            this.logger.error(`Failed to schedule product index update ${product._id}: ${error.message}`, error.stack);
        }
    }
    async removeProductFromIndex(productId) {
        try {
            await this.scheduleDelete(productId);
        }
        catch (error) {
            this.logger.error(`Failed to schedule product removal ${productId} from index: ${error.message}`, error.stack);
        }
    }
    async bulkIndexProducts(products) {
        const results = await Promise.allSettled(products.map((product) => {
            const doc = this.toIndexDocument(product);
            return this.scheduleIndex(doc);
        }));
        const failed = results.filter((r) => r.status === 'rejected');
        if (failed.length > 0) {
            this.logger.warn(`Bulk indexing scheduled with ${failed.length} failures out of ${products.length} products`);
        }
        else {
            this.logger.log(`Bulk indexed ${products.length} products scheduled successfully`);
        }
    }
    toIndexDocument(product) {
        return {
            id: product._id.toString(),
            userId: product.userId.toString(),
            name: product.name,
            description: product.description,
            price: product.price,
            category: product.category,
            tags: product.tags ?? [],
            status: product.status,
            sku: product.sku,
        };
    }
};
exports.ProductIndexingService = ProductIndexingService;
exports.ProductIndexingService = ProductIndexingService = ProductIndexingService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(1, (0, bull_1.InjectQueue)('product-indexing')),
    tslib_1.__metadata("design:paramtypes", [typesense_service_1.TypesenseService, Object])
], ProductIndexingService);
//# sourceMappingURL=product-indexing.service.js.map