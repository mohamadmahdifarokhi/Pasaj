import { Document, Types } from 'mongoose';
export type ShortLinkDocument = ShortLink & Document;
export declare class ShortLink {
    code: string;
    targetUrl: string;
    alias: string | null;
    userId: Types.ObjectId;
    clickCount: number;
    isActive: boolean;
    createdAt?: Date;
    updatedAt?: Date;
}
export declare const ShortLinkSchema: import("mongoose").Schema<ShortLink, import("mongoose").Model<ShortLink, any, any, any, Document<unknown, any, ShortLink, any, {}> & ShortLink & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, ShortLink, Document<unknown, {}, import("mongoose").FlatRecord<ShortLink>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<ShortLink> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=short-link.schema.d.ts.map