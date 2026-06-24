import { Document } from 'mongoose';
export type UserDocument = User & Document;
export declare class User {
    email: string;
    username: string;
    phone: string;
    passwordHash: string;
    profile: {
        displayName: string;
        avatar?: string;
        bio?: string;
        website?: string;
    };
    instagram: {
        username?: string;
        verified: boolean;
        verifiedAt?: Date;
    };
    subscription: {
        plan: 'free' | 'pro' | 'enterprise';
        status: 'active' | 'cancelled' | 'expired';
        currentPeriodEnd?: Date;
    };
    settings: {
        language: 'fa' | 'en';
        timezone: string;
        notifications: {
            email: boolean;
            push: boolean;
            sms: boolean;
        };
    };
    lastLoginAt?: Date;
    isAdmin?: boolean;
    passwordReset?: {
        token?: string;
        expiresAt?: Date;
    };
    socialAccounts?: {
        telegram?: {
            username: string;
            verified: boolean;
        };
        whatsapp?: {
            number: string;
            verified: boolean;
        };
        bale?: {
            number: string;
            verified: boolean;
        };
        eitaa?: {
            username: string;
            verified: boolean;
        };
    };
    createdAt?: Date;
    updatedAt?: Date;
}
export declare const UserSchema: import("mongoose").Schema<User, import("mongoose").Model<User, any, any, any, Document<unknown, any, User, any, {}> & User & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, User, Document<unknown, {}, import("mongoose").FlatRecord<User>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<User> & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=user.schema.d.ts.map