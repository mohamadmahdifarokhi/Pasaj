import { Document, Types } from 'mongoose';
export type StorefrontDocument = Storefront & Document;
export declare class Storefront {
    userId: Types.ObjectId;
    slug: string;
    customDomain?: {
        domain: string;
        verified: boolean;
        sslEnabled: boolean;
        verificationToken?: string;
    };
    theme: {
        primaryColor: string;
        secondaryColor: string;
        backgroundColor: string;
        textColor: string;
        fontFamily: string;
        layout: 'grid' | 'masonry' | 'list';
        gridColumns: 2 | 3 | 4;
    };
    branding: {
        logo?: string;
        coverImage?: string;
        favicon?: string;
        customFont?: string;
        brandPrimaryColor?: string;
        brandSecondaryColor?: string;
        showPoweredBy: boolean;
    };
    seo: {
        title: string;
        description: string;
        keywords: string[];
        ogImage?: string;
    };
    socialLinks: {
        instagram?: string;
        telegram?: string;
        whatsapp?: string;
        website?: string;
    };
    settings: {
        showProductPrices: boolean;
        showViewCounts: boolean;
        enableSearch: boolean;
        enableFilters: boolean;
        contactInfo: {
            email?: string;
            phone?: string;
            address?: string;
        };
    };
    analytics: {
        totalViews: number;
        uniqueVisitors: number;
        averageSessionDuration: number;
    };
}
export declare const StorefrontSchema: import("mongoose").Schema<Storefront, import("mongoose").Model<Storefront, any, any, any, Document<unknown, any, Storefront, any, {}> & Storefront & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Storefront, Document<unknown, {}, import("mongoose").FlatRecord<Storefront>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<Storefront> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=storefront.schema.d.ts.map