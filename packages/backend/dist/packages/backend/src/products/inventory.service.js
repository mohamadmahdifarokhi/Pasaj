"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InventoryService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const product_schema_1 = require("../schemas/product.schema");
const inventory_change_schema_1 = require("../schemas/inventory-change.schema");
const low_stock_alert_service_1 = require("./low-stock-alert.service");
let InventoryService = class InventoryService {
    productModel;
    inventoryChangeModel;
    lowStockAlertService;
    constructor(productModel, inventoryChangeModel, lowStockAlertService) {
        this.productModel = productModel;
        this.inventoryChangeModel = inventoryChangeModel;
        this.lowStockAlertService = lowStockAlertService;
    }
    async adjustStock(productId, userId, options) {
        this.validateIds(productId, userId);
        const { delta, reason = 'manual_adjustment', note } = options;
        if (delta === 0) {
            throw new common_1.BadRequestException('تغییر موجودی نمی‌تواند صفر باشد');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
        }
        if (!product.inventory.tracked) {
            throw new common_1.BadRequestException('ردیابی موجودی برای این محصول فعال نیست');
        }
        const previousQuantity = product.inventory.quantity ?? 0;
        const newQuantity = previousQuantity + delta;
        if (newQuantity < 0 && !product.inventory.allowBackorder) {
            throw new common_1.BadRequestException(`موجودی کافی نیست. موجودی فعلی: ${previousQuantity}، تغییر درخواستی: ${delta}`);
        }
        const finalQuantity = Math.max(0, newQuantity);
        product.inventory.quantity = finalQuantity;
        const updatedProduct = await product.save();
        await this.inventoryChangeModel.create({
            productId: new mongoose_2.Types.ObjectId(productId),
            userId: new mongoose_2.Types.ObjectId(userId),
            delta,
            previousQuantity,
            newQuantity: finalQuantity,
            reason,
            note,
        });
        await this.lowStockAlertService.checkAndAlert(productId, userId, finalQuantity, product.inventory.lowStockThreshold, product.name);
        return updatedProduct;
    }
    async setStock(productId, userId, options) {
        this.validateIds(productId, userId);
        const { quantity, reason = 'manual_adjustment', note } = options;
        if (quantity < 0) {
            throw new common_1.BadRequestException('موجودی نمی‌تواند منفی باشد');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
        }
        if (!product.inventory.tracked) {
            throw new common_1.BadRequestException('ردیابی موجودی برای این محصول فعال نیست');
        }
        const previousQuantity = product.inventory.quantity ?? 0;
        const delta = quantity - previousQuantity;
        product.inventory.quantity = quantity;
        const updatedProduct = await product.save();
        if (delta !== 0) {
            await this.inventoryChangeModel.create({
                productId: new mongoose_2.Types.ObjectId(productId),
                userId: new mongoose_2.Types.ObjectId(userId),
                delta,
                previousQuantity,
                newQuantity: quantity,
                reason,
                note,
            });
        }
        await this.lowStockAlertService.checkAndAlert(productId, userId, quantity, product.inventory.lowStockThreshold, product.name);
        return updatedProduct;
    }
    async getInventoryHistory(productId, userId, limit = 50) {
        this.validateIds(productId, userId);
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به دسترسی به این محصول نیستید');
        }
        return this.inventoryChangeModel
            .find({ productId: new mongoose_2.Types.ObjectId(productId) })
            .sort({ createdAt: -1 })
            .limit(limit)
            .exec();
    }
    async getInventoryStatus(productId, userId) {
        this.validateIds(productId, userId);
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
    async processSale(productId, userId, quantitySold, note) {
        this.validateIds(productId, userId);
        if (quantitySold <= 0) {
            throw new common_1.BadRequestException('تعداد فروش باید بیشتر از صفر باشد');
        }
        if (!Number.isInteger(quantitySold)) {
            throw new common_1.BadRequestException('تعداد فروش باید عدد صحیح باشد');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
        }
        if (!product.inventory.tracked) {
            throw new common_1.BadRequestException('ردیابی موجودی برای این محصول فعال نیست');
        }
        const previousQuantity = product.inventory.quantity ?? 0;
        const newQuantity = previousQuantity - quantitySold;
        if (newQuantity < 0 && !product.inventory.allowBackorder) {
            throw new common_1.BadRequestException(`موجودی کافی نیست. موجودی فعلی: ${previousQuantity}، تعداد درخواستی: ${quantitySold}`);
        }
        const finalQuantity = Math.max(0, newQuantity);
        product.inventory.quantity = finalQuantity;
        const updatedProduct = await product.save();
        await this.inventoryChangeModel.create({
            productId: new mongoose_2.Types.ObjectId(productId),
            userId: new mongoose_2.Types.ObjectId(userId),
            delta: -quantitySold,
            previousQuantity,
            newQuantity: finalQuantity,
            reason: 'sale',
            note: note || `فروش ${quantitySold} عدد`,
        });
        await this.lowStockAlertService.checkAndAlert(productId, userId, finalQuantity, product.inventory.lowStockThreshold, product.name);
        return updatedProduct;
    }
    async processReturn(productId, userId, quantityReturned, note) {
        this.validateIds(productId, userId);
        if (quantityReturned <= 0) {
            throw new common_1.BadRequestException('تعداد مرجوعی باید بیشتر از صفر باشد');
        }
        if (!Number.isInteger(quantityReturned)) {
            throw new common_1.BadRequestException('تعداد مرجوعی باید عدد صحیح باشد');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
        }
        if (!product.inventory.tracked) {
            throw new common_1.BadRequestException('ردیابی موجودی برای این محصول فعال نیست');
        }
        const previousQuantity = product.inventory.quantity ?? 0;
        const newQuantity = previousQuantity + quantityReturned;
        product.inventory.quantity = newQuantity;
        const updatedProduct = await product.save();
        await this.inventoryChangeModel.create({
            productId: new mongoose_2.Types.ObjectId(productId),
            userId: new mongoose_2.Types.ObjectId(userId),
            delta: quantityReturned,
            previousQuantity,
            newQuantity,
            reason: 'return',
            note: note || `مرجوعی ${quantityReturned} عدد`,
        });
        await this.lowStockAlertService.checkAndAlert(productId, userId, newQuantity, product.inventory.lowStockThreshold, product.name);
        return updatedProduct;
    }
    async enableTracking(productId, userId, initialQuantity, lowStockThreshold) {
        this.validateIds(productId, userId);
        if (initialQuantity < 0) {
            throw new common_1.BadRequestException('موجودی اولیه نمی‌تواند منفی باشد');
        }
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            throw new common_1.NotFoundException('محصول یافت نشد');
        }
        if (product.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
        }
        const previousQuantity = product.inventory.quantity ?? 0;
        product.inventory.tracked = true;
        product.inventory.quantity = initialQuantity;
        if (lowStockThreshold !== undefined) {
            product.inventory.lowStockThreshold = lowStockThreshold;
        }
        const updatedProduct = await product.save();
        await this.inventoryChangeModel.create({
            productId: new mongoose_2.Types.ObjectId(productId),
            userId: new mongoose_2.Types.ObjectId(userId),
            delta: initialQuantity - previousQuantity,
            previousQuantity,
            newQuantity: initialQuantity,
            reason: 'initial',
            note: 'ردیابی موجودی فعال شد',
        });
        await this.lowStockAlertService.checkAndAlert(productId, userId, initialQuantity, product.inventory.lowStockThreshold, product.name);
        return updatedProduct;
    }
    validateIds(productId, userId) {
        if (!mongoose_2.Types.ObjectId.isValid(productId)) {
            throw new common_1.BadRequestException('شناسه محصول نامعتبر است');
        }
        if (!mongoose_2.Types.ObjectId.isValid(userId)) {
            throw new common_1.BadRequestException('شناسه کاربر نامعتبر است');
        }
    }
};
exports.InventoryService = InventoryService;
exports.InventoryService = InventoryService = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(product_schema_1.Product.name)),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(inventory_change_schema_1.InventoryChange.name)),
    tslib_1.__param(2, (0, common_1.Inject)((0, common_1.forwardRef)(() => low_stock_alert_service_1.LowStockAlertService))),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        low_stock_alert_service_1.LowStockAlertService])
], InventoryService);
//# sourceMappingURL=inventory.service.js.map