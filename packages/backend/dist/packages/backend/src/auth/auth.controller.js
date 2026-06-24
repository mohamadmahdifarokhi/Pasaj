"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const throttler_1 = require("@nestjs/throttler");
const passport_1 = require("@nestjs/passport");
const auth_service_1 = require("./auth.service");
const verification_service_1 = require("./verification.service");
const register_dto_1 = require("./dto/register.dto");
const password_reset_request_dto_1 = require("./dto/password-reset-request.dto");
const password_reset_confirm_dto_1 = require("./dto/password-reset-confirm.dto");
const initiate_verification_dto_1 = require("./dto/initiate-verification.dto");
const upload_verification_screenshot_dto_1 = require("./dto/upload-verification-screenshot.dto");
const local_auth_guard_1 = require("./guards/local-auth.guard");
const jwt_auth_guard_1 = require("./guards/jwt-auth.guard");
const csrf_guard_1 = require("./guards/csrf.guard");
const verification_request_schema_1 = require("../schemas/verification-request.schema");
const crypto = tslib_1.__importStar(require("crypto"));
let AuthController = class AuthController {
    authService;
    verificationService;
    constructor(authService, verificationService) {
        this.authService = authService;
        this.verificationService = verificationService;
    }
    async register(registerDto) {
        const user = await this.authService.register(registerDto);
        return {
            id: user._id || user.id,
            email: user.email,
            username: user.username,
            phone: user.phone,
            profile: user.profile,
            instagram: user.instagram,
            subscription: user.subscription,
            settings: user.settings,
            createdAt: user.createdAt,
        };
    }
    async login(req, res) {
        const ipAddress = req.ip || req.socket.remoteAddress || 'unknown';
        const userAgent = req.headers['user-agent'] || 'unknown';
        const result = await this.authService.login(req.user, ipAddress, userAgent);
        const csrfToken = crypto.randomBytes(32).toString('hex');
        res.cookie('access_token', result.accessToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
            maxAge: 15 * 60 * 1000,
        });
        res.cookie('refresh_token', result.refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });
        res.cookie('session_id', result.sessionId, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });
        res.cookie('csrf_token', csrfToken, {
            httpOnly: false,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });
        return {
            user: {
                id: req.user._id.toString(),
                email: req.user.email,
                username: req.user.username,
                profile: req.user.profile,
                subscription: req.user.subscription,
                isAdmin: req.user.isAdmin ?? false,
            },
            csrfToken,
        };
    }
    async logout(req, res) {
        const sessionId = req.cookies?.['session_id'];
        if (sessionId) {
            await this.authService.logout(sessionId);
        }
        res.clearCookie('access_token');
        res.clearCookie('refresh_token');
        res.clearCookie('session_id');
        res.clearCookie('csrf_token');
        return { message: 'خروج با موفقیت انجام شد' };
    }
    async logoutAll(req, res) {
        const userId = req.user._id.toString();
        const deletedCount = await this.authService.logoutAllSessions(userId);
        res.clearCookie('access_token');
        res.clearCookie('refresh_token');
        res.clearCookie('session_id');
        res.clearCookie('csrf_token');
        return {
            message: 'خروج از همه نشست‌ها با موفقیت انجام شد',
            deletedSessions: deletedCount,
        };
    }
    async refresh(req, res) {
        const refreshToken = req.cookies?.['refresh_token'];
        if (!refreshToken) {
            throw new Error('توکن تازه‌سازی یافت نشد');
        }
        const { accessToken } = await this.authService.refreshToken(refreshToken);
        res.cookie('access_token', accessToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
            maxAge: 15 * 60 * 1000,
        });
        return { message: 'توکن با موفقیت تازه‌سازی شد' };
    }
    async getProfile(req) {
        return {
            id: req.user._id.toString(),
            email: req.user.email,
            username: req.user.username,
            phone: req.user.phone,
            profile: req.user.profile,
            instagram: req.user.instagram,
            socialAccounts: req.user.socialAccounts || {},
            subscription: req.user.subscription,
            settings: req.user.settings,
            isAdmin: req.user.isAdmin ?? false,
            lastLoginAt: req.user.lastLoginAt,
            createdAt: req.user.createdAt,
        };
    }
    async getNotificationPreferences(req) {
        const userId = req.user._id.toString();
        return this.authService.getNotificationPreferences(userId);
    }
    async updateNotificationPreferences(req, body) {
        const userId = req.user._id.toString();
        const updated = await this.authService.updateNotificationPreferences(userId, body);
        return {
            message: 'تنظیمات اطلاع‌رسانی با موفقیت به‌روزرسانی شد',
            preferences: updated,
        };
    }
    async requestPasswordReset(passwordResetRequestDto) {
        await this.authService.requestPasswordReset(passwordResetRequestDto.email);
        return {
            message: 'اگر این ایمیل در سیستم ثبت شده باشد، لینک بازیابی رمز عبور برای شما ارسال خواهد شد',
        };
    }
    async confirmPasswordReset(passwordResetConfirmDto) {
        await this.authService.confirmPasswordReset(passwordResetConfirmDto.token, passwordResetConfirmDto.newPassword);
        return {
            message: 'رمز عبور با موفقیت تغییر کرد. اکنون می‌توانید با رمز عبور جدید وارد شوید',
        };
    }
    async initiateVerification(req, initiateVerificationDto) {
        const userId = req.user._id.toString();
        const verificationRequest = await this.verificationService.initiateVerification(userId, initiateVerificationDto.instagramUsername, initiateVerificationDto.method);
        return {
            id: verificationRequest._id.toString(),
            instagramUsername: verificationRequest.instagramUsername,
            method: verificationRequest.method,
            status: verificationRequest.status,
            verificationCode: verificationRequest.verificationCode,
            verificationUrl: verificationRequest.verificationUrl,
            expiresAt: verificationRequest.expiresAt,
            createdAt: verificationRequest.createdAt,
        };
    }
    async initiateDmVerification(req, body) {
        const userId = req.user._id.toString();
        const ig = (body.instagramUsername || '').replace('@', '').trim();
        if (!ig) {
            throw new common_1.BadRequestException('نام کاربری اینستاگرام الزامی است');
        }
        const existing = await this.verificationService.getActiveVerificationRequest(userId);
        if (existing && existing.instagramUsername !== ig) {
            await this.verificationService.failVerification(existing._id.toString(), 'درخواست جدید با نام کاربری متفاوت ثبت شد');
        }
        else if (existing) {
            return {
                id: existing._id.toString(),
                instagramUsername: existing.instagramUsername,
                method: existing.method,
                status: existing.status,
                code: existing.verificationCode,
                verificationCode: existing.verificationCode,
                expiresAt: existing.expiresAt,
                createdAt: existing.createdAt,
                isExisting: true,
            };
        }
        const verificationRequest = await this.verificationService.initiateVerification(userId, ig, verification_request_schema_1.VerificationMethod.MANUAL_REVIEW);
        return {
            id: verificationRequest._id.toString(),
            instagramUsername: verificationRequest.instagramUsername,
            method: verificationRequest.method,
            status: verificationRequest.status,
            code: verificationRequest.verificationCode,
            verificationCode: verificationRequest.verificationCode,
            expiresAt: verificationRequest.expiresAt,
            createdAt: verificationRequest.createdAt,
        };
    }
    async getActiveVerification(req) {
        const userId = req.user._id.toString();
        const verificationRequest = await this.verificationService.getActiveVerificationRequest(userId);
        if (!verificationRequest) {
            return { verificationRequest: null };
        }
        return {
            verificationRequest: {
                id: verificationRequest._id.toString(),
                instagramUsername: verificationRequest.instagramUsername,
                method: verificationRequest.method,
                status: verificationRequest.status,
                verificationCode: verificationRequest.verificationCode,
                verificationUrl: verificationRequest.verificationUrl,
                expiresAt: verificationRequest.expiresAt,
                attempts: verificationRequest.attempts,
                createdAt: verificationRequest.createdAt,
            },
        };
    }
    async initiateInstagramOAuth(req, instagramUsername, res) {
        if (!instagramUsername) {
            return res.status(common_1.HttpStatus.BAD_REQUEST).json({
                message: 'نام کاربری اینستاگرام الزامی است',
            });
        }
        const userId = req.user._id.toString();
        const verificationRequest = await this.verificationService.getOrCreateOAuthRequest(userId, instagramUsername);
        const state = Buffer.from(JSON.stringify({
            requestId: verificationRequest._id.toString(),
            userId,
        })).toString('base64');
        const instagramAuthUrl = `/auth/instagram/redirect?state=${state}`;
        return res.redirect(instagramAuthUrl);
    }
    async instagramRedirect() {
    }
    async instagramCallback(req, state, res) {
        try {
            const decodedState = JSON.parse(Buffer.from(state, 'base64').toString());
            const { requestId, userId } = decodedState;
            const { instagramUsername } = req.user;
            await this.verificationService.verifyViaOAuth(userId, instagramUsername, requestId);
            const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
            return res.redirect(`${frontendUrl}/verification/success?method=oauth&username=${instagramUsername}`);
        }
        catch (error) {
            const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
            const errorMessage = encodeURIComponent(error.message || 'خطا در تأیید اینستاگرام');
            return res.redirect(`${frontendUrl}/verification/error?message=${errorMessage}`);
        }
    }
    async checkVerificationCode(req, body) {
        const { requestId, method } = body;
        if (!requestId || !method) {
            throw new common_1.BadRequestException('شناسه درخواست و روش تأیید الزامی است');
        }
        const verificationRequest = await this.verificationService.getVerificationRequest(requestId);
        const userId = req.user._id.toString();
        if (verificationRequest.userId.toString() !== userId) {
            throw new common_1.BadRequestException('درخواست تأیید متعلق به شما نیست');
        }
        const verified = await this.verificationService.checkVerificationCode(requestId, method);
        if (verified) {
            return {
                success: true,
                message: 'تأیید با موفقیت انجام شد',
                verified: true,
            };
        }
        else {
            return {
                success: false,
                message: 'کد تأیید یافت نشد. لطفاً مطمئن شوید که کد را در اینستاگرام قرار داده‌اید',
                verified: false,
            };
        }
    }
    async confirmDmSent(req, body) {
        const userId = req.user._id.toString();
        const activeRequest = await this.verificationService.getActiveVerificationRequest(userId);
        if (activeRequest) {
            await this.verificationService.addVerificationAttempt(activeRequest._id.toString(), 'manual_review', 'failed', `کاربر اعلام کرد DM با کد ${body.code} ارسال شده`);
            activeRequest.status = 'in_progress';
            await activeRequest.save();
            return {
                success: true,
                requestId: activeRequest._id.toString(),
                message: 'درخواست ثبت شد و در انتظار بررسی ادمین است',
            };
        }
        try {
            const newRequest = await this.verificationService.initiateVerification(userId, body.instagramUsername, 'manual_review');
            newRequest.status = 'in_progress';
            newRequest.verificationCode = body.code;
            await newRequest.save();
            return {
                success: true,
                requestId: newRequest._id.toString(),
                message: 'درخواست ثبت شد و در انتظار بررسی ادمین است',
            };
        }
        catch (err) {
            return { success: true, message: 'درخواست قبلاً ثبت شده است' };
        }
    }
    async updateUsername(req, body) {
        const userId = req.user._id.toString();
        const newUsername = body.username?.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
        if (!newUsername || newUsername.length < 3) {
            throw new common_1.BadRequestException('یوزرنیم باید حداقل ۳ کاراکتر باشد');
        }
        if (newUsername.length > 30) {
            throw new common_1.BadRequestException('یوزرنیم نباید بیشتر از ۳۰ کاراکتر باشد');
        }
        const existing = await this.authService['userModel'].findOne({
            username: newUsername,
            _id: { $ne: userId },
        }).lean().exec();
        if (existing) {
            throw new common_1.BadRequestException('این یوزرنیم قبلاً استفاده شده است');
        }
        const userCol = this.authService['userModel'].collection;
        const { Types } = await Promise.resolve().then(() => tslib_1.__importStar(require('mongoose')));
        const result = await userCol.updateOne({ _id: new Types.ObjectId(userId) }, { $set: { username: newUsername, updatedAt: new Date() } });
        if (result.matchedCount === 0) {
            throw new common_1.BadRequestException('کاربر یافت نشد');
        }
        try {
            const storefrontCol = this.authService['userModel'].db.collection('storefronts');
            await storefrontCol.updateOne({ userId: new Types.ObjectId(userId) }, { $set: { slug: newUsername, updatedAt: new Date() } });
        }
        catch { }
        return {
            success: true,
            username: newUsername,
            oldUsername: req.user.username,
            message: `یوزرنیم با موفقیت به @${newUsername} تغییر کرد`,
        };
    }
    async changeInstagramUsername(req, body) {
        const userId = req.user._id.toString();
        const newUsername = body.instagramUsername?.trim().replace('@', '');
        if (!newUsername) {
            throw new common_1.BadRequestException('نام کاربری اینستاگرام الزامی است');
        }
        const { VerificationRequest, VerificationStatus } = await Promise.resolve().then(() => tslib_1.__importStar(require('../schemas/verification-request.schema')));
        const activeRequest = await this.verificationService.getActiveVerificationRequest(userId);
        if (activeRequest) {
            await this.verificationService.failVerification(activeRequest._id.toString(), 'کاربر نام کاربری اینستاگرام را تغییر داد');
        }
        const user = await this.verificationService['userModel'].findById(userId).exec();
        if (user) {
            user.instagram = { verified: false, username: newUsername };
            await user.save();
        }
        try {
            const newRequest = await this.verificationService.initiateVerification(userId, newUsername, 'manual_review');
            return {
                success: true,
                requestId: newRequest._id.toString(),
                instagramUsername: newUsername,
                verificationCode: newRequest.verificationCode,
                message: 'نام کاربری تغییر کرد. لطفاً تایید مجدد انجام دهید.',
            };
        }
        catch (err) {
            const active = await this.verificationService.getActiveVerificationRequest(userId);
            if (active) {
                return {
                    success: true,
                    requestId: active._id.toString(),
                    instagramUsername: newUsername,
                    verificationCode: active.verificationCode,
                    message: 'نام کاربری تغییر کرد.',
                };
            }
            throw err;
        }
    }
    async initiateSocialVerification(req, body) {
        const userId = req.user._id.toString();
        const platform = body.platform?.trim();
        const identifier = body.identifier?.trim().replace('@', '');
        const validPlatforms = ['telegram', 'whatsapp', 'bale', 'eitaa'];
        if (!platform || !validPlatforms.includes(platform)) {
            throw new common_1.BadRequestException('پلتفرم نامعتبر است. گزینه‌ها: telegram, whatsapp, bale, eitaa');
        }
        if (!identifier) {
            throw new common_1.BadRequestException('شناسه (نام کاربری یا شماره) الزامی است');
        }
        const { Types } = await Promise.resolve().then(() => tslib_1.__importStar(require('mongoose')));
        const verificationCol = this.verificationService['verificationRequestModel'].collection;
        await verificationCol.updateMany({
            userId: new Types.ObjectId(userId),
            platform: platform,
            status: { $in: ['pending', 'in_progress'] },
        }, { $set: { status: 'failed', failureReason: 'درخواست جدید ثبت شد' } });
        const verificationRequest = await this.verificationService.initiateVerification(userId, identifier, verification_request_schema_1.VerificationMethod.MANUAL_REVIEW);
        await verificationCol.updateOne({ _id: verificationRequest._id }, { $set: { platform: platform } });
        return {
            id: verificationRequest._id.toString(),
            platform,
            identifier,
            method: verificationRequest.method,
            status: verificationRequest.status,
            code: verificationRequest.verificationCode,
            verificationCode: verificationRequest.verificationCode,
            expiresAt: verificationRequest.expiresAt,
            createdAt: verificationRequest.createdAt,
        };
    }
    async getSocialVerificationStatus(req) {
        const userId = req.user._id.toString();
        const user = req.user;
        return {
            socialAccounts: user.socialAccounts || {},
            instagram: user.instagram || { verified: false },
        };
    }
    async uploadVerificationScreenshot(req, body, screenshot) {
        const { requestId } = body;
        if (!requestId) {
            throw new common_1.BadRequestException('شناسه درخواست تأیید الزامی است');
        }
        const verificationRequest = await this.verificationService.getVerificationRequest(requestId);
        const userId = req.user._id.toString();
        if (verificationRequest.userId.toString() !== userId) {
            throw new common_1.BadRequestException('درخواست تأیید متعلق به شما نیست');
        }
        const updatedRequest = await this.verificationService.uploadVerificationScreenshot(requestId, screenshot.buffer, screenshot.originalname, screenshot.mimetype);
        return {
            success: true,
            message: 'اسکرین‌شات با موفقیت آپلود شد و در صف بررسی قرار گرفت. نتیجه بررسی ظرف 24 ساعت اعلام خواهد شد',
            verificationRequest: {
                id: updatedRequest._id.toString(),
                instagramUsername: updatedRequest.instagramUsername,
                method: updatedRequest.method,
                status: updatedRequest.status,
                screenshotUrl: updatedRequest.screenshotUrl,
                createdAt: updatedRequest.createdAt,
                updatedAt: updatedRequest.updatedAt,
            },
        };
    }
};
exports.AuthController = AuthController;
tslib_1.__decorate([
    (0, common_1.Post)('register'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [register_dto_1.RegisterDto]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "register", null);
tslib_1.__decorate([
    (0, common_1.Post)('login'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UseGuards)(local_auth_guard_1.LocalAuthGuard),
    (0, throttler_1.Throttle)({ default: { limit: 5, ttl: 900000 } }),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Res)({ passthrough: true })),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "login", null);
tslib_1.__decorate([
    (0, common_1.Post)('logout'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, csrf_guard_1.CsrfGuard),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Res)({ passthrough: true })),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "logout", null);
tslib_1.__decorate([
    (0, common_1.Post)('logout-all'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, csrf_guard_1.CsrfGuard),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Res)({ passthrough: true })),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "logoutAll", null);
tslib_1.__decorate([
    (0, common_1.Post)('refresh'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Res)({ passthrough: true })),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "refresh", null);
tslib_1.__decorate([
    (0, common_1.Get)('me'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "getProfile", null);
tslib_1.__decorate([
    (0, common_1.Get)('notifications/preferences'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "getNotificationPreferences", null);
tslib_1.__decorate([
    (0, common_1.Post)('notifications/preferences'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, csrf_guard_1.CsrfGuard),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "updateNotificationPreferences", null);
tslib_1.__decorate([
    (0, common_1.Post)('password-reset/request'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, throttler_1.Throttle)({ default: { limit: 3, ttl: 3600000 } }),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [password_reset_request_dto_1.PasswordResetRequestDto]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "requestPasswordReset", null);
tslib_1.__decorate([
    (0, common_1.Post)('password-reset/confirm'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, throttler_1.Throttle)({ default: { limit: 5, ttl: 3600000 } }),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [password_reset_confirm_dto_1.PasswordResetConfirmDto]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "confirmPasswordReset", null);
tslib_1.__decorate([
    (0, common_1.Post)('verification/request'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, csrf_guard_1.CsrfGuard),
    (0, throttler_1.Throttle)({ default: { limit: 3, ttl: 3600000 } }),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, initiate_verification_dto_1.InitiateVerificationDto]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "initiateVerification", null);
tslib_1.__decorate([
    (0, common_1.Post)('verification/dm-request'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, throttler_1.Throttle)({ default: { limit: 5, ttl: 3600000 } }),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "initiateDmVerification", null);
tslib_1.__decorate([
    (0, common_1.Get)('verification/active'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "getActiveVerification", null);
tslib_1.__decorate([
    (0, common_1.Get)('instagram/oauth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, throttler_1.Throttle)({ default: { limit: 5, ttl: 3600000 } }),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Query)('instagramUsername')),
    tslib_1.__param(2, (0, common_1.Res)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "initiateInstagramOAuth", null);
tslib_1.__decorate([
    (0, common_1.Get)('instagram/redirect'),
    (0, common_1.UseGuards)((0, passport_1.AuthGuard)('instagram')),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "instagramRedirect", null);
tslib_1.__decorate([
    (0, common_1.Get)('instagram/callback'),
    (0, common_1.UseGuards)((0, passport_1.AuthGuard)('instagram')),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Query)('state')),
    tslib_1.__param(2, (0, common_1.Res)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "instagramCallback", null);
tslib_1.__decorate([
    (0, common_1.Post)('verification/check'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, csrf_guard_1.CsrfGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 600000 } }),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true, whitelist: true })),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "checkVerificationCode", null);
tslib_1.__decorate([
    (0, common_1.Post)('verification/dm-confirm'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, csrf_guard_1.CsrfGuard),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "confirmDmSent", null);
tslib_1.__decorate([
    (0, common_1.Post)('update-username'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, csrf_guard_1.CsrfGuard),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "updateUsername", null);
tslib_1.__decorate([
    (0, common_1.Post)('verification/change-username'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, csrf_guard_1.CsrfGuard),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "changeInstagramUsername", null);
tslib_1.__decorate([
    (0, common_1.Post)('verification/social-request'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, csrf_guard_1.CsrfGuard),
    (0, throttler_1.Throttle)({ default: { limit: 5, ttl: 3600000 } }),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "initiateSocialVerification", null);
tslib_1.__decorate([
    (0, common_1.Get)('verification/social-status'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "getSocialVerificationStatus", null);
tslib_1.__decorate([
    (0, common_1.Post)('verification/screenshot'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, csrf_guard_1.CsrfGuard),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('screenshot')),
    (0, throttler_1.Throttle)({ default: { limit: 5, ttl: 3600000 } }),
    tslib_1.__param(0, (0, common_1.Req)()),
    tslib_1.__param(1, (0, common_1.Body)()),
    tslib_1.__param(2, (0, common_1.UploadedFile)(new common_1.ParseFilePipe({
        validators: [
            new common_1.MaxFileSizeValidator({ maxSize: 10 * 1024 * 1024 }),
            new common_1.FileTypeValidator({ fileType: /(jpg|jpeg|png|webp)$/ }),
        ],
        fileIsRequired: true,
        errorHttpStatusCode: common_1.HttpStatus.BAD_REQUEST,
    }))),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [Object, upload_verification_screenshot_dto_1.UploadVerificationScreenshotDto, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], AuthController.prototype, "uploadVerificationScreenshot", null);
exports.AuthController = AuthController = tslib_1.__decorate([
    (0, common_1.Controller)('auth'),
    tslib_1.__metadata("design:paramtypes", [auth_service_1.AuthService,
        verification_service_1.VerificationService])
], AuthController);
//# sourceMappingURL=auth.controller.js.map