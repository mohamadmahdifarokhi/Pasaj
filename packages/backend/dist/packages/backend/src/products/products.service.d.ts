import { Model } from 'mongoose';
import { ProductDocument } from '../schemas/product.schema';
import { ContentDocument } from '../schemas/content.schema';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { UpdateInventoryDto } from './dto/update-inventory.dto';
import { LinkProductDto } from './dto/link-product.dto';
import { CreateVariantDto, UpdateVariantDto } from './dto/variant.dto';
import { ProductIndexingService } from './product-indexing.service';
export declare class ProductsService {
    private productModel;
    private contentModel;
    private readonly productIndexingService;
    constructor(productModel: Model<ProductDocument>, contentModel: Model<ContentDocument>, productIndexingService: ProductIndexingService);
    create(userId: string, createProductDto: CreateProductDto): Promise<ProductDocument>;
    findAll(userId: string, page?: number, limit?: number, status?: 'active' | 'draft' | 'archived', q?: string): Promise<{
        products: ProductDocument[];
        total: number;
        page: number;
        totalPages: number;
    }>;
    findOne(productId: string, userId: string): Promise<ProductDocument>;
    update(productId: string, userId: string, updateProductDto: UpdateProductDto): Promise<ProductDocument>;
    remove(productId: string, userId: string): Promise<void>;
    linkToContent(productId: string, userId: string, linkProductDto: LinkProductDto): Promise<{
        product: ProductDocument;
        content: ContentDocument;
    }>;
    unlinkFromContent(productId: string, userId: string, contentId: string): Promise<{
        product: ProductDocument;
        content: ContentDocument;
    }>;
    getLinkedContent(productId: string, userId: string): Promise<ContentDocument[]>;
    addProductImage(productId: string, userId: string, imageUrl: string): Promise<ProductDocument>;
    removeProductImage(productId: string, userId: string, imageUrl: string): Promise<ProductDocument>;
    addVariant(productId: string, userId: string, createVariantDto: CreateVariantDto): Promise<ProductDocument>;
    updateVariant(productId: string, userId: string, variantId: string, updateVariantDto: UpdateVariantDto): Promise<ProductDocument>;
    removeVariant(productId: string, userId: string, variantId: string): Promise<ProductDocument>;
    getVariant(productId: string, userId: string, variantId: string): Promise<any>;
    updateInventory(productId: string, userId: string, updateInventoryDto: UpdateInventoryDto): Promise<ProductDocument>;
    getInventoryStatus(productId: string, userId: string): Promise<{
        tracked: boolean;
        quantity?: number;
        lowStockThreshold?: number;
        allowBackorder: boolean;
        inStock: boolean;
        lowStock: boolean;
    }>;
    getProductsAtTimestamp(contentId: string, userId: string, timestampSeconds: number): Promise<Array<{
        productId: string;
        timestamp: number;
    }>>;
    getProductHotspots(contentId: string, userId: string): Promise<Array<{
        productId: string;
        position: {
            x: number;
            y: number;
        };
    }>>;
    reorderProducts(contentId: string, userId: string, productIds: string[]): Promise<ContentDocument>;
}
//# sourceMappingURL=products.service.d.ts.map