import { Model } from 'mongoose';
import { RedisService } from '../redis/redis.service';
import { NotificationService } from '../notifications/notification.service';
import { ProductDocument } from '../schemas/product.schema';
export declare const LOW_STOCK_ALERT_KEY: (productId: string) => string;
export declare class LowStockAlertService {
    private productModel;
    private readonly redisService;
    private readonly notificationService;
    private readonly logger;
    constructor(productModel: Model<ProductDocument>, redisService: RedisService, notificationService: NotificationService);
    checkAndAlert(productId: string, userId: string, currentQuantity: number, lowStockThreshold: number | undefined, productName: string): Promise<{
        alertSent: boolean;
        alertCleared: boolean;
    }>;
    setThreshold(productId: string, userId: string, threshold: number | undefined): Promise<{
        alertSent: boolean;
        alertCleared: boolean;
    }>;
    isAlertActive(productId: string): Promise<boolean>;
    private sendLowStockAlert;
}
//# sourceMappingURL=low-stock-alert.service.d.ts.map