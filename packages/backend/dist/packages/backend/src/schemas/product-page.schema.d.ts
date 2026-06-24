import { Document, Types } from 'mongoose';
export type ProductPageDocument = ProductPage & Document;
export declare class ProductPage {
    productId: Types.ObjectId;
    userId: Types.ObjectId;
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
    createdAt?: Date;
    updatedAt?: Date;
}
export declare const ProductPageSchema: import("mongoose").Schema<ProductPage, import("mongoose").Model<ProductPage, any, any, any, Document<unknown, any, ProductPage, any, {}> & ProductPage & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, ProductPage, Document<unknown, {}, import("mongoose").FlatRecord<ProductPage>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<ProductPage> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=product-page.schema.d.ts.map