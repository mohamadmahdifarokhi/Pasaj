declare class ProductVariantDto {
    id: string;
    name: string;
    options: Record<string, string>;
    price?: number;
    sku?: string;
    inventory?: number;
    image?: string;
}
declare class InventoryDto {
    tracked: boolean;
    quantity?: number;
    lowStockThreshold?: number;
    allowBackorder: boolean;
}
declare class DimensionsDto {
    length: number;
    width: number;
    height: number;
    unit: 'cm' | 'in';
}
declare class ExternalLinkDto {
    type: 'website' | 'instagram' | 'telegram' | 'whatsapp';
    url: string;
}
declare class PurchaseLinkDto {
    label: string;
    url: string;
    platform?: 'digikala' | 'torob' | 'basalam' | 'website' | 'other';
}
declare class SeoDto {
    title?: string;
    description?: string;
    keywords?: string[];
}
export declare class CreateProductDto {
    name: string;
    description: string;
    price: number;
    currency?: 'IRR' | 'USD';
    compareAtPrice?: number;
    images?: string[];
    variants?: ProductVariantDto[];
    inventory?: InventoryDto;
    category: string;
    tags?: string[];
    sku?: string;
    barcode?: string;
    weight?: number;
    dimensions?: DimensionsDto;
    externalLinks?: ExternalLinkDto[];
    purchaseLinks?: PurchaseLinkDto[];
    status?: 'active' | 'draft' | 'archived';
    seo?: SeoDto;
}
export {};
//# sourceMappingURL=create-product.dto.d.ts.map