import {
  Injectable,
  Inject,
  forwardRef,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Product, ProductDocument } from '../schemas/product.schema';
import {
  InventoryChange,
  InventoryChangeDocument,
  InventoryChangeReason,
} from '../schemas/inventory-change.schema';
import { LowStockAlertService } from './low-stock-alert.service';

export interface AdjustStockOptions {
  /** Positive to add stock, negative to remove stock. */
  delta: number;
  reason?: InventoryChangeReason;
  note?: string;
}

export interface SetStockOptions {
  quantity: number;
  reason?: InventoryChangeReason;
  note?: string;
}

export interface InventoryStatus {
  tracked: boolean;
  quantity?: number;
  lowStockThreshold?: number;
  allowBackorder: boolean;
  inStock: boolean;
  lowStock: boolean;
}

@Injectable()
export class InventoryService {
  constructor(
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(InventoryChange.name)
    private inventoryChangeModel: Model<InventoryChangeDocument>,
    @Inject(forwardRef(() => LowStockAlertService))
    private readonly lowStockAlertService: LowStockAlertService,
  ) {}

  /**
   * Adjust stock quantity by a delta value.
   * Prevents inventory from going negative (unless allowBackorder is true).
   * Records the change in the inventory change log.
   *
   * Requirements: 5.1 (inventory tracking, prevent negative inventory)
   */
  async adjustStock(
    productId: string,
    userId: string,
    options: AdjustStockOptions,
  ): Promise<ProductDocument> {
    this.validateIds(productId, userId);

    const { delta, reason = 'manual_adjustment', note } = options;

    if (delta === 0) {
      throw new BadRequestException('تغییر موجودی نمی‌تواند صفر باشد');
    }

    const product = await this.productModel.findById(productId).exec();
    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
    }

    if (!product.inventory.tracked) {
      throw new BadRequestException(
        'ردیابی موجودی برای این محصول فعال نیست',
      );
    }

    const previousQuantity = product.inventory.quantity ?? 0;
    const newQuantity = previousQuantity + delta;

    // Prevent negative inventory unless backorder is allowed
    if (newQuantity < 0 && !product.inventory.allowBackorder) {
      throw new BadRequestException(
        `موجودی کافی نیست. موجودی فعلی: ${previousQuantity}، تغییر درخواستی: ${delta}`,
      );
    }

    // Clamp to 0 if backorder is allowed but we still don't want negative stored values
    const finalQuantity = Math.max(0, newQuantity);

    // Update product inventory
    product.inventory.quantity = finalQuantity;
    const updatedProduct = await product.save();

    // Record the inventory change
    await this.inventoryChangeModel.create({
      productId: new Types.ObjectId(productId),
      userId: new Types.ObjectId(userId),
      delta,
      previousQuantity,
      newQuantity: finalQuantity,
      reason,
      note,
    });

    // Check low stock alert
    await this.lowStockAlertService.checkAndAlert(
      productId,
      userId,
      finalQuantity,
      product.inventory.lowStockThreshold,
      product.name,
    );

    return updatedProduct;
  }

  /**
   * Set stock to an absolute quantity.
   * Records the change in the inventory change log.
   *
   * Requirements: 5.1 (inventory tracking)
   */
  async setStock(
    productId: string,
    userId: string,
    options: SetStockOptions,
  ): Promise<ProductDocument> {
    this.validateIds(productId, userId);

    const { quantity, reason = 'manual_adjustment', note } = options;

    if (quantity < 0) {
      throw new BadRequestException('موجودی نمی‌تواند منفی باشد');
    }

    const product = await this.productModel.findById(productId).exec();
    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
    }

    if (!product.inventory.tracked) {
      throw new BadRequestException(
        'ردیابی موجودی برای این محصول فعال نیست',
      );
    }

    const previousQuantity = product.inventory.quantity ?? 0;
    const delta = quantity - previousQuantity;

    // Update product inventory
    product.inventory.quantity = quantity;
    const updatedProduct = await product.save();

    // Record the inventory change (only if there's an actual change)
    if (delta !== 0) {
      await this.inventoryChangeModel.create({
        productId: new Types.ObjectId(productId),
        userId: new Types.ObjectId(userId),
        delta,
        previousQuantity,
        newQuantity: quantity,
        reason,
        note,
      });
    }

    // Check low stock alert
    await this.lowStockAlertService.checkAndAlert(
      productId,
      userId,
      quantity,
      product.inventory.lowStockThreshold,
      product.name,
    );

    return updatedProduct;
  }

  /**
   * Get inventory change history for a product.
   *
   * Requirements: 5.1 (track inventory changes)
   */
  async getInventoryHistory(
    productId: string,
    userId: string,
    limit: number = 50,
  ): Promise<InventoryChangeDocument[]> {
    this.validateIds(productId, userId);

    const product = await this.productModel.findById(productId).exec();
    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به دسترسی به این محصول نیستید');
    }

    return this.inventoryChangeModel
      .find({ productId: new Types.ObjectId(productId) })
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();
  }

  /**
   * Get current inventory status for a product.
   *
   * Requirements: 5.1 (inventory tracking, low stock threshold)
   */
  async getInventoryStatus(
    productId: string,
    userId: string,
  ): Promise<InventoryStatus> {
    this.validateIds(productId, userId);

    const product = await this.productModel.findById(productId).exec();
    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به دسترسی به این محصول نیستید');
    }

    const { tracked, quantity, lowStockThreshold, allowBackorder } =
      product.inventory;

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

  /**
   * Process a sale by decreasing inventory for the given quantity.
   * Prevents the sale if insufficient stock (unless allowBackorder is true).
   * Records the change with reason 'sale'.
   *
   * Requirements: 5.1 (track inventory changes on sales, prevent negative inventory)
   */
  async processSale(
    productId: string,
    userId: string,
    quantitySold: number,
    note?: string,
  ): Promise<ProductDocument> {
    this.validateIds(productId, userId);

    if (quantitySold <= 0) {
      throw new BadRequestException('تعداد فروش باید بیشتر از صفر باشد');
    }

    if (!Number.isInteger(quantitySold)) {
      throw new BadRequestException('تعداد فروش باید عدد صحیح باشد');
    }

    const product = await this.productModel.findById(productId).exec();
    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
    }

    if (!product.inventory.tracked) {
      throw new BadRequestException(
        'ردیابی موجودی برای این محصول فعال نیست',
      );
    }

    const previousQuantity = product.inventory.quantity ?? 0;
    const newQuantity = previousQuantity - quantitySold;

    // Prevent negative inventory unless backorder is allowed
    if (newQuantity < 0 && !product.inventory.allowBackorder) {
      throw new BadRequestException(
        `موجودی کافی نیست. موجودی فعلی: ${previousQuantity}، تعداد درخواستی: ${quantitySold}`,
      );
    }

    // Clamp to 0 if backorder is allowed
    const finalQuantity = Math.max(0, newQuantity);

    // Update product inventory
    product.inventory.quantity = finalQuantity;
    const updatedProduct = await product.save();

    // Record the inventory change with 'sale' reason
    await this.inventoryChangeModel.create({
      productId: new Types.ObjectId(productId),
      userId: new Types.ObjectId(userId),
      delta: -quantitySold,
      previousQuantity,
      newQuantity: finalQuantity,
      reason: 'sale' as InventoryChangeReason,
      note: note || `فروش ${quantitySold} عدد`,
    });

    // Check low stock alert
    await this.lowStockAlertService.checkAndAlert(
      productId,
      userId,
      finalQuantity,
      product.inventory.lowStockThreshold,
      product.name,
    );

    return updatedProduct;
  }

  /**
   * Process a return by increasing inventory for the given quantity.
   * Records the change with reason 'return'.
   *
   * Requirements: 5.1 (track inventory changes on sales/returns)
   */
  async processReturn(
    productId: string,
    userId: string,
    quantityReturned: number,
    note?: string,
  ): Promise<ProductDocument> {
    this.validateIds(productId, userId);

    if (quantityReturned <= 0) {
      throw new BadRequestException('تعداد مرجوعی باید بیشتر از صفر باشد');
    }

    if (!Number.isInteger(quantityReturned)) {
      throw new BadRequestException('تعداد مرجوعی باید عدد صحیح باشد');
    }

    const product = await this.productModel.findById(productId).exec();
    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
    }

    if (!product.inventory.tracked) {
      throw new BadRequestException(
        'ردیابی موجودی برای این محصول فعال نیست',
      );
    }

    const previousQuantity = product.inventory.quantity ?? 0;
    const newQuantity = previousQuantity + quantityReturned;

    // Update product inventory
    product.inventory.quantity = newQuantity;
    const updatedProduct = await product.save();

    // Record the inventory change with 'return' reason
    await this.inventoryChangeModel.create({
      productId: new Types.ObjectId(productId),
      userId: new Types.ObjectId(userId),
      delta: quantityReturned,
      previousQuantity,
      newQuantity,
      reason: 'return' as InventoryChangeReason,
      note: note || `مرجوعی ${quantityReturned} عدد`,
    });

    // Check low stock alert (may clear alert if stock is replenished)
    await this.lowStockAlertService.checkAndAlert(
      productId,
      userId,
      newQuantity,
      product.inventory.lowStockThreshold,
      product.name,
    );

    return updatedProduct;
  }

  /**
   * Enable inventory tracking for a product and set initial quantity.
   * Records an 'initial' change entry.
   *
   * Requirements: 5.1 (inventory tracking)
   */
  async enableTracking(
    productId: string,
    userId: string,
    initialQuantity: number,
    lowStockThreshold?: number,
  ): Promise<ProductDocument> {
    this.validateIds(productId, userId);

    if (initialQuantity < 0) {
      throw new BadRequestException('موجودی اولیه نمی‌تواند منفی باشد');
    }

    const product = await this.productModel.findById(productId).exec();
    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
    }

    const previousQuantity = product.inventory.quantity ?? 0;

    product.inventory.tracked = true;
    product.inventory.quantity = initialQuantity;
    if (lowStockThreshold !== undefined) {
      product.inventory.lowStockThreshold = lowStockThreshold;
    }

    const updatedProduct = await product.save();

    // Record the initial inventory entry
    await this.inventoryChangeModel.create({
      productId: new Types.ObjectId(productId),
      userId: new Types.ObjectId(userId),
      delta: initialQuantity - previousQuantity,
      previousQuantity,
      newQuantity: initialQuantity,
      reason: 'initial' as InventoryChangeReason,
      note: 'ردیابی موجودی فعال شد',
    });

    // Check low stock alert for the initial quantity
    await this.lowStockAlertService.checkAndAlert(
      productId,
      userId,
      initialQuantity,
      product.inventory.lowStockThreshold,
      product.name,
    );

    return updatedProduct;
  }

  // ─── Private helpers ────────────────────────────────────────────────────────

  private validateIds(productId: string, userId: string): void {
    if (!Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('شناسه محصول نامعتبر است');
    }
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }
  }
}
