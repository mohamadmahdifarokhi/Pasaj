import { Document, Types } from 'mongoose';
export type WalletDocument = Wallet & Document;
export declare class Wallet {
    userId: Types.ObjectId;
    balance: number;
    totalCharged: number;
    totalTopUp: number;
    createdAt?: Date;
    updatedAt?: Date;
}
export declare const WalletSchema: import("mongoose").Schema<Wallet, import("mongoose").Model<Wallet, any, any, any, Document<unknown, any, Wallet, any, {}> & Wallet & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Wallet, Document<unknown, {}, import("mongoose").FlatRecord<Wallet>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<Wallet> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export type WalletTransactionDocument = WalletTransaction & Document;
export declare class WalletTransaction {
    userId: Types.ObjectId;
    type: 'charge' | 'topup' | 'refund';
    amount: number;
    balanceAfter: number;
    description?: string;
    referenceId?: Types.ObjectId;
    referenceType?: 'content' | 'import_job' | 'manual';
    fileSizeBytes?: number;
    createdAt?: Date;
}
export declare const WalletTransactionSchema: import("mongoose").Schema<WalletTransaction, import("mongoose").Model<WalletTransaction, any, any, any, Document<unknown, any, WalletTransaction, any, {}> & WalletTransaction & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, WalletTransaction, Document<unknown, {}, import("mongoose").FlatRecord<WalletTransaction>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<WalletTransaction> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=wallet.schema.d.ts.map