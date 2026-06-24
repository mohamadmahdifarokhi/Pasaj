export type ProductStatus = 'active' | 'draft' | 'archived';
export type ExternalLinkType = 'website' | 'instagram' | 'telegram' | 'whatsapp';
export interface Product {
    id: string;
    userId: string;
    name: string;
    description: string;
    price: number;
    currency: 'IRR' | 'USD';
    compareAtPrice?: number;
    images: string[];
    variants: ProductVariant[];
    inventory: ProductInventory;
    category: string;
    tags: string[];
    sku?: string;
    barcode?: string;
    weight?: number;
    dimensions?: ProductDimensions;
    linkedContent: string[];
    externalLinks: ExternalLink[];
    status: ProductStatus;
    seo: ProductSEO;
    analytics: ProductAnalytics;
    createdAt: Date;
    updatedAt: Date;
}
export interface ProductVariant {
    id: string;
    name: string;
    options: Record<string, string>;
    price?: number;
    sku?: string;
    inventory?: number;
    image?: string;
}
export interface ProductInventory {
    tracked: boolean;
    quantity?: number;
    lowStockThreshold?: number;
    allowBackorder: boolean;
}
export interface ProductDimensions {
    length: number;
    width: number;
    height: number;
    unit: 'cm' | 'in';
}
export interface ExternalLink {
    type: ExternalLinkType;
    url: string;
}
export interface ProductSEO {
    title?: string;
    description?: string;
    keywords?: string[];
}
export interface ProductAnalytics {
    views: number;
    clicks: number;
    conversionRate: number;
}
//# sourceMappingURL=product.types.d.ts.map