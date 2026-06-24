import { Document, Types } from 'mongoose';
export type PaymentTransactionDocument = PaymentTransaction & Document;
export declare class PaymentTransaction {
    userId: Types.ObjectId;
    authority: string;
    amount: number;
    status: 'pending' | 'success' | 'failed';
    refId?: number;
    cardPan?: string;
    description?: string;
    createdAt?: Date;
    updatedAt?: Date;
}
export declare const PaymentTransactionSchema: import("mongoose").Schema<PaymentTransaction, import("mongoose").Model<PaymentTransaction, any, any, any, Document<unknown, any, PaymentTransaction, any, {}> & PaymentTransaction & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, PaymentTransaction, Document<unknown, {}, import("mongoose").FlatRecord<PaymentTransaction>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<PaymentTransaction> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=payment-transaction.schema.d.ts.map