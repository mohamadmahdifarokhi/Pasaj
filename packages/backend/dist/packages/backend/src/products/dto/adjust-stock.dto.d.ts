import { InventoryChangeReason } from '../../schemas/inventory-change.schema';
export declare class AdjustStockDto {
    delta: number;
    reason?: InventoryChangeReason;
    note?: string;
}
export declare class SetStockDto {
    quantity: number;
    reason?: InventoryChangeReason;
    note?: string;
}
export declare class EnableTrackingDto {
    initialQuantity: number;
    lowStockThreshold?: number;
}
export declare class ProcessSaleDto {
    quantity: number;
    note?: string;
}
export declare class ProcessReturnDto {
    quantity: number;
    note?: string;
}
//# sourceMappingURL=adjust-stock.dto.d.ts.map