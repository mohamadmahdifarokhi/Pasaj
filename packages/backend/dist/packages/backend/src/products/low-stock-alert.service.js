"use strict";
var LowStockAlertService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LowStockAlertService = exports.LOW_STOCK_ALERT_KEY = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const redis_service_1 = require("../redis/redis.service");
const notification_service_1 = require("../notifications/notification.service");
const product_schema_1 = require("../schemas/product.schema");
const LOW_STOCK_ALERT_KEY = (productId) => `low_stock_alert:${productId}`;
exports.LOW_STOCK_ALERT_KEY = LOW_STOCK_ALERT_KEY;
let LowStockAlertService = LowStockAlertService_1 = class LowStockAlertService {
    productModel;
    redisService;
    notificationService;
    logger = new common_1.Logger(LowStockAlertService_1.name);
    constructor(productModel, redisService, notificationService) {
        this.productModel = productModel;
        this.redisService = redisService;
        this.notificationService = notificationService;
    }
    async checkAndAlert(productId, userId, currentQuantity, lowStockThreshold, productName) {
        if (lowStockThreshold === undefined || lowStockThreshold === null) {
            return { alertSent: false, alertCleared: false };
        }
        const alertKey = (0, exports.LOW_STOCK_ALERT_KEY)(productId);
        const isLowStock = currentQuantity <= lowStockThreshold && currentQuantity >= 0;
        if (isLowStock) {
            const alreadySent = await this.redisService.exists(alertKey);
            if (!alreadySent) {
                await this.sendLowStockAlert(userId, productId, productName, currentQuantity, lowStockThreshold);
                await this.redisService.set(alertKey, JSON.stringify({
                    sentAt: new Date().toISOString(),
                    quantity: currentQuantity,
                    threshold: lowStockThreshold,
                }));
                this.logger.log(`Low stock alert sent for product ${productId} (quantity: ${currentQuantity}, threshold: ${lowStockThreshold})`);
                return { alertSent: true, alertCleared: false };
            }
            return { alertSent: false, alertCleared: false };
        }
        else {
            const wasAlerted = await this.redisService.exists(alertKey);
            if (wasAlerted) {
                await this.redisService.del(alertKey);
                this.logger.log(`Low stock alert cleared for product ${productId} (quantity: ${currentQuantity}, threshold: ${lowStockThreshold})`);
                return { alertSent: false, alertCleared: true };
            }
            return { alertSent: false, alertCleared: false };
        }
    }
    async setThreshold(productId, userId, threshold) {
        const product = await this.productModel.findById(productId).exec();
        if (!product) {
            return { alertSent: false, alertCleared: false };
        }
        product.inventory.lowStockThreshold = threshold;
        await product.save();
        if (threshold === undefined || threshold === null) {
            const alertKey = (0, exports.LOW_STOCK_ALERT_KEY)(productId);
            await this.redisService.del(alertKey);
            return { alertSent: false, alertCleared: true };
        }
        const currentQuantity = product.inventory.quantity ?? 0;
        return this.checkAndAlert(productId, userId, currentQuantity, threshold, product.name);
    }
    async isAlertActive(productId) {
        const alertKey = (0, exports.LOW_STOCK_ALERT_KEY)(productId);
        return this.redisService.exists(alertKey);
    }
    async sendLowStockAlert(userId, productId, productName, currentQuantity, threshold) {
        await this.notificationService.sendNotification({
            userId,
            type: 'low_stock_alert',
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
};
exports.LowStockAlertService = LowStockAlertService;
exports.LowStockAlertService = LowStockAlertService = LowStockAlertService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(product_schema_1.Product.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        redis_service_1.RedisService,
        notification_service_1.NotificationService])
], LowStockAlertService);
//# sourceMappingURL=low-stock-alert.service.js.map