import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { VerificationService } from './verification.service';
import { RegisterDto } from './dto/register.dto';
import { PasswordResetRequestDto } from './dto/password-reset-request.dto';
import { PasswordResetConfirmDto } from './dto/password-reset-confirm.dto';
import { InitiateVerificationDto } from './dto/initiate-verification.dto';
import { UploadVerificationScreenshotDto } from './dto/upload-verification-screenshot.dto';
import { UserDocument } from '../schemas/user.schema';
import { VerificationMethod } from '../schemas/verification-request.schema';
export declare class AuthController {
    private readonly authService;
    private readonly verificationService;
    constructor(authService: AuthService, verificationService: VerificationService);
    register(registerDto: RegisterDto): Promise<{
        id: any;
        email: string;
        username: string;
        phone: string;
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
            plan: "free" | "pro" | "enterprise";
            status: "active" | "cancelled" | "expired";
            currentPeriodEnd?: Date;
        };
        settings: {
            language: "fa" | "en";
            timezone: string;
            notifications: {
                email: boolean;
                push: boolean;
                sms: boolean;
            };
        };
        createdAt: Date;
    }>;
    login(req: Request & {
        user: UserDocument;
    }, res: Response): Promise<{
        user: {
            id: any;
            email: string;
            username: string;
            profile: {
                displayName: string;
                avatar?: string;
                bio?: string;
                website?: string;
            };
            subscription: {
                plan: "free" | "pro" | "enterprise";
                status: "active" | "cancelled" | "expired";
                currentPeriodEnd?: Date;
            };
            isAdmin: boolean;
        };
        csrfToken: string;
    }>;
    logout(req: Request, res: Response): Promise<{
        message: string;
    }>;
    logoutAll(req: Request & {
        user: UserDocument;
    }, res: Response): Promise<{
        message: string;
        deletedSessions: number;
    }>;
    refresh(req: Request, res: Response): Promise<{
        message: string;
    }>;
    getProfile(req: Request & {
        user: UserDocument;
    }): Promise<{
        id: any;
        email: string;
        username: string;
        phone: string;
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
        socialAccounts: any;
        subscription: {
            plan: "free" | "pro" | "enterprise";
            status: "active" | "cancelled" | "expired";
            currentPeriodEnd?: Date;
        };
        settings: {
            language: "fa" | "en";
            timezone: string;
            notifications: {
                email: boolean;
                push: boolean;
                sms: boolean;
            };
        };
        isAdmin: boolean;
        lastLoginAt: Date;
        createdAt: Date;
    }>;
    getNotificationPreferences(req: Request & {
        user: UserDocument;
    }): Promise<{
        email: boolean;
        push: boolean;
        sms: boolean;
    }>;
    updateNotificationPreferences(req: Request & {
        user: UserDocument;
    }, body: {
        email?: boolean;
        push?: boolean;
        sms?: boolean;
    }): Promise<{
        message: string;
        preferences: {
            email: boolean;
            push: boolean;
            sms: boolean;
        };
    }>;
    requestPasswordReset(passwordResetRequestDto: PasswordResetRequestDto): Promise<{
        message: string;
    }>;
    confirmPasswordReset(passwordResetConfirmDto: PasswordResetConfirmDto): Promise<{
        message: string;
    }>;
    initiateVerification(req: Request & {
        user: UserDocument;
    }, initiateVerificationDto: InitiateVerificationDto): Promise<{
        id: any;
        instagramUsername: string;
        method: VerificationMethod;
        status: import("../schemas/verification-request.schema").VerificationStatus;
        verificationCode: string;
        verificationUrl: string;
        expiresAt: Date;
        createdAt: Date;
    }>;
    initiateDmVerification(req: Request & {
        user: UserDocument;
    }, body: {
        instagramUsername: string;
    }): Promise<{
        id: any;
        instagramUsername: string;
        method: VerificationMethod;
        status: import("../schemas/verification-request.schema").VerificationStatus;
        code: string;
        verificationCode: string;
        expiresAt: Date;
        createdAt: Date;
        isExisting: boolean;
    } | {
        id: any;
        instagramUsername: string;
        method: VerificationMethod;
        status: import("../schemas/verification-request.schema").VerificationStatus;
        code: string;
        verificationCode: string;
        expiresAt: Date;
        createdAt: Date;
        isExisting?: undefined;
    }>;
    getActiveVerification(req: Request & {
        user: UserDocument;
    }): Promise<{
        verificationRequest: {
            id: any;
            instagramUsername: string;
            method: VerificationMethod;
            status: import("../schemas/verification-request.schema").VerificationStatus;
            verificationCode: string;
            verificationUrl: string;
            expiresAt: Date;
            attempts: import("../schemas/verification-request.schema").VerificationAttempt[];
            createdAt: Date;
        };
    }>;
    initiateInstagramOAuth(req: Request & {
        user: UserDocument;
    }, instagramUsername: string, res: Response): Promise<void | Response<any, Record<string, any>>>;
    instagramRedirect(): Promise<void>;
    instagramCallback(req: Request & {
        user: any;
    }, state: string, res: Response): Promise<void>;
    checkVerificationCode(req: Request & {
        user: UserDocument;
    }, body: {
        requestId: string;
        method: 'story' | 'post' | 'bio';
    }): Promise<{
        success: boolean;
        message: string;
        verified: boolean;
    }>;
    confirmDmSent(req: Request & {
        user: UserDocument;
    }, body: {
        instagramUsername: string;
        code: string;
        requestId?: string;
    }): Promise<{
        success: boolean;
        requestId: any;
        message: string;
    } | {
        success: boolean;
        message: string;
        requestId?: undefined;
    }>;
    updateUsername(req: Request & {
        user: UserDocument;
    }, body: {
        username: string;
    }): Promise<{
        success: boolean;
        username: string;
        oldUsername: any;
        message: string;
    }>;
    changeInstagramUsername(req: Request & {
        user: UserDocument;
    }, body: {
        instagramUsername: string;
    }): Promise<{
        success: boolean;
        requestId: any;
        instagramUsername: string;
        verificationCode: string;
        message: string;
    }>;
    initiateSocialVerification(req: Request & {
        user: UserDocument;
    }, body: {
        platform: string;
        identifier: string;
    }): Promise<{
        id: any;
        platform: string;
        identifier: string;
        method: VerificationMethod;
        status: import("../schemas/verification-request.schema").VerificationStatus;
        code: string;
        verificationCode: string;
        expiresAt: Date;
        createdAt: Date;
    }>;
    getSocialVerificationStatus(req: Request & {
        user: UserDocument;
    }): Promise<{
        socialAccounts: any;
        instagram: {
            username?: string;
            verified: boolean;
            verifiedAt?: Date;
        };
    }>;
    uploadVerificationScreenshot(req: Request & {
        user: UserDocument;
    }, body: UploadVerificationScreenshotDto, screenshot: Express.Multer.File): Promise<{
        success: boolean;
        message: string;
        verificationRequest: {
            id: any;
            instagramUsername: string;
            method: VerificationMethod;
            status: import("../schemas/verification-request.schema").VerificationStatus;
            screenshotUrl: string;
            createdAt: Date;
            updatedAt: Date;
        };
    }>;
}
//# sourceMappingURL=auth.controller.d.ts.map