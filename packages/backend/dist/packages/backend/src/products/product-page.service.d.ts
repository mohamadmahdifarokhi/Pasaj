import { Model } from 'mongoose';
import { ProductPageDocument } from '../schemas/product-page.schema';
import { ProductDocument } from '../schemas/product.schema';
import { ContentDocument } from '../schemas/content.schema';
export declare class ProductPageService {
    private readonly pageModel;
    private readonly productModel;
    private readonly contentModel;
    private readonly logger;
    constructor(pageModel: Model<ProductPageDocument>, productModel: Model<ProductDocument>, contentModel: Model<ContentDocument>);
    getPage(productId: string): Promise<ProductPageDocument | null>;
    upsertPage(userId: string, productId: string, data: Partial<{
        body: string;
        specs: Array<{
            key: string;
            value: string;
        }>;
        faqs: Array<{
            question: string;
            answer: string;
        }>;
        images: string[];
        seo: {
            title?: string;
            description?: string;
            keywords?: string[];
        };
        status: 'draft' | 'published';
    }>): Promise<ProductPageDocument>;
    deletePage(userId: string, productId: string): Promise<void>;
    getRelatedContent(productId: string, limit?: number): Promise<ContentDocument[]>;
    getFullProductPage(productId: string): Promise<{
        product: ProductDocument;
        page: ProductPageDocument | null;
        relatedContent: ContentDocument[];
    }>;
}
//# sourceMappingURL=product-page.service.d.ts.map