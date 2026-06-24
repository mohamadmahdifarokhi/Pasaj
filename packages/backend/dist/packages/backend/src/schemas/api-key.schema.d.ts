import { Document, Types } from 'mongoose';
export type ApiKeyDocument = ApiKey & Document;
export declare class ApiKey {
    userId: Types.ObjectId;
    keyHash: string;
    keyPrefix: string;
    name: string;
    lastUsedAt: Date | null;
    revokedAt: Date | null;
    createdAt?: Date;
    updatedAt?: Date;
}
export declare const ApiKeySchema: import("mongoose").Schema<ApiKey, import("mongoose").Model<ApiKey, any, any, any, Document<unknown, any, ApiKey, any, {}> & ApiKey & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, ApiKey, Document<unknown, {}, import("mongoose").FlatRecord<ApiKey>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<ApiKey> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=api-key.schema.d.ts.map