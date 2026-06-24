import { Document, Types } from 'mongoose';
export type ProductDocument = Product & Document;
export declare class Product {
    userId: Types.ObjectId;
    name: string;
    description: string;
    price: number;
    currency: 'IRR' | 'USD';
    compareAtPrice?: number;
    images: string[];
    variants: Array<{
        id: string;
        name: string;
        options: Map<string, string>;
        price?: number;
        sku?: string;
        inventory?: number;
        image?: string;
    }>;
    inventory: {
        tracked: boolean;
        quantity?: number;
        lowStockThreshold?: number;
        allowBackorder: boolean;
    };
    category: string;
    tags: string[];
    sku?: string;
    barcode?: string;
    weight?: number;
    dimensions?: {
        length: number;
        width: number;
        height: number;
        unit: 'cm' | 'in';
    };
    linkedContent: Types.ObjectId[];
    externalLinks: Array<{
        type: 'website' | 'instagram' | 'telegram' | 'whatsapp';
        url: string;
    }>;
    purchaseLinks: Array<{
        label: string;
        url: string;
        platform?: 'digikala' | 'torob' | 'basalam' | 'website' | 'other';
    }>;
    status: 'active' | 'draft' | 'archived';
    seo?: {
        title?: string;
        description?: string;
        keywords?: string[];
    };
    analytics: {
        views: number;
        clicks: number;
        conversionRate: number;
    };
}
export declare const ProductSchema: import("mongoose").Schema<Product, import("mongoose").Model<Product, any, any, any, Document<unknown, any, Product, any, {}> & Product & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Product, Document<unknown, {}, import("mongoose").FlatRecord<Product>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<Product> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=product.schema.d.ts.map