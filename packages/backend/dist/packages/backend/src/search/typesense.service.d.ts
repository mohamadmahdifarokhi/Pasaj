import { OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client as TypesenseClient } from 'typesense';
export declare class TypesenseService implements OnModuleInit {
    private configService;
    private readonly logger;
    private client;
    constructor(configService: ConfigService);
    private initializeClient;
    onModuleInit(): Promise<void>;
    initializeCollections(): Promise<void>;
    private createOrUpdateCollection;
    private compareSchemas;
    getClient(): TypesenseClient;
    indexContent(content: {
        id: string;
        userId: string;
        title: string;
        description?: string;
        type: string;
        tags?: string[];
        category?: string;
        createdAt: Date;
        viewCount: number;
    }): Promise<void>;
    indexProduct(product: {
        id: string;
        userId: string;
        name: string;
        description: string;
        price: number;
        category: string;
        tags?: string[];
        status: string;
        sku?: string;
    }): Promise<void>;
    searchContent(params: {
        query: string;
        userId?: string;
        type?: string[];
        tags?: string[];
        category?: string;
        dateRange?: {
            start: string;
            end: string;
        };
        page?: number;
        perPage?: number;
    }): Promise<import("typesense/lib/Typesense/Documents").SearchResponse<object>>;
    searchProducts(params: {
        query: string;
        userId?: string;
        priceRange?: {
            min: number;
            max: number;
        };
        categories?: string[];
        tags?: string[];
        status?: string[];
        dateRange?: {
            start: string;
            end: string;
        };
        page?: number;
        perPage?: number;
    }): Promise<import("typesense/lib/Typesense/Documents").SearchResponse<object>>;
    deleteContent(contentId: string): Promise<void>;
    deleteProduct(productId: string): Promise<void>;
    getSuggestions(query: string, collection: 'content' | 'products'): Promise<string[]>;
    healthCheck(): Promise<boolean>;
    getCollectionStats(collectionName: string): Promise<import("typesense/lib/Typesense/Collection").CollectionSchema>;
}
//# sourceMappingURL=typesense.service.d.ts.map