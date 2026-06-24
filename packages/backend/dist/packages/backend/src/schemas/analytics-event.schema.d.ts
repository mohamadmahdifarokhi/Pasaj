import { Document, Types } from 'mongoose';
export type AnalyticsEventDocument = AnalyticsEvent & Document;
export declare class AnalyticsEvent {
    type: 'view' | 'click' | 'share' | 'save' | 'product_click';
    userId: Types.ObjectId;
    contentId?: Types.ObjectId;
    productId?: Types.ObjectId;
    metadata: {
        ipAddress: string;
        userAgent: string;
        referrer?: string;
        country?: string;
        city?: string;
        device: 'mobile' | 'tablet' | 'desktop';
        browser?: string;
        os?: string;
    };
    sessionId: string;
    timestamp: Date;
}
export declare const AnalyticsEventSchema: import("mongoose").Schema<AnalyticsEvent, import("mongoose").Model<AnalyticsEvent, any, any, any, Document<unknown, any, AnalyticsEvent, any, {}> & AnalyticsEvent & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, AnalyticsEvent, Document<unknown, {}, import("mongoose").FlatRecord<AnalyticsEvent>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<AnalyticsEvent> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=analytics-event.schema.d.ts.map