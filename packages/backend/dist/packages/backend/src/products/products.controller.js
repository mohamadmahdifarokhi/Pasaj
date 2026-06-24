"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductsController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const products_service_1 = require("./products.service");
const product_image_service_1 = require("./product-image.service");
const inventory_service_1 = require("./inventory.service");
const low_stock_alert_service_1 = require("./low-stock-alert.service");
const create_product_dto_1 = require("./dto/create-product.dto");
const update_product_dto_1 = require("./dto/update-product.dto");
const link_product_dto_1 = require("./dto/link-product.dto");
const reorder_products_dto_1 = require("./dto/reorder-products.dto");
const variant_dto_1 = require("./dto/variant.dto");
const update_inventory_dto_1 = require("./dto/update-inventory.dto");
const adjust_stock_dto_1 = require("./dto/adjust-stock.dto");
const set_low_stock_threshold_dto_1 = require("./dto/set-low-stock-threshold.dto");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const csrf_guard_1 = require("../auth/guards/csrf.guard");
let ProductsController = class ProductsController {
    productsService;
    productImageService;
    inventoryService;
    lowStockAlertService;
    constructor(productsService, productImageService, inventoryService, lowStockAlertService) {
        this.productsService = productsService;
        this.productImageService = productImageService;
        this.inventoryService = inventoryService;
        this.lowStockAlertService = lowStockAlertService;
    }
    async create(req, createProductDto) {
        const userId = req.user._id.toString();
        const product = await this.productsService.create(userId, createProductDto);
        return {
            id: product._id.toString(),
            userId: product.userId.toString(),
            name: product.name,
            description: product.description,
            price: product.price,
            currency: product.currency,
            compareAtPrice: product.compareAtPrice,
            images: product.images,
            variants: product.variants,
            inventory: product.inventory,
            category: product.category,
            tags: product.tags,
            sku: product.sku,
            barcode: product.barcode,
            weight: product.weight,
            dimensions: product.dimensions,
            linkedContent: product.linkedContent.map((id) => id.toString()),
            externalLinks: product.externalLinks,
            purchaseLinks: product.purchaseLinks || [],
            status: product.status,
            seo: product.seo,
            analytics: product.analytics,
            createdAt: product.createdAt,
            updatedAt: product.updatedAt,
        };
    }
    async findAll(req, page, limit, status, q) {
        const userId = req.user._id.toString();
        if (page < 1) {
            page = 1;
        }
        if (limit < 1 || limit > 100) {
            limit = 20;
        }
        const result = await this.productsService.findAll(userId, page, limit, status, q);
        return {
            products: result.products.map((product) => ({
                id: product._id.toString(),
                _id: product._id.toString(),
                userId: product.userId.toString(),
                name: product.name,
                description: product.description,
                price: product.price,
                currency: product.currency,
                compareAtPrice: product.compareAtPrice,
                images: product.images,
                variants: product.variants,
                inventory: product.inventory,
                category: product.category,
                tags: product.tags,
                sku: product.sku,
                barcode: product.barcode,
                weight: product.weight,
                dimensions: product.dimensions,
                linkedContent: product.linkedContent.map((id) => id.toString()),
                externalLinks: product.externalLinks,
                purchaseLinks: product.purchaseLinks || [],
                status: product.status,
                seo: product.seo,
                analytics: product.analytics,
                createdAt: product.createdAt,
                updatedAt: product.updatedAt,
            })),
            pagination: {
                total: result.total,
                page: result.page,
                limit,
                totalPages: result.totalPages,
            },
        };
    }
    async findOne(req, id) {
        const userId = req.user._id.toString();
        const product = await this.productsService.findOne(id, userId);
        return {
            id: product._id.toString(),
            userId: product.userId.toString(),
            name: product.name,
            description: product.description,
            price: product.price,
            currency: product.currency,
            compareAtPrice: product.compareAtPrice,
            images: product.images,
            variants: product.variants,
            inventory: product.inventory,
            category: product.category,
            tags: product.tags,
            sku: product.sku,
            barcode: product.barcode,
            weight: product.weight,
            dimensions: product.dimensions,
            linkedContent: product.linkedContent.map((id) => id.toString()),
            externalLinks: product.externalLinks,
            purchaseLinks: product.purchaseLinks || [],
            status: product.status,
            seo: product.seo,
            analytics: product.analytics,
            createdAt: product.createdAt,
            updatedAt: product.updatedAt,
        };
    }
    async update(req, id, updateProductDto) {
        const userId = req.user._id.toString();
        const product = await this.productsService.update(id, userId, updateProductDto);
        return {
            id: product._id.toString(),
            userId: product.userId.toString(),
            name: product.name,
            description: product.description,
            price: product.price,
            currency: product.currency,
            compareAtPrice: product.compareAtPrice,
            images: product.images,
            variants: product.variants,
            inventory: product.inventory,
            category: product.category,
            tags: product.tags,
            sku: product.sku,
            barcode: product.barcode,
            weight: product.weight,
            dimensions: product.dimensions,
            linkedContent: product.linkedContent.map((id) => id.toString()),
            externalLinks: product.externalLinks,
            purchaseLinks: product.purchaseLinks || [],
            status: product.status,
            seo: product.seo,
            analytics: product.analytics,
            createdAt: product.createdAt,
            updatedAt: product.updatedAt,
        };
    }
    async remove(req, id) {
        const userId = req.user._id.toString();
        await this.productsService.remove(id, userId);
    }
    async linkToContent(req, id, linkProductDto) {
        const userId = req.user._id.toString();
        const result = await this.productsService.linkToContent(id, userId, linkProductDto);
        return {
            message: 'محصول با موفقیت به محتوا متصل شد',
            product: {
                id: result.product._id.toString(),
                linkedContent: result.product.linkedContent.map((id) => id.toString()),
            },
            content: {
                id: result.content._id.toString(),
                products: result.content.products.map((p) => ({
                    productId: p.productId.toString(),
                    timestamp: p.timestamp,
                    position: p.position,
                })),
            },
        };
    }
    async unlinkFromContent(req, id, contentId) {
        const userId = req.user._id.toString();
        const result = await this.productsService.unlinkFromContent(id, userId, contentId);
        return {
            message: 'محصول با موفقیت از محتوا جدا شد',
            product: {
                id: result.product._id.toString(),
                linkedContent: result.product.linkedContent.map((id) => id.toString()),
            },
            content: {
                id: result.content._id.toString(),
                products: result.content.products.map((p) => ({
                    productId: p.productId.toString(),
                    timestamp: p.timestamp,
                    position: p.position,
                })),
            },
        };
    }
    async getLinkedContent(req, id) {
        const userId = req.user._id.toString();
        const content = await this.productsService.getLinkedContent(id, userId);
        return {
            content: content.map((c) => ({
                id: c._id.toString(),
                userId: c.userId.toString(),
                type: c.type,
                title: c.title,
                description: c.description,
                media: c.media,
                products: c.products.map((p) => ({
                    productId: p.productId.toString(),
                    timestamp: p.timestamp,
                    position: p.position,
                })),
                status: c.status,
                visibility: c.visibility,
                createdAt: c.createdAt,
                updatedAt: c.updatedAt,
            })),
        };
    }
    async uploadImage(req, id, file) {
        if (!file) {
            throw new common_1.BadRequestException('No image file provided');
        }
        const userId = req.user._id.toString();
        const product = await this.productsService.findOne(id, userId);
        const imageResult = await this.productImageService.uploadProductImage(file.buffer, file.originalname, userId);
        const updatedProduct = await this.productsService.addProductImage(id, userId, imageResult.originalUrl);
        return {
            message: 'تصویر محصول با موفقیت آپلود شد',
            image: {
                url: imageResult.originalUrl,
                thumbnailUrl: imageResult.thumbnailUrl,
                width: imageResult.width,
                height: imageResult.height,
                size: imageResult.size,
            },
            product: {
                id: updatedProduct._id.toString(),
                images: updatedProduct.images,
            },
        };
    }
    async deleteImage(req, id, imageUrl) {
        if (!imageUrl) {
            throw new common_1.BadRequestException('Image URL is required');
        }
        const userId = req.user._id.toString();
        const updatedProduct = await this.productsService.removeProductImage(id, userId, imageUrl);
        await this.productImageService.deleteProductImages([imageUrl]);
        return {
            message: 'تصویر محصول با موفقیت حذف شد',
            product: {
                id: updatedProduct._id.toString(),
                images: updatedProduct.images,
            },
        };
    }
    async addVariant(req, id, createVariantDto) {
        const userId = req.user._id.toString();
        const product = await this.productsService.addVariant(id, userId, createVariantDto);
        return {
            message: 'نوع محصول با موفقیت اضافه شد',
            product: {
                id: product._id.toString(),
                variants: product.variants.map((v) => ({
                    id: v.id,
                    name: v.name,
                    options: Object.fromEntries(v.options),
                    price: v.price,
                    sku: v.sku,
                    inventory: v.inventory,
                    image: v.image,
                })),
            },
        };
    }
    async updateVariant(req, id, variantId, updateVariantDto) {
        const userId = req.user._id.toString();
        const product = await this.productsService.updateVariant(id, userId, variantId, updateVariantDto);
        return {
            message: 'نوع محصول با موفقیت به‌روزرسانی شد',
            product: {
                id: product._id.toString(),
                variants: product.variants.map((v) => ({
                    id: v.id,
                    name: v.name,
                    options: Object.fromEntries(v.options),
                    price: v.price,
                    sku: v.sku,
                    inventory: v.inventory,
                    image: v.image,
                })),
            },
        };
    }
    async removeVariant(req, id, variantId) {
        const userId = req.user._id.toString();
        const product = await this.productsService.removeVariant(id, userId, variantId);
        return {
            message: 'نوع محصول با موفقیت حذف شد',
            product: {
                id: product._id.toString(),
                variants: product.variants.map((v) => ({
                    id: v.id,
                    name: v.name,
                    options: Object.fromEntries(v.options),
                    price: v.price,
                    sku: v.sku,
                    inventory: v.inventory,
                    image: v.image,
                })),
            },
        };
    }
    async getVariant(req, id, variantId) {
        const userId = req.user._id.toString();
        const variant = await this.productsService.getVariant(id, userId, variantId);
        return {
            id: variant.id,
            name: variant.name,
            options: Object.fromEntries(variant.options),
            price: variant.price,
            sku: variant.sku,
            inventory: variant.inventory,
            image: variant.image,
        };
    }
    async updateInventory(req, id, updateInventoryDto) {
        const userId = req.user._id.toString();
        const product = await this.productsService.updateInventory(id, userId, updateInventoryDto);
        return {
            message: 'موجودی محصول با موفقیت به‌روزرسانی شد',
            inventory: product.inventory,
        };
    }
    async getInventoryStatus(req, id) {
        const userId = req.user._id.toString();
        return this.productsService.getInventoryStatus(id, userId);
    }
    async reorderProducts(req, contentId, reorderProductsDto) {
        const userId = req.user._id.toString();
        const content = await this.productsService.reorderProducts(contentId, userId, reorderProductsDto.productIds);
        return {
            message: 'محصولات با موفقیت مرتب شدند',
            content: {
                id: content._id.toString(),
                products: content.products.map((p) => ({
                    productId: p.productId.toString(),
                    timestamp: p.timestamp,
                    position: p.position,
                })),
            },
        };
    }
    async enableInventoryTracking(req, id, enableTrackingDto) {
        const userId = req.user._id.toString();
        const product = await this.inventoryService.enableTracking(id, userId, enableTrackingDto.initialQuantity, enableTrackingDto.lowStockThreshold);
        return {
            message: 'ردیابی موجودی با موفقیت فعال شد',
            inventory: product.inventory,
        };
    }
    async adjustStock(req, id, adjustStockDto) {
        const userId = req.user._id.toString();
        const product = await this.inventoryService.adjustStock(id, userId, {
            delta: adjustStockDto.delta,
            reason: adjustStockDto.reason,
            note: adjustStockDto.note,
        });
        return {
            message: 'موجودی محصول با موفقیت تنظیم شد',
            inventory: product.inventory,
        };
    }
    async setStock(req, id, setStockDto) {
        const userId = req.user._id.toString();
        const product = await this.inventoryService.setStock(id, userId, {
            quantity: setStockDto.quantity,
            reason: setStockDto.reason,
            note: setStockDto.note,
        });
        return {
            message: 'موجودی محصول با موفقیت تنظیم شد',
            inventory: product.inventory,
        };
    }
    async getInventoryHistory(req, id, limit) {
        const userId = req.user._id.toString();
        const history = await this.inventoryService.getInventoryHistory(id, userId, limit);
        return {
            history: history.map((change) => ({
                id: change._id.toString(),
                productId: change.productId.toString(),
                delta: change.delta,
                previousQuantity: change.previousQuantity,
                newQuantity: change.newQuantity,
                reason: change.reason,
                note: change.note,
                createdAt: change.createdAt,
            })),
        };
    }
    async processSale(req, id, processSaleDto) {
        const userId = req.user._id.toString();
        const product = await this.inventoryService.processSale(id, userId, processSaleDto.quantity, processSaleDto.note);
        return {
            message: 'فروش با موفقیت ثبت شد',
            inventory: product.inventory,
        };
    }
    async processReturn(req, id, processReturnDto) {
        const userId = req.user._id.toString();
        const product = await this.inventoryService.processReturn(id, userId, processReturnDto.quantity, processReturnDto.note);
        return {
            message: 'مرجوعی با موفقیت ثبت شد',
            inventory: product.inventory,
        };
    }
    async setLowStockThreshold(req, id, dto) {
        const userId = req.user._id.toString();
        const result = await this.lowStockAlertService.setThreshold(id, userId, dto.threshold);
        return {
            message: 'آستانه موجودی کم با موفقیت تنظیم شد',
            threshold: dto.threshold,
            alertSent: result.alertSent,
            alertCleared: result.alertCleared,
        };
    }
    async getLowStockAlertStatus(req, id) {
        const userId = req.user._id.toString();
        const inventoryStatus = await this.inventoryService.getInventoryStatus(id, userId);
        const alertActive = await this.lowStockAlertService.isAlertActive(id);
        return {
            productId: id,
            alertActive,
            inventoryStatus,
        };
    }
    async getProductsAtTimestamp(req, contentId, t) {
        if (!t || isNaN(parseFloat(t))) {
            throw new common_1.BadRequestException('پارامتر t (زمان در ثانیه) الزامی است');
        }
        const userId = req.user._id.toString();
        const products = await this.productsService.getProductsAtTimestamp(contentId, userId, parseFloat(t));
        return { contentId, timestamp: parseFloat(t), products };
    }
    async getProductHotspots(req, contentId) {
        const userId = req.user._id.toString();
        const hotspots = await this.productsService.getProductHotspots(contentId, userId);
        return { contentId, hotspots };
    }
};
exports.ProductsController = ProductsController;
tslib_1.__decorate([
    (0, common_1.Post)(),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, create_product_dto_1.CreateProductDto]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "create", null);
tslib_1.__decorate([
    (0, common_1.Get)(),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Query)('page', new common_1.DefaultValuePipe(1), common_1.ParseIntPipe)),
    tslib_1.__param(2, (0, common_1.Query)('limit', new common_1.DefaultValuePipe(20), common_1.ParseIntPipe)),
    tslib_1.__param(3, (0, common_1.Query)('status')),
    tslib_1.__param(4, (0, common_1.Query)('q')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Number, Number, String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "findAll", null);
tslib_1.__decorate([
    (0, common_1.Get)(':id'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "findOne", null);
tslib_1.__decorate([
    (0, common_1.Put)(':id'),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, update_product_dto_1.UpdateProductDto]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "update", null);
tslib_1.__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.NO_CONTENT),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "remove", null);
tslib_1.__decorate([
    (0, common_1.Post)(':id/link'),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, link_product_dto_1.LinkProductDto]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "linkToContent", null);
tslib_1.__decorate([
    (0, common_1.Delete)(':id/link/:contentId'),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Param)('contentId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "unlinkFromContent", null);
tslib_1.__decorate([
    (0, common_1.Get)(':id/content'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "getLinkedContent", null);
tslib_1.__decorate([
    (0, common_1.Post)(':id/images'),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('image')),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.UploadedFile)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "uploadImage", null);
tslib_1.__decorate([
    (0, common_1.Delete)(':id/images'),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Body)('imageUrl')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "deleteImage", null);
tslib_1.__decorate([
    (0, common_1.Post)(':id/variants'),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, variant_dto_1.CreateVariantDto]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "addVariant", null);
tslib_1.__decorate([
    (0, common_1.Put)(':id/variants/:variantId'),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Param)('variantId')),
    tslib_1.__param(3, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, String, variant_dto_1.UpdateVariantDto]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "updateVariant", null);
tslib_1.__decorate([
    (0, common_1.Delete)(':id/variants/:variantId'),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Param)('variantId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "removeVariant", null);
tslib_1.__decorate([
    (0, common_1.Get)(':id/variants/:variantId'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Param)('variantId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "getVariant", null);
tslib_1.__decorate([
    (0, common_1.Patch)(':id/inventory'),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, update_inventory_dto_1.UpdateInventoryDto]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "updateInventory", null);
tslib_1.__decorate([
    (0, common_1.Get)(':id/inventory'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "getInventoryStatus", null);
tslib_1.__decorate([
    (0, common_1.Patch)('/content/:contentId/products/reorder'),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('contentId')),
    tslib_1.__param(2, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, reorder_products_dto_1.ReorderProductsDto]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "reorderProducts", null);
tslib_1.__decorate([
    (0, common_1.Post)(':id/inventory/enable'),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, adjust_stock_dto_1.EnableTrackingDto]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "enableInventoryTracking", null);
tslib_1.__decorate([
    (0, common_1.Patch)(':id/inventory/adjust'),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, adjust_stock_dto_1.AdjustStockDto]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "adjustStock", null);
tslib_1.__decorate([
    (0, common_1.Patch)(':id/inventory/set'),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, adjust_stock_dto_1.SetStockDto]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "setStock", null);
tslib_1.__decorate([
    (0, common_1.Get)(':id/inventory/history'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Query)('limit', new common_1.DefaultValuePipe(50), common_1.ParseIntPipe)),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, Number]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "getInventoryHistory", null);
tslib_1.__decorate([
    (0, common_1.Post)(':id/inventory/sale'),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, adjust_stock_dto_1.ProcessSaleDto]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "processSale", null);
tslib_1.__decorate([
    (0, common_1.Post)(':id/inventory/return'),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, adjust_stock_dto_1.ProcessReturnDto]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "processReturn", null);
tslib_1.__decorate([
    (0, common_1.Patch)(':id/inventory/threshold'),
    (0, common_1.UseGuards)(csrf_guard_1.CsrfGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__param(2, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, set_low_stock_threshold_dto_1.SetLowStockThresholdDto]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "setLowStockThreshold", null);
tslib_1.__decorate([
    (0, common_1.Get)(':id/inventory/alert-status'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('id')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "getLowStockAlertStatus", null);
tslib_1.__decorate([
    (0, common_1.Get)('content/:contentId/at-timestamp'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('contentId')),
    tslib_1.__param(2, (0, common_1.Query)('t')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "getProductsAtTimestamp", null);
tslib_1.__decorate([
    (0, common_1.Get)('content/:contentId/hotspots'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Param)('contentId')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String]),
    tslib_1.__metadata("design:returntype", Promise)
], ProductsController.prototype, "getProductHotspots", null);
exports.ProductsController = ProductsController = tslib_1.__decorate([
    (0, common_1.Controller)('products'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    tslib_1.__metadata("design:paramtypes", [products_service_1.ProductsService,
        product_image_service_1.ProductImageService,
        inventory_service_1.InventoryService,
        low_stock_alert_service_1.LowStockAlertService])
], ProductsController);
//# sourceMappingURL=products.controller.js.map