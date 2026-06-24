import { Document, Schema as MongooseSchema } from 'mongoose';
export declare class PushSubscription {
    userId: MongooseSchema.Types.ObjectId;
    endpoint: string;
    keys: {
        p256dh: string;
        auth: string;
    };
    active: boolean;
    userAgent?: string;
    lastUsed?: Date;
    createdAt?: Date;
    updatedAt?: Date;
}
export type PushSubscriptionDocument = PushSubscription & Document;
export declare const PushSubscriptionSchema: MongooseSchema<PushSubscription, import("mongoose").Model<PushSubscription, any, any, any, Document<unknown, any, PushSubscription, any, {}> & PushSubscription & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, PushSubscription, Document<unknown, {}, import("mongoose").FlatRecord<PushSubscription>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<PushSubscription> & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=push-subscription.schema.d.ts.map