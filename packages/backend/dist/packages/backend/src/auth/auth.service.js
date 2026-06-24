"use strict";
var AuthService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const bcrypt = tslib_1.__importStar(require("bcrypt"));
const crypto = tslib_1.__importStar(require("crypto"));
const user_schema_1 = require("../schemas/user.schema");
const email_service_1 = require("./email.service");
const jwt_service_1 = require("./jwt.service");
const session_service_1 = require("./session.service");
const storefronts_service_1 = require("../storefronts/storefronts.service");
let AuthService = AuthService_1 = class AuthService {
    userModel;
    emailService;
    jwtTokenService;
    sessionService;
    storefrontsService;
    logger = new common_1.Logger(AuthService_1.name);
    BCRYPT_COST_FACTOR = 12;
    constructor(userModel, emailService, jwtTokenService, sessionService, storefrontsService) {
        this.userModel = userModel;
        this.emailService = emailService;
        this.jwtTokenService = jwtTokenService;
        this.sessionService = sessionService;
        this.storefrontsService = storefrontsService;
    }
    async register(registerDto) {
        const { email, password, phone, instagramHandle } = registerDto;
        const existingUser = await this.userModel.findOne({ email }).exec();
        if (existingUser) {
            throw new common_1.ConflictException('این ایمیل قبلاً ثبت شده است');
        }
        const passwordHash = await bcrypt.hash(password, this.BCRYPT_COST_FACTOR);
        const emailParts = email.split('@');
        const baseUsername = emailParts[0]?.toLowerCase() || 'user';
        let username = baseUsername;
        let counter = 1;
        while (await this.userModel.findOne({ username }).exec()) {
            username = `${baseUsername}${counter}`;
            counter++;
        }
        const user = new this.userModel({
            email: email.toLowerCase(),
            username,
            phone,
            passwordHash,
            profile: {
                displayName: username,
            },
            instagram: {
                username: instagramHandle,
                verified: false,
            },
            subscription: {
                plan: 'free',
                status: 'active',
                currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
            },
            settings: {
                language: 'fa',
                timezone: 'Asia/Tehran',
                notifications: {
                    email: true,
                    push: true,
                    sms: false,
                },
            },
        });
        try {
            const savedUser = await user.save();
            this.logger.log(`User registered successfully: ${savedUser.email}`);
            try {
                await this.storefrontsService.createDefaultStorefront(savedUser._id.toString(), savedUser.username, savedUser.profile.displayName);
                this.logger.log(`Default storefront created for user: ${savedUser.username}`);
            }
            catch (storefrontError) {
                this.logger.error(`Failed to create storefront for user ${savedUser.username}`, storefrontError?.stack);
            }
            this.emailService
                .sendConfirmationEmail(savedUser.email, savedUser.username)
                .catch((error) => {
                this.logger.error(`Failed to send confirmation email to ${savedUser.email}`, error.stack);
            });
            return savedUser;
        }
        catch (error) {
            this.logger.error('Failed to register user', error?.stack);
            if (error?.code === 11000) {
                throw new common_1.ConflictException('این ایمیل یا نام کاربری قبلاً ثبت شده است');
            }
            throw new common_1.InternalServerErrorException('خطا در ثبت نام کاربر');
        }
    }
    async validatePassword(plainPassword, hashedPassword) {
        return bcrypt.compare(plainPassword, hashedPassword);
    }
    async validateUser(email, password) {
        const user = await this.userModel.findOne({ email: email.toLowerCase() }).exec();
        if (!user) {
            return null;
        }
        const isPasswordValid = await this.validatePassword(password, user.passwordHash);
        if (!isPasswordValid) {
            return null;
        }
        return user;
    }
    async login(user, ipAddress, userAgent) {
        const userId = user._id.toString();
        const tokens = await this.jwtTokenService.generateTokens(userId, user.email, user.username);
        const sessionId = await this.sessionService.createSession(userId, user.email, user.username, ipAddress, userAgent);
        this.logger.log(`User logged in successfully: ${user.email}`);
        return {
            ...tokens,
            sessionId,
        };
    }
    async refreshToken(refreshToken) {
        try {
            const accessToken = await this.jwtTokenService.refreshAccessToken(refreshToken);
            return { accessToken };
        }
        catch (error) {
            this.logger.error('Failed to refresh token', error);
            throw new common_1.UnauthorizedException('توکن تازه‌سازی نامعتبر است');
        }
    }
    async logout(sessionId) {
        await this.sessionService.deleteSession(sessionId);
        this.logger.log(`User logged out, session deleted: ${sessionId}`);
    }
    async logoutAllSessions(userId) {
        const deletedCount = await this.sessionService.deleteAllUserSessions(userId);
        this.logger.log(`User ${userId} logged out from all sessions: ${deletedCount} sessions deleted`);
        return deletedCount;
    }
    async requestPasswordReset(email) {
        const user = await this.userModel.findOne({ email: email.toLowerCase() }).exec();
        if (!user) {
            this.logger.warn(`Password reset requested for non-existent email: ${email}`);
            return;
        }
        const resetToken = crypto.randomBytes(32).toString('hex');
        const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
        try {
            user.passwordReset = {
                token: hashedToken,
                expiresAt,
            };
            await user.save();
            this.logger.log(`Password reset token generated for user: ${user.email}`);
            await this.emailService.sendPasswordResetEmail(user.email, resetToken);
            this.logger.log(`Password reset email sent to: ${user.email}`);
        }
        catch (error) {
            this.logger.error(`Failed to process password reset for ${email}`, error?.stack);
            throw new common_1.InternalServerErrorException('خطا در پردازش درخواست بازیابی رمز عبور');
        }
    }
    async updateNotificationPreferences(userId, prefs) {
        const user = await this.userModel.findById(userId).exec();
        if (!user) {
            throw new common_1.NotFoundException('کاربر یافت نشد');
        }
        const current = user.settings?.notifications ?? { email: true, push: true, sms: false };
        const updated = {
            email: prefs.email ?? current.email,
            push: prefs.push ?? current.push,
            sms: prefs.sms ?? current.sms,
        };
        user.settings = {
            ...user.settings,
            notifications: updated,
        };
        await user.save();
        this.logger.log(`Notification preferences updated for user ${userId}`);
        return updated;
    }
    async getNotificationPreferences(userId) {
        const user = await this.userModel.findById(userId).select('settings').lean();
        if (!user) {
            throw new common_1.NotFoundException('کاربر یافت نشد');
        }
        return user.settings?.notifications ?? { email: true, push: true, sms: false };
    }
    async confirmPasswordReset(token, newPassword) {
        const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
        const user = await this.userModel
            .findOne({
            'passwordReset.token': hashedToken,
            'passwordReset.expiresAt': { $gt: new Date() },
        })
            .exec();
        if (!user) {
            this.logger.warn('Invalid or expired password reset token used');
            throw new common_1.BadRequestException('توکن بازیابی نامعتبر یا منقضی شده است');
        }
        try {
            const passwordHash = await bcrypt.hash(newPassword, this.BCRYPT_COST_FACTOR);
            user.passwordHash = passwordHash;
            user.passwordReset = undefined;
            await user.save();
            this.logger.log(`Password reset successful for user: ${user.email}`);
        }
        catch (error) {
            this.logger.error(`Failed to reset password for user ${user.email}`, error?.stack);
            throw new common_1.InternalServerErrorException('خطا در تنظیم رمز عبور جدید');
        }
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = AuthService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    tslib_1.__param(4, (0, common_1.Inject)((0, common_1.forwardRef)(() => storefronts_service_1.StorefrontsService))),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        email_service_1.EmailService,
        jwt_service_1.JwtTokenService,
        session_service_1.SessionService,
        storefronts_service_1.StorefrontsService])
], AuthService);
//# sourceMappingURL=auth.service.js.map