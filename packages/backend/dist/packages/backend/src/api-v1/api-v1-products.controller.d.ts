import { Request } from 'express';
import { ProductsService } from '../products/products.service';
export declare class ApiV1ProductsController {
    private readonly productsService;
    constructor(productsService: ProductsService);
    listProducts(req: Request, page: number, limit: number, status?: 'active' | 'draft' | 'archived'): Promise<{
        data: {
            id: any;
            name: any;
            description: any;
            price: any;
            currency: any;
            category: any;
            tags: any;
            status: any;
            inventory: any;
            externalLinks: any;
            seo: any;
            images: any;
            createdAt: any;
            updatedAt: any;
        }[];
        pagination: {
            total: number;
            page: number;
            totalPages: number;
        };
    }>;
    getProduct(req: Request, id: string): Promise<{
        id: any;
        name: string;
        description: string;
        price: number;
        currency: "IRR" | "USD";
        category: string;
        tags: string[];
        status: "active" | "draft" | "archived";
        inventory: {
            tracked: boolean;
            quantity?: number;
            lowStockThreshold?: number;
            allowBackorder: boolean;
        };
        externalLinks: {
            type: "website" | "instagram" | "telegram" | "whatsapp";
            url: string;
        }[];
        seo: {
            title?: string;
            description?: string;
            keywords?: string[];
        };
        images: string[];
        variants: {
            id: string;
            name: string;
            options: Map<string, string>;
            price?: number;
            sku?: string;
            inventory?: number;
            image?: string;
        }[];
        createdAt: any;
        updatedAt: any;
    }>;
    createProduct(req: Request, body: any): Promise<{
        id: any;
        name: string;
        status: "active" | "draft" | "archived";
        createdAt: any;
    }>;
    updateProduct(req: Request, id: string, body: any): Promise<{
        id: any;
        name: string;
        status: "active" | "draft" | "archived";
        updatedAt: any;
    }>;
    deleteProduct(req: Request, id: string): Promise<void>;
    linkProductToContent(req: Request, id: string, body: {
        contentId: string;
        timestamp?: number;
        position?: {
            x: number;
            y: number;
        };
    }): Promise<{
        productId: string;
        contentId: string;
        linked: boolean;
    }>;
}
//# sourceMappingURL=api-v1-products.controller.d.ts.map