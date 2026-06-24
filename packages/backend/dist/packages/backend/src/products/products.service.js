"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductsService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const product_schema_1 = require("../schemas/product.schema");
const content_schema_1 = require("../schemas/content.schema");
const product_indexing_service_1 = require("./product-indexing.service");
let ProductsService = class ProductsService {
    productModel;
    contentModel;
    productIndexingService;
    constructor(productModel, contentModel, productIndexingService) {
        this.productModel = productModel;
        this.contentModel = contentModel;
        this.productIndexingService = productIndexingService;
    }
    async create(userId, createProductDto) {
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const product = new this.productModel({
            ...createProductDto,
            userId: new mongoose_2.Types.ObjectId(userId),
            currency: createProductDto.currency || 'IRR',
            status: createProductDto.status || 'draft',
            images: createProductDto.images || [],
            tags: createProductDto.tags || [],
            variants: createProductDto.variants || [],
            linkedContent: [],
            externalLinks: createProductDto.externalLinks || [],
            purchaseLinks: createProductDto.purchaseLinks || [],
            inventory: createProductDto.inventory || {
                tracked: false,
                allowBackorder: false,
            },
            analytics: {
                views: 0,
                clicks: 0,
                conversionRate: 0,
            },
        });
        const savedProduct = await product.save();
        await this.productIndexingService.indexProduct(savedProduct);
        return savedProduct;
    }
    async findAll(userId, page = 1, limit = 20, status, q) {
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const query = { userId: new mongoose_2.Types.ObjectId(userId) };
        if (status) {
            query.status = status;
        }
        if (q && q.trim()) {
            query.name = { $regex: q.trim(), $options: 'i' };
        }
        const skip = (page - 1) * limit;
        const [products, total] = await Promise.all([
            this.productModel
                .find(query)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .exec(),
            this.productModel.countDocuments(query).exec(),
        ]);
        return {
            products,
            total,
            page,
            totalPages: Math.ceil(total / limit),
        };
    }
    async findOne(productId, userId) {
        if (!mongoose_2.Types.ObjectId.isValid(productId)) {
            throw new common_1.BadRequestException('شناسه محصول نامعتبر است');
        }
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به دسترسی به این محصول نیستید');
        }
        return product;
    }
    async update(productId, userId, updateProductDto) {
        if (!mongoose_2.Types.ObjectId.isValid(productId)) {
            throw new common_1.BadRequestException('شناسه محصول نامعتبر است');
        }
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
        }
        Object.assign(product, updateProductDto);
        const updatedProduct = await product.save();
        await this.productIndexingService.updateProductIndex(updatedProduct);
        return updatedProduct;
    }
    async remove(productId, userId) {
        if (!mongoose_2.Types.ObjectId.isValid(productId)) {
            throw new common_1.BadRequestException('شناسه محصول نامعتبر است');
        }
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به حذف این محصول نیستید');
        }
        if (product.linkedContent && product.linkedContent.length > 0) {
            await this.contentModel.updateMany({ _id: { $in: product.linkedContent } }, { $pull: { products: { productId: new mongoose_2.Types.ObjectId(productId) } } }).exec();
        }
        await this.productModel.findByIdAndDelete(productId).exec();
        await this.productIndexingService.removeProductFromIndex(productId);
    }
    async linkToContent(productId, userId, linkProductDto) {
        const { contentId, timestamp, position } = linkProductDto;
        if (!mongoose_2.Types.ObjectId.isValid(productId)) {
            throw new common_1.BadRequestException('شناسه محصول نامعتبر است');
        }
        if (!mongoose_2.Types.ObjectId.isValid(contentId)) {
            throw new common_1.BadRequestException('شناسه محتوا نامعتبر است');
        }
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
        }
        const content = await this.contentModel.findById(contentId).exec();
        if (!content) {
            throw new common_1.NotFoundException('محتوا یافت نشد');
        }
        if (content.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به ویرایش این محتوا نیستید');
        }
        if (content.products && content.products.length >= 20) {
            throw new common_1.BadRequestException('هر محتوا حداکثر می‌تواند ۲۰ محصول داشته باشد');
        }
        const existingLink = content.products?.find((p) => p.productId.toString() === productId);
        if (existingLink) {
            throw new common_1.BadRequestException('این محصول قبلاً به این محتوا متصل شده است');
        }
        const productLink = {
            productId: new mongoose_2.Types.ObjectId(productId),
        };
        if (timestamp !== undefined) {
            productLink.timestamp = timestamp;
        }
        if (position) {
            productLink.position = position;
        }
        content.products = content.products || [];
        content.products.push(productLink);
        await content.save();
        if (!product.linkedContent.some((id) => id.toString() === contentId)) {
            product.linkedContent.push(new mongoose_2.Types.ObjectId(contentId));
            await product.save();
        }
        return { product, content };
    }
    async unlinkFromContent(productId, userId, contentId) {
        if (!mongoose_2.Types.ObjectId.isValid(productId)) {
            throw new common_1.BadRequestException('شناسه محصول نامعتبر است');
        }
        if (!mongoose_2.Types.ObjectId.isValid(contentId)) {
            throw new common_1.BadRequestException('شناسه محتوا نامعتبر است');
        }
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
        }
        const content = await this.contentModel.findById(contentId).exec();
        if (!content) {
            throw new common_1.NotFoundException('محتوا یافت نشد');
        }
        if (content.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به ویرایش این محتوا نیستید');
        }
        content.products = content.products?.filter((p) => p.productId.toString() !== productId) || [];
        await content.save();
        product.linkedContent = product.linkedContent.filter((id) => id.toString() !== contentId);
        await product.save();
        return { product, content };
    }
    async getLinkedContent(productId, userId) {
        if (!mongoose_2.Types.ObjectId.isValid(productId)) {
            throw new common_1.BadRequestException('شناسه محصول نامعتبر است');
        }
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به دسترسی به این محصول نیستید');
        }
        const content = await this.contentModel
            .find({ _id: { $in: product.linkedContent } })
            .exec();
        return content;
    }
    async addProductImage(productId, userId, imageUrl) {
        if (!mongoose_2.Types.ObjectId.isValid(productId)) {
            throw new common_1.BadRequestException('شناسه محصول نامعتبر است');
        }
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
        }
        product.images.push(imageUrl);
        return product.save();
    }
    async removeProductImage(productId, userId, imageUrl) {
        if (!mongoose_2.Types.ObjectId.isValid(productId)) {
            throw new common_1.BadRequestException('شناسه محصول نامعتبر است');
        }
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
        }
        product.images = product.images.filter((url) => url !== imageUrl);
        return product.save();
    }
    async addVariant(productId, userId, createVariantDto) {
        if (!mongoose_2.Types.ObjectId.isValid(productId)) {
            throw new common_1.BadRequestException('شناسه محصول نامعتبر است');
        }
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
        }
        const variantId = new mongoose_2.Types.ObjectId().toString();
        const variant = {
            id: variantId,
            name: createVariantDto.name,
            options: new Map(Object.entries(createVariantDto.options)),
            price: createVariantDto.price,
            sku: createVariantDto.sku,
            inventory: createVariantDto.inventory,
            image: createVariantDto.image,
        };
        product.variants.push(variant);
        return product.save();
    }
    async updateVariant(productId, userId, variantId, updateVariantDto) {
        if (!mongoose_2.Types.ObjectId.isValid(productId)) {
            throw new common_1.BadRequestException('شناسه محصول نامعتبر است');
        }
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
        }
        const variantIndex = product.variants.findIndex((v) => v.id === variantId);
        if (variantIndex === -1) {
            throw new common_1.NotFoundException('نوع محصول یافت نشد');
        }
        const variant = product.variants[variantIndex];
        if (updateVariantDto.name !== undefined) {
            variant.name = updateVariantDto.name;
        }
        if (updateVariantDto.options !== undefined) {
            variant.options = new Map(Object.entries(updateVariantDto.options));
        }
        if (updateVariantDto.price !== undefined) {
            variant.price = updateVariantDto.price;
        }
        if (updateVariantDto.sku !== undefined) {
            variant.sku = updateVariantDto.sku;
        }
        if (updateVariantDto.inventory !== undefined) {
            variant.inventory = updateVariantDto.inventory;
        }
        if (updateVariantDto.image !== undefined) {
            variant.image = updateVariantDto.image;
        }
        product.variants[variantIndex] = variant;
        return product.save();
    }
    async removeVariant(productId, userId, variantId) {
        if (!mongoose_2.Types.ObjectId.isValid(productId)) {
            throw new common_1.BadRequestException('شناسه محصول نامعتبر است');
        }
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
        }
        const variantIndex = product.variants.findIndex((v) => v.id === variantId);
        if (variantIndex === -1) {
            throw new common_1.NotFoundException('نوع محصول یافت نشد');
        }
        product.variants.splice(variantIndex, 1);
        return product.save();
    }
    async getVariant(productId, userId, variantId) {
        if (!mongoose_2.Types.ObjectId.isValid(productId)) {
            throw new common_1.BadRequestException('شناسه محصول نامعتبر است');
        }
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به دسترسی به این محصول نیستید');
        }
        const variant = product.variants.find((v) => v.id === variantId);
        if (!variant) {
            throw new common_1.NotFoundException('نوع محصول یافت نشد');
        }
        return variant;
    }
    async updateInventory(productId, userId, updateInventoryDto) {
        if (!mongoose_2.Types.ObjectId.isValid(productId)) {
            throw new common_1.BadRequestException('شناسه محصول نامعتبر است');
        }
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
        }
        if (updateInventoryDto.tracked && updateInventoryDto.quantity === undefined) {
            throw new common_1.BadRequestException('هنگام فعال بودن ردیابی موجودی، مقدار موجودی الزامی است');
        }
        product.inventory = {
            tracked: updateInventoryDto.tracked,
            quantity: updateInventoryDto.quantity,
            lowStockThreshold: updateInventoryDto.lowStockThreshold,
            allowBackorder: updateInventoryDto.allowBackorder,
        };
        return product.save();
    }
    async getInventoryStatus(productId, userId) {
        if (!mongoose_2.Types.ObjectId.isValid(productId)) {
            throw new common_1.BadRequestException('شناسه محصول نامعتبر است');
        }
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به دسترسی به این محصول نیستید');
        }
        const { tracked, quantity, lowStockThreshold, allowBackorder } = product.inventory;
        let inStock = true;
        let lowStock = false;
        if (tracked) {
            const qty = quantity ?? 0;
            inStock = qty > 0 || allowBackorder;
            lowStock =
                lowStockThreshold !== undefined && qty <= lowStockThreshold && qty > 0;
        }
        return {
            tracked,
            quantity,
            lowStockThreshold,
            allowBackorder,
            inStock,
            lowStock,
        };
    }
    async getProductsAtTimestamp(contentId, userId, timestampSeconds) {
        if (!mongoose_2.Types.ObjectId.isValid(contentId)) {
            throw new common_1.BadRequestException('شناسه محتوا نامعتبر است');
        }
        const content = await this.contentModel.findById(contentId).exec();
        if (!content) {
            throw new common_1.NotFoundException('محتوا یافت نشد');
        }
        if (content.type !== 'video') {
            throw new common_1.BadRequestException('این محتوا ویدیو نیست');
        }
        const TOLERANCE_SECONDS = 2;
        const matching = content.products.filter((p) => p.timestamp !== undefined &&
            Math.abs(p.timestamp - timestampSeconds) <= TOLERANCE_SECONDS);
        return matching.map((p) => ({
            productId: p.productId.toString(),
            timestamp: p.timestamp,
        }));
    }
    async getProductHotspots(contentId, userId) {
        if (!mongoose_2.Types.ObjectId.isValid(contentId)) {
            throw new common_1.BadRequestException('شناسه محتوا نامعتبر است');
        }
        const content = await this.contentModel.findById(contentId).exec();
        if (!content) {
            throw new common_1.NotFoundException('محتوا یافت نشد');
        }
        if (content.type !== 'image') {
            throw new common_1.BadRequestException('این محتوا تصویر نیست');
        }
        const hotspots = content.products.filter((p) => p.position && p.position.x !== undefined && p.position.y !== undefined);
        return hotspots.map((p) => ({
            productId: p.productId.toString(),
            position: p.position,
        }));
    }
    async reorderProducts(contentId, userId, productIds) {
        if (!mongoose_2.Types.ObjectId.isValid(contentId)) {
            throw new common_1.BadRequestException('شناسه محتوا نامعتبر است');
        }
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
        for (const productId of productIds) {
            if (!mongoose_2.Types.ObjectId.isValid(productId)) {
                throw new common_1.BadRequestException(`شناسه محصول نامعتبر است: ${productId}`);
            }
        }
        const content = await this.contentModel.findById(contentId).exec();
        if (!content) {
            throw new common_1.NotFoundException('محتوا یافت نشد');
        }
        if (content.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به ویرایش این محتوا نیستید');
        }
        const uniqueProductIds = new Set(productIds);
        if (uniqueProductIds.size !== productIds.length) {
            throw new common_1.BadRequestException('شناسه‌های محصول نباید تکراری باشند');
        }
        const existingProductIds = new Set(content.products.map((p) => p.productId.toString()));
        for (const productId of productIds) {
            if (!existingProductIds.has(productId)) {
                throw new common_1.BadRequestException(`محصول با شناسه ${productId} در این محتوا وجود ندارد`);
            }
        }
        if (productIds.length !== content.products.length) {
            throw new common_1.BadRequestException('باید همه محصولات موجود در محتوا را در درخواست قرار دهید');
        }
        const productMap = new Map(content.products.map((p) => [p.productId.toString(), p]));
        content.products = productIds.map((productId) => {
            const existingProduct = productMap.get(productId);
            return {
                productId: new mongoose_2.Types.ObjectId(productId),
                timestamp: existingProduct?.timestamp,
                position: existingProduct?.position,
            };
        });
        return content.save();
    }
};
exports.ProductsService = ProductsService;
exports.ProductsService = ProductsService = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(product_schema_1.Product.name)),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(content_schema_1.Content.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        product_indexing_service_1.ProductIndexingService])
], ProductsService);
//# sourceMappingURL=products.service.js.map