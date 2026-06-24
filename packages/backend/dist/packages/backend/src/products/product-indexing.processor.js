"use strict";
var ProductIndexingProcessor_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductIndexingProcessor = void 0;
const tslib_1 = require("tslib");
const bull_1 = require("@nestjs/bull");
const common_1 = require("@nestjs/common");
const typesense_service_1 = require("../search/typesense.service");
let ProductIndexingProcessor = ProductIndexingProcessor_1 = class ProductIndexingProcessor {
    typesenseService;
    logger = new common_1.Logger(ProductIndexingProcessor_1.name);
    constructor(typesenseService) {
        this.typesenseService = typesenseService;
    }
    async handleUpsert(job) {
        const { product } = job.data;
        this.logger.debug(`Processing upsert job for product: ${product.id}`);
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
        this.logger.log(`Product upserted in index: ${product.id}`);
    }
    async handleDelete(job) {
        const { productId } = job.data;
        this.logger.debug(`Processing delete job for product: ${productId}`);
        await this.typesenseService.deleteProduct(productId);
        this.logger.log(`Product deleted from index: ${productId}`);
    }
};
exports.ProductIndexingProcessor = ProductIndexingProcessor;
tslib_1.__decorate([
    (0, bull_1.Process)('upsert'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductIndexingProcessor.prototype, "handleUpsert", null);
tslib_1.__decorate([
    (0, bull_1.Process)('delete'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductIndexingProcessor.prototype, "handleDelete", null);
exports.ProductIndexingProcessor = ProductIndexingProcessor = ProductIndexingProcessor_1 = tslib_1.__decorate([
    (0, bull_1.Processor)('product-indexing'),
    tslib_1.__metadata("design:paramtypes", [typesense_service_1.TypesenseService])
], ProductIndexingProcessor);
//# sourceMappingURL=product-indexing.processor.js.map