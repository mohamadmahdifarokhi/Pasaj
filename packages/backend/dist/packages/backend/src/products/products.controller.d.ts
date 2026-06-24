import { Request } from 'express';
import { ProductsService } from './products.service';
import { ProductImageService } from './product-image.service';
import { InventoryService } from './inventory.service';
import { LowStockAlertService } from './low-stock-alert.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { LinkProductDto } from './dto/link-product.dto';
import { ReorderProductsDto } from './dto/reorder-products.dto';
import { CreateVariantDto, UpdateVariantDto } from './dto/variant.dto';
import { UpdateInventoryDto } from './dto/update-inventory.dto';
import { AdjustStockDto, SetStockDto, EnableTrackingDto, ProcessSaleDto, ProcessReturnDto } from './dto/adjust-stock.dto';
import { SetLowStockThresholdDto } from './dto/set-low-stock-threshold.dto';
import { UserDocument } from '../schemas/user.schema';
export declare class ProductsController {
    private readonly productsService;
    private readonly productImageService;
    private readonly inventoryService;
    private readonly lowStockAlertService;
    constructor(productsService: ProductsService, productImageService: ProductImageService, inventoryService: InventoryService, lowStockAlertService: LowStockAlertService);
    create(req: Request & {
        user: UserDocument;
    }, createProductDto: CreateProductDto): Promise<{
        id: any;
        userId: string;
        name: string;
        description: string;
        price: number;
        currency: "IRR" | "USD";
        compareAtPrice: number;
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
        inventory: {
            tracked: boolean;
            quantity?: number;
            lowStockThreshold?: number;
            allowBackorder: boolean;
        };
        category: string;
        tags: string[];
        sku: string;
        barcode: string;
        weight: number;
        dimensions: {
            length: number;
            width: number;
            height: number;
            unit: "cm" | "in";
        };
        linkedContent: string[];
        externalLinks: {
            type: "website" | "instagram" | "telegram" | "whatsapp";
            url: string;
        }[];
        purchaseLinks: any;
        status: "active" | "draft" | "archived";
        seo: {
            title?: string;
            description?: string;
            keywords?: string[];
        };
        analytics: {
            views: number;
            clicks: number;
            conversionRate: number;
        };
        createdAt: any;
        updatedAt: any;
    }>;
    findAll(req: Request & {
        user: UserDocument;
    }, page: number, limit: number, status?: 'active' | 'draft' | 'archived', q?: string): Promise<{
        products: {
            id: any;
            _id: any;
            userId: string;
            name: string;
            description: string;
            price: number;
            currency: "IRR" | "USD";
            compareAtPrice: number;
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
            inventory: {
                tracked: boolean;
                quantity?: number;
                lowStockThreshold?: number;
                allowBackorder: boolean;
            };
            category: string;
            tags: string[];
            sku: string;
            barcode: string;
            weight: number;
            dimensions: {
                length: number;
                width: number;
                height: number;
                unit: "cm" | "in";
            };
            linkedContent: string[];
            externalLinks: {
                type: "website" | "instagram" | "telegram" | "whatsapp";
                url: string;
            }[];
            purchaseLinks: any;
            status: "active" | "draft" | "archived";
            seo: {
                title?: string;
                description?: string;
                keywords?: string[];
            };
            analytics: {
                views: number;
                clicks: number;
                conversionRate: number;
            };
            createdAt: any;
            updatedAt: any;
        }[];
        pagination: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    findOne(req: Request & {
        user: UserDocument;
    }, id: string): Promise<{
        id: any;
        userId: string;
        name: string;
        description: string;
        price: number;
        currency: "IRR" | "USD";
        compareAtPrice: number;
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
        inventory: {
            tracked: boolean;
            quantity?: number;
            lowStockThreshold?: number;
            allowBackorder: boolean;
        };
        category: string;
        tags: string[];
        sku: string;
        barcode: string;
        weight: number;
        dimensions: {
            length: number;
            width: number;
            height: number;
            unit: "cm" | "in";
        };
        linkedContent: string[];
        externalLinks: {
            type: "website" | "instagram" | "telegram" | "whatsapp";
            url: string;
        }[];
        purchaseLinks: any;
        status: "active" | "draft" | "archived";
        seo: {
            title?: string;
            description?: string;
            keywords?: string[];
        };
        analytics: {
            views: number;
            clicks: number;
            conversionRate: number;
        };
        createdAt: any;
        updatedAt: any;
    }>;
    update(req: Request & {
        user: UserDocument;
    }, id: string, updateProductDto: UpdateProductDto): Promise<{
        id: any;
        userId: string;
        name: string;
        description: string;
        price: number;
        currency: "IRR" | "USD";
        compareAtPrice: number;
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
        inventory: {
            tracked: boolean;
            quantity?: number;
            lowStockThreshold?: number;
            allowBackorder: boolean;
        };
        category: string;
        tags: string[];
        sku: string;
        barcode: string;
        weight: number;
        dimensions: {
            length: number;
            width: number;
            height: number;
            unit: "cm" | "in";
        };
        linkedContent: string[];
        externalLinks: {
            type: "website" | "instagram" | "telegram" | "whatsapp";
            url: string;
        }[];
        purchaseLinks: any;
        status: "active" | "draft" | "archived";
        seo: {
            title?: string;
            description?: string;
            keywords?: string[];
        };
        analytics: {
            views: number;
            clicks: number;
            conversionRate: number;
        };
        createdAt: any;
        updatedAt: any;
    }>;
    remove(req: Request & {
        user: UserDocument;
    }, id: string): Promise<void>;
    linkToContent(req: Request & {
        user: UserDocument;
    }, id: string, linkProductDto: LinkProductDto): Promise<{
        message: string;
        product: {
            id: any;
            linkedContent: string[];
        };
        content: {
            id: any;
            products: {
                productId: string;
                timestamp: number;
                position: {
                    x: number;
                    y: number;
                };
            }[];
        };
    }>;
    unlinkFromContent(req: Request & {
        user: UserDocument;
    }, id: string, contentId: string): Promise<{
        message: string;
        product: {
            id: any;
            linkedContent: string[];
        };
        content: {
            id: any;
            products: {
                productId: string;
                timestamp: number;
                position: {
                    x: number;
                    y: number;
                };
            }[];
        };
    }>;
    getLinkedContent(req: Request & {
        user: UserDocument;
    }, id: string): Promise<{
        content: {
            id: any;
            userId: string;
            type: "video" | "image";
            title: string;
            description: string;
            media: {
                original: {
                    url: string;
                    cdnUrl: string;
                    size: number;
                };
                processed?: Array<{
                    url: string;
                    cdnUrl: string;
                    size: number;
                    quality?: string;
                    resolution?: string;
                }>;
                thumbnail: string;
            };
            products: {
                productId: string;
                timestamp: number;
                position: {
                    x: number;
                    y: number;
                };
            }[];
            status: "ready" | "failed" | "processing";
            visibility: "public" | "private" | "unlisted";
            createdAt: any;
            updatedAt: any;
        }[];
    }>;
    uploadImage(req: Request & {
        user: UserDocument;
    }, id: string, file: Express.Multer.File): Promise<{
        message: string;
        image: {
            url: string;
            thumbnailUrl: string;
            width: number;
            height: number;
            size: number;
        };
        product: {
            id: any;
            images: string[];
        };
    }>;
    deleteImage(req: Request & {
        user: UserDocument;
    }, id: string, imageUrl: string): Promise<{
        message: string;
        product: {
            id: any;
            images: string[];
        };
    }>;
    addVariant(req: Request & {
        user: UserDocument;
    }, id: string, createVariantDto: CreateVariantDto): Promise<{
        message: string;
        product: {
            id: any;
            variants: {
                id: string;
                name: string;
                options: {
                    [k: string]: string;
                };
                price: number;
                sku: string;
                inventory: number;
                image: string;
            }[];
        };
    }>;
    updateVariant(req: Request & {
        user: UserDocument;
    }, id: string, variantId: string, updateVariantDto: UpdateVariantDto): Promise<{
        message: string;
        product: {
            id: any;
            variants: {
                id: string;
                name: string;
                options: {
                    [k: string]: string;
                };
                price: number;
                sku: string;
                inventory: number;
                image: string;
            }[];
        };
    }>;
    removeVariant(req: Request & {
        user: UserDocument;
    }, id: string, variantId: string): Promise<{
        message: string;
        product: {
            id: any;
            variants: {
                id: string;
                name: string;
                options: {
                    [k: string]: string;
                };
                price: number;
                sku: string;
                inventory: number;
                image: string;
            }[];
        };
    }>;
    getVariant(req: Request & {
        user: UserDocument;
    }, id: string, variantId: string): Promise<{
        id: any;
        name: any;
        options: {
            [k: string]: any;
        };
        price: any;
        sku: any;
        inventory: any;
        image: any;
    }>;
    updateInventory(req: Request & {
        user: UserDocument;
    }, id: string, updateInventoryDto: UpdateInventoryDto): Promise<{
        message: string;
        inventory: {
            tracked: boolean;
            quantity?: number;
            lowStockThreshold?: number;
            allowBackorder: boolean;
        };
    }>;
    getInventoryStatus(req: Request & {
        user: UserDocument;
    }, id: string): Promise<{
        tracked: boolean;
        quantity?: number;
        lowStockThreshold?: number;
        allowBackorder: boolean;
        inStock: boolean;
        lowStock: boolean;
    }>;
    reorderProducts(req: Request & {
        user: UserDocument;
    }, contentId: string, reorderProductsDto: ReorderProductsDto): Promise<{
        message: string;
        content: {
            id: any;
            products: {
                productId: string;
                timestamp: number;
                position: {
                    x: number;
                    y: number;
                };
            }[];
        };
    }>;
    enableInventoryTracking(req: Request & {
        user: UserDocument;
    }, id: string, enableTrackingDto: EnableTrackingDto): Promise<{
        message: string;
        inventory: {
            tracked: boolean;
            quantity?: number;
            lowStockThreshold?: number;
            allowBackorder: boolean;
        };
    }>;
    adjustStock(req: Request & {
        user: UserDocument;
    }, id: string, adjustStockDto: AdjustStockDto): Promise<{
        message: string;
        inventory: {
            tracked: boolean;
            quantity?: number;
            lowStockThreshold?: number;
            allowBackorder: boolean;
        };
    }>;
    setStock(req: Request & {
        user: UserDocument;
    }, id: string, setStockDto: SetStockDto): Promise<{
        message: string;
        inventory: {
            tracked: boolean;
            quantity?: number;
            lowStockThreshold?: number;
            allowBackorder: boolean;
        };
    }>;
    getInventoryHistory(req: Request & {
        user: UserDocument;
    }, id: string, limit: number): Promise<{
        history: {
            id: any;
            productId: string;
            delta: number;
            previousQuantity: number;
            newQuantity: number;
            reason: import("../schemas").InventoryChangeReason;
            note: string;
            createdAt: any;
        }[];
    }>;
    processSale(req: Request & {
        user: UserDocument;
    }, id: string, processSaleDto: ProcessSaleDto): Promise<{
        message: string;
        inventory: {
            tracked: boolean;
            quantity?: number;
            lowStockThreshold?: number;
            allowBackorder: boolean;
        };
    }>;
    processReturn(req: Request & {
        user: UserDocument;
    }, id: string, processReturnDto: ProcessReturnDto): Promise<{
        message: string;
        inventory: {
            tracked: boolean;
            quantity?: number;
            lowStockThreshold?: number;
            allowBackorder: boolean;
        };
    }>;
    setLowStockThreshold(req: Request & {
        user: UserDocument;
    }, id: string, dto: SetLowStockThresholdDto): Promise<{
        message: string;
        threshold: number;
        alertSent: boolean;
        alertCleared: boolean;
    }>;
    getLowStockAlertStatus(req: Request & {
        user: UserDocument;
    }, id: string): Promise<{
        productId: string;
        alertActive: boolean;
        inventoryStatus: import("./inventory.service").InventoryStatus;
    }>;
    getProductsAtTimestamp(req: Request & {
        user: UserDocument;
    }, contentId: string, t: string): Promise<{
        contentId: string;
        timestamp: number;
        products: {
            productId: string;
            timestamp: number;
        }[];
    }>;
    getProductHotspots(req: Request & {
        user: UserDocument;
    }, contentId: string): Promise<{
        contentId: string;
        hotspots: {
            productId: string;
            position: {
                x: number;
                y: number;
            };
        }[];
    }>;
}
//# sourceMappingURL=products.controller.d.ts.map