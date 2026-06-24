import { Document, Types } from 'mongoose';
export type InventoryChangeDocument = InventoryChange & Document;
export type InventoryChangeReason = 'manual_adjustment' | 'sale' | 'return' | 'restock' | 'correction' | 'initial';
export declare class InventoryChange {
    productId: Types.ObjectId;
    userId: Types.ObjectId;
    delta: number;
    previousQuantity: number;
    newQuantity: number;
    reason: InventoryChangeReason;
    note?: string;
}
export declare const InventoryChangeSchema: import("mongoose").Schema<InventoryChange, import("mongoose").Model<InventoryChange, any, any, any, Document<unknown, any, InventoryChange, any, {}> & InventoryChange & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, InventoryChange, Document<unknown, {}, import("mongoose").FlatRecord<InventoryChange>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<InventoryChange> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=inventory-change.schema.d.ts.map