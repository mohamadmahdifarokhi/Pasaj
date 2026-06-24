import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { RedisService } from '../redis/redis.service';
import { NotificationService } from '../notifications/notification.service';
import { Product, ProductDocument } from '../schemas/product.schema';

/**
 * Redis key pattern for tracking low stock alert state.
 * When a key exists, it means an alert has already been sent for that product.
 * The key is removed when stock is replenished above the threshold.
 */
export const LOW_STOCK_ALERT_KEY = (productId: string) =>
  `low_stock_alert:${productId}`;

/**
 * Low Stock Alert Service
 *
 * Monitors inventory levels and sends alerts when stock falls below
 * the configured threshold. Ensures alerts are sent only once per
 * low-stock event (until the product is replenished).
 *
 * Requirements: 5.1 (inventory tracking, low stock threshold alerts)
 */
@Injectable()
export class LowStockAlertService {
  private readonly logger = new Logger(LowStockAlertService.name);

  constructor(
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    private readonly redisService: RedisService,
    private readonly notificationService: NotificationService,
  ) {}

  /**
   * Check inventory level after a stock change and trigger alert if needed.
   *
   * This method should be called after any inventory modification (adjustStock,
   * setStock, processSale, etc.) to evaluate whether a low stock alert should
   * be sent or cleared.
   *
   * Logic:
   * - If stock is at or below the threshold AND alert hasn't been sent yet → send alert
   * - If stock is above the threshold AND alert was previously sent → clear alert flag
   *
   * @param productId - The product ID to check
   * @param userId - The owner's user ID (for notification delivery)
   * @param currentQuantity - The current stock quantity after the change
   * @param lowStockThreshold - The configured low stock threshold (undefined = no alert)
   * @param productName - The product name for the notification message
   */
  async checkAndAlert(
    productId: string,
    userId: string,
    currentQuantity: number,
    lowStockThreshold: number | undefined,
    productName: string,
  ): Promise<{ alertSent: boolean; alertCleared: boolean }> {
    // No threshold configured — nothing to do
    if (lowStockThreshold === undefined || lowStockThreshold === null) {
      return { alertSent: false, alertCleared: false };
    }

    const alertKey = LOW_STOCK_ALERT_KEY(productId);
    const isLowStock = currentQuantity <= lowStockThreshold && currentQuantity >= 0;

    if (isLowStock) {
      // Check if alert was already sent
      const alreadySent = await this.redisService.exists(alertKey);

      if (!alreadySent) {
        // Send alert and mark as sent
        await this.sendLowStockAlert(userId, productId, productName, currentQuantity, lowStockThreshold);
        await this.redisService.set(alertKey, JSON.stringify({
          sentAt: new Date().toISOString(),
          quantity: currentQuantity,
          threshold: lowStockThreshold,
        }));

        this.logger.log(
          `Low stock alert sent for product ${productId} (quantity: ${currentQuantity}, threshold: ${lowStockThreshold})`,
        );

        return { alertSent: true, alertCleared: false };
      }

      // Alert already sent, don't send again
      return { alertSent: false, alertCleared: false };
    } else {
      // Stock is above threshold — clear the alert flag if it was set
      const wasAlerted = await this.redisService.exists(alertKey);

      if (wasAlerted) {
        await this.redisService.del(alertKey);

        this.logger.log(
          `Low stock alert cleared for product ${productId} (quantity: ${currentQuantity}, threshold: ${lowStockThreshold})`,
        );

        return { alertSent: false, alertCleared: true };
      }

      return { alertSent: false, alertCleared: false };
    }
  }

  /**
   * Set or update the low stock threshold for a product.
   * After updating, re-evaluates whether an alert should be sent.
   *
   * @param productId - The product ID
   * @param userId - The owner's user ID
   * @param threshold - The new threshold value (undefined to disable)
   */
  async setThreshold(
    productId: string,
    userId: string,
    threshold: number | undefined,
  ): Promise<{ alertSent: boolean; alertCleared: boolean }> {
    const product = await this.productModel.findById(productId).exec();
    if (!product) {
      return { alertSent: false, alertCleared: false };
    }

    // Update the threshold on the product
    product.inventory.lowStockThreshold = threshold;
    await product.save();

    // If threshold is removed, clear any existing alert
    if (threshold === undefined || threshold === null) {
      const alertKey = LOW_STOCK_ALERT_KEY(productId);
      await this.redisService.del(alertKey);
      return { alertSent: false, alertCleared: true };
    }

    // Re-evaluate with the new threshold
    const currentQuantity = product.inventory.quantity ?? 0;
    return this.checkAndAlert(
      productId,
      userId,
      currentQuantity,
      threshold,
      product.name,
    );
  }

  /**
   * Get the current alert state for a product.
   *
   * @param productId - The product ID
   * @returns Whether an alert is currently active (sent but not cleared)
   */
  async isAlertActive(productId: string): Promise<boolean> {
    const alertKey = LOW_STOCK_ALERT_KEY(productId);
    return this.redisService.exists(alertKey);
  }

  /**
   * Send the low stock notification via the notification service.
   */
  private async sendLowStockAlert(
    userId: string,
    productId: string,
    productName: string,
    currentQuantity: number,
    threshold: number,
  ): Promise<void> {
    await this.notificationService.sendNotification({
      userId,
      type: 'low_stock_alert' as any,
      title: 'هشدار موجودی کم',
      message: `موجودی محصول "${productName}" به ${currentQuantity} عدد رسیده است (آستانه: ${threshold}).`,
      data: {
        productId,
        productName,
        currentQuantity,
        threshold,
        timestamp: new Date().toISOString(),
      },
    });
  }
}
