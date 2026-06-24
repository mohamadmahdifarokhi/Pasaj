import { Model } from 'mongoose';
import { ProductDocument } from '../schemas/product.schema';
import { InventoryChangeDocument, InventoryChangeReason } from '../schemas/inventory-change.schema';
import { LowStockAlertService } from './low-stock-alert.service';
export interface AdjustStockOptions {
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
export declare class InventoryService {
    private productModel;
    private inventoryChangeModel;
    private readonly lowStockAlertService;
    constructor(productModel: Model<ProductDocument>, inventoryChangeModel: Model<InventoryChangeDocument>, lowStockAlertService: LowStockAlertService);
    adjustStock(productId: string, userId: string, options: AdjustStockOptions): Promise<ProductDocument>;
    setStock(productId: string, userId: string, options: SetStockOptions): Promise<ProductDocument>;
    getInventoryHistory(productId: string, userId: string, limit?: number): Promise<InventoryChangeDocument[]>;
    getInventoryStatus(productId: string, userId: string): Promise<InventoryStatus>;
    processSale(productId: string, userId: string, quantitySold: number, note?: string): Promise<ProductDocument>;
    processReturn(productId: string, userId: string, quantityReturned: number, note?: string): Promise<ProductDocument>;
    enableTracking(productId: string, userId: string, initialQuantity: number, lowStockThreshold?: number): Promise<ProductDocument>;
    private validateIds;
}
//# sourceMappingURL=inventory.service.d.ts.map