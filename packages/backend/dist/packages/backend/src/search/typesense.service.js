"use strict";
var TypesenseService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TypesenseService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const typesense_1 = require("typesense");
const typesense_schemas_1 = require("./typesense.schemas");
const persian_text_utils_1 = require("./persian-text.utils");
let TypesenseService = TypesenseService_1 = class TypesenseService {
    configService;
    logger = new common_1.Logger(TypesenseService_1.name);
    client;
    constructor(configService) {
        this.configService = configService;
        this.initializeClient();
    }
    initializeClient() {
        const config = {
            nodes: [
                {
                    host: this.configService.get('typesense.host', 'localhost'),
                    port: this.configService.get('typesense.port', 8108),
                    protocol: this.configService.get('typesense.protocol', 'http'),
                },
            ],
            apiKey: this.configService.get('typesense.apiKey', 'xyz'),
            connectionTimeoutSeconds: this.configService.get('typesense.connectionTimeoutSeconds', 10),
            numRetries: this.configService.get('typesense.numRetries', 3),
            retryIntervalSeconds: this.configService.get('typesense.retryIntervalSeconds', 0.1),
            healthcheckIntervalSeconds: this.configService.get('typesense.healthcheckIntervalSeconds', 60),
            logLevel: this.configService.get('typesense.logLevel', 'info'),
        };
        this.client = new typesense_1.Client(config);
        this.logger.log('Typesense client initialized');
    }
    async onModuleInit() {
        try {
            await this.initializeCollections();
            this.logger.log('Typesense collections initialized successfully');
        }
        catch (error) {
            this.logger.error('Failed to initialize Typesense collections', error);
        }
    }
    async initializeCollections() {
        for (const schema of typesense_schemas_1.allCollectionSchemas) {
            try {
                await this.createOrUpdateCollection(schema);
            }
            catch (error) {
                this.logger.error(`Failed to initialize collection ${schema.name}`, error);
                throw error;
            }
        }
    }
    async createOrUpdateCollection(schema) {
        try {
            const existingCollection = await this.client
                .collections(schema.name)
                .retrieve();
            const schemaMatches = this.compareSchemas(existingCollection, schema);
            if (!schemaMatches) {
                this.logger.warn(`Collection ${schema.name} schema mismatch, recreating...`);
                await this.client.collections(schema.name).delete();
                await this.client.collections().create(schema);
                this.logger.log(`Collection ${schema.name} recreated`);
            }
            else {
                this.logger.log(`Collection ${schema.name} already exists and is up to date`);
            }
        }
        catch (error) {
            if (error?.httpStatus === 404) {
                await this.client.collections().create(schema);
                this.logger.log(`Collection ${schema.name} created`);
            }
            else {
                throw error;
            }
        }
    }
    compareSchemas(existing, desired) {
        if (!desired.fields || existing.fields.length !== desired.fields.length) {
            return false;
        }
        for (const desiredField of desired.fields) {
            const existingField = existing.fields.find((f) => f.name === desiredField.name);
            if (!existingField) {
                return false;
            }
            if (existingField.type !== desiredField.type ||
                existingField.facet !== desiredField.facet) {
                return false;
            }
        }
        return true;
    }
    getClient() {
        return this.client;
    }
    async indexContent(content) {
        try {
            const document = {
                id: content.id,
                userId: content.userId,
                title: (0, persian_text_utils_1.preparePersianTextForIndexing)(content.title),
                description: content.description
                    ? (0, persian_text_utils_1.preparePersianTextForIndexing)(content.description)
                    : undefined,
                type: content.type,
                tags: content.tags?.map(persian_text_utils_1.preparePersianTextForIndexing),
                category: content.category
                    ? (0, persian_text_utils_1.preparePersianTextForIndexing)(content.category)
                    : undefined,
                createdAt: Math.floor(content.createdAt.getTime() / 1000),
                viewCount: content.viewCount,
            };
            await this.client
                .collections(typesense_schemas_1.contentCollectionSchema.name)
                .documents()
                .upsert(document);
            this.logger.debug(`Indexed content: ${content.id}`);
        }
        catch (error) {
            this.logger.error(`Failed to index content ${content.id}`, error);
            throw error;
        }
    }
    async indexProduct(product) {
        try {
            const document = {
                id: product.id,
                userId: product.userId,
                name: (0, persian_text_utils_1.preparePersianTextForIndexing)(product.name),
                description: (0, persian_text_utils_1.preparePersianTextForIndexing)(product.description),
                price: product.price,
                category: (0, persian_text_utils_1.preparePersianTextForIndexing)(product.category),
                tags: product.tags?.map(persian_text_utils_1.preparePersianTextForIndexing),
                status: product.status,
                sku: product.sku,
            };
            await this.client
                .collections(typesense_schemas_1.productsCollectionSchema.name)
                .documents()
                .upsert(document);
            this.logger.debug(`Indexed product: ${product.id}`);
        }
        catch (error) {
            this.logger.error(`Failed to index product ${product.id}`, error);
            throw error;
        }
    }
    async searchContent(params) {
        try {
            const searchQuery = (0, persian_text_utils_1.preparePersianSearchQuery)(params.query);
            const searchParams = {
                q: searchQuery,
                query_by: 'title,description,tags,category',
                sort_by: 'viewCount:desc',
                page: params.page || 1,
                per_page: params.perPage || 20,
                num_typos: 2,
                typo_tokens_threshold: 1,
                facet_by: 'type,tags,category',
                max_facet_values: 50,
            };
            const filters = [];
            if (params.userId) {
                filters.push(`userId:=${params.userId}`);
            }
            if (params.type && params.type.length > 0) {
                filters.push(`type:[${params.type.join(',')}]`);
            }
            if (params.tags && params.tags.length > 0) {
                const normalizedTags = params.tags.map(persian_text_utils_1.preparePersianTextForIndexing);
                filters.push(`tags:[${normalizedTags.join(',')}]`);
            }
            if (params.category) {
                const normalizedCategory = (0, persian_text_utils_1.preparePersianTextForIndexing)(params.category);
                filters.push(`category:=${normalizedCategory}`);
            }
            if (params.dateRange) {
                const startTs = Math.floor(new Date(params.dateRange.start).getTime() / 1000);
                const endTs = Math.floor(new Date(params.dateRange.end).getTime() / 1000);
                filters.push(`createdAt:[${startTs}..${endTs}]`);
            }
            if (filters.length > 0) {
                searchParams.filter_by = filters.join(' && ');
            }
            const results = await this.client
                .collections(typesense_schemas_1.contentCollectionSchema.name)
                .documents()
                .search(searchParams);
            return results;
        }
        catch (error) {
            this.logger.error('Content search failed', error);
            throw error;
        }
    }
    async searchProducts(params) {
        try {
            const searchQuery = (0, persian_text_utils_1.preparePersianSearchQuery)(params.query);
            const searchParams = {
                q: searchQuery,
                query_by: 'name,description,tags,category,sku',
                sort_by: 'price:asc',
                page: params.page || 1,
                per_page: params.perPage || 20,
                num_typos: 2,
                typo_tokens_threshold: 1,
                facet_by: 'category,tags,status,price',
                max_facet_values: 100,
            };
            const filters = [];
            if (params.userId) {
                filters.push(`userId:=${params.userId}`);
            }
            if (params.priceRange) {
                filters.push(`price:[${params.priceRange.min}..${params.priceRange.max}]`);
            }
            if (params.categories && params.categories.length > 0) {
                const normalizedCategories = params.categories.map(persian_text_utils_1.preparePersianTextForIndexing);
                filters.push(`category:[${normalizedCategories.join(',')}]`);
            }
            if (params.tags && params.tags.length > 0) {
                const normalizedTags = params.tags.map(persian_text_utils_1.preparePersianTextForIndexing);
                filters.push(`tags:[${normalizedTags.join(',')}]`);
            }
            if (params.status && params.status.length > 0) {
                filters.push(`status:[${params.status.join(',')}]`);
            }
            if (filters.length > 0) {
                searchParams.filter_by = filters.join(' && ');
            }
            const results = await this.client
                .collections(typesense_schemas_1.productsCollectionSchema.name)
                .documents()
                .search(searchParams);
            return results;
        }
        catch (error) {
            this.logger.error('Product search failed', error);
            throw error;
        }
    }
    async deleteContent(contentId) {
        try {
            await this.client
                .collections(typesense_schemas_1.contentCollectionSchema.name)
                .documents(contentId)
                .delete();
            this.logger.debug(`Deleted content from index: ${contentId}`);
        }
        catch (error) {
            if (error?.httpStatus !== 404) {
                this.logger.error(`Failed to delete content ${contentId}`, error);
                throw error;
            }
        }
    }
    async deleteProduct(productId) {
        try {
            await this.client
                .collections(typesense_schemas_1.productsCollectionSchema.name)
                .documents(productId)
                .delete();
            this.logger.debug(`Deleted product from index: ${productId}`);
        }
        catch (error) {
            if (error?.httpStatus !== 404) {
                this.logger.error(`Failed to delete product ${productId}`, error);
                throw error;
            }
        }
    }
    async getSuggestions(query, collection) {
        try {
            const searchQuery = (0, persian_text_utils_1.preparePersianSearchQuery)(query);
            const searchParams = {
                q: searchQuery,
                query_by: collection === 'content' ? 'title,tags' : 'name,tags',
                per_page: 5,
                num_typos: 1,
            };
            const results = await this.client
                .collections(collection === 'content' ? 'content' : 'products')
                .documents()
                .search(searchParams);
            const suggestions = new Set();
            results.hits?.forEach((hit) => {
                if (hit.document.title)
                    suggestions.add(hit.document.title);
                if (hit.document.name)
                    suggestions.add(hit.document.name);
                if (hit.document.tags) {
                    hit.document.tags.forEach((tag) => suggestions.add(tag));
                }
            });
            return Array.from(suggestions).slice(0, 5);
        }
        catch (error) {
            this.logger.error('Failed to get suggestions', error);
            return [];
        }
    }
    async healthCheck() {
        try {
            await this.client.health.retrieve();
            return true;
        }
        catch (error) {
            this.logger.error('Typesense health check failed', error);
            return false;
        }
    }
    async getCollectionStats(collectionName) {
        try {
            return await this.client.collections(collectionName).retrieve();
        }
        catch (error) {
            this.logger.error(`Failed to get stats for collection ${collectionName}`, error);
            throw error;
        }
    }
};
exports.TypesenseService = TypesenseService;
exports.TypesenseService = TypesenseService = TypesenseService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService])
], TypesenseService);
//# sourceMappingURL=typesense.service.js.map