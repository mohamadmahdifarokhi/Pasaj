"use strict";
var VerificationService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.VerificationService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const crypto = tslib_1.__importStar(require("crypto"));
const verification_request_schema_1 = require("../schemas/verification-request.schema");
const user_schema_1 = require("../schemas/user.schema");
const instagram_scraper_service_1 = require("./instagram-scraper.service");
const cdn_service_1 = require("../cdn/cdn.service");
const email_service_1 = require("../email/email.service");
let VerificationService = VerificationService_1 = class VerificationService {
    verificationRequestModel;
    userModel;
    instagramScraperService;
    cdnService;
    coreEmailService;
    logger = new common_1.Logger(VerificationService_1.name);
    CODE_LENGTH = 8;
    CODE_EXPIRY_HOURS = 24;
    REVIEW_SLA_HOURS = 24;
    constructor(verificationRequestModel, userModel, instagramScraperService, cdnService, coreEmailService) {
        this.verificationRequestModel = verificationRequestModel;
        this.userModel = userModel;
        this.instagramScraperService = instagramScraperService;
        this.cdnService = cdnService;
        this.coreEmailService = coreEmailService;
    }
    async generateVerificationCode() {
        const characters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let code;
        let isUnique = false;
        while (!isUnique) {
            code = '';
            for (let i = 0; i < this.CODE_LENGTH; i++) {
                const randomIndex = crypto.randomInt(0, characters.length);
                code += characters[randomIndex];
            }
            const existing = await this.verificationRequestModel
                .findOne({
                verificationCode: code,
                status: { $in: [verification_request_schema_1.VerificationStatus.PENDING, verification_request_schema_1.VerificationStatus.IN_PROGRESS] },
            })
                .exec();
            isUnique = !existing;
        }
        return code;
    }
    async generateVerificationUrl() {
        const token = crypto.randomBytes(16).toString('hex');
        const baseUrl = process.env.APP_URL || 'https://pasaj.ir';
        return `${baseUrl}/verify/${token}`;
    }
    async initiateVerification(userId, instagramUsername, method) {
        const user = await this.userModel.findById(userId).exec();
        if (!user) {
            throw new common_1.NotFoundException('کاربر یافت نشد');
        }
        const userCol = this.userModel.collection;
        const existingVerified = await userCol.findOne({
            'instagram.username': instagramUsername,
            'instagram.verified': true,
            _id: { $ne: new mongoose_2.Types.ObjectId(userId) },
        });
        if (existingVerified) {
            throw new common_1.ConflictException('این نام کاربری اینستاگرام قبلاً تأیید شده است');
        }
        const rawCol = this.verificationRequestModel.collection;
        const existingRequest = await rawCol.findOne({
            userId: new mongoose_2.Types.ObjectId(userId),
            status: { $in: ['pending', 'in_progress'] },
        });
        if (existingRequest) {
            throw new common_1.ConflictException('درخواست تأیید در حال انجام وجود دارد');
        }
        let verificationCode;
        let verificationUrl;
        const expiresAt = new Date(Date.now() + this.CODE_EXPIRY_HOURS * 60 * 60 * 1000);
        if (method === verification_request_schema_1.VerificationMethod.VERIFICATION_CODE) {
            verificationCode = await this.generateVerificationCode();
        }
        else if (method === verification_request_schema_1.VerificationMethod.BIO_LINK) {
            verificationUrl = await this.generateVerificationUrl();
        }
        else if (method === verification_request_schema_1.VerificationMethod.MANUAL_REVIEW) {
            verificationCode = await this.generateVerificationCode();
        }
        const verificationRequest = new this.verificationRequestModel({
            userId: new mongoose_2.Types.ObjectId(userId),
            instagramUsername,
            method,
            status: verification_request_schema_1.VerificationStatus.PENDING,
            verificationCode,
            verificationUrl,
            expiresAt,
            attempts: [
                {
                    timestamp: new Date(),
                    method,
                    status: 'failed',
                    notes: 'Verification request initiated',
                },
            ],
        });
        try {
            const savedRequest = await verificationRequest.save();
            this.logger.log(`Verification request created for user ${userId} with method ${method}`);
            return savedRequest;
        }
        catch (error) {
            this.logger.error(`Failed to create verification request for user ${userId}`, error?.stack);
            throw new common_1.BadRequestException('خطا در ایجاد درخواست تأیید');
        }
    }
    async getVerificationRequest(requestId) {
        const request = await this.verificationRequestModel.findById(requestId).exec();
        if (!request) {
            throw new common_1.NotFoundException('درخواست تأیید یافت نشد');
        }
        return request;
    }
    async getActiveVerificationRequest(userId) {
        const rawCol = this.verificationRequestModel.collection;
        const doc = await rawCol.findOne({
            userId: new mongoose_2.Types.ObjectId(userId),
            status: { $in: ['pending', 'in_progress'] },
        });
        if (!doc)
            return null;
        return new this.verificationRequestModel(doc);
    }
    async addVerificationAttempt(requestId, method, status, notes) {
        const request = await this.verificationRequestModel.findById(requestId).exec();
        if (!request) {
            throw new common_1.NotFoundException('درخواست تأیید یافت نشد');
        }
        request.attempts.push({
            timestamp: new Date(),
            method,
            status,
            notes,
        });
        await request.save();
        this.logger.log(`Verification attempt added to request ${requestId}: ${status}`);
    }
    async completeVerification(requestId) {
        const request = await this.verificationRequestModel.findById(requestId).exec();
        if (!request) {
            throw new common_1.NotFoundException('درخواست تأیید یافت نشد');
        }
        request.status = verification_request_schema_1.VerificationStatus.COMPLETED;
        request.verifiedAt = new Date();
        await request.save();
        try {
            const userId = request.userId?.toString?.() || String(request.userId);
            const user = await this.userModel.findById(userId).exec();
            if (user) {
                user.instagram = user.instagram || { verified: false };
                user.instagram.verified = true;
                user.instagram.verifiedAt = new Date();
                if (!user.instagram.username) {
                    user.instagram.username = request.instagramUsername;
                }
                await user.save();
                this.logger.log(`User ${user._id} Instagram account verified: @${request.instagramUsername}`);
                if (user.settings?.notifications?.email !== false) {
                    this.coreEmailService
                        .sendVerificationCompleteEmail(user.email, request.instagramUsername)
                        .catch((err) => {
                        this.logger.warn(`Could not send verification email: ${err?.message}`);
                    });
                }
            }
            else {
                this.logger.warn(`User not found for verification request ${requestId} (userId: ${userId}) — request marked completed anyway`);
            }
        }
        catch (err) {
            this.logger.error(`Error updating user after verification ${requestId}: ${err?.message}`);
        }
    }
    async failVerification(requestId, reason) {
        const request = await this.verificationRequestModel.findById(requestId).exec();
        if (!request) {
            throw new common_1.NotFoundException('درخواست تأیید یافت نشد');
        }
        request.status = verification_request_schema_1.VerificationStatus.FAILED;
        request.failureReason = reason;
        await request.save();
        this.logger.log(`Verification request ${requestId} marked as failed: ${reason}`);
    }
    async verifyViaOAuth(userId, instagramUsername, requestId) {
        let request;
        if (requestId) {
            request = await this.verificationRequestModel.findById(requestId).exec();
            if (!request) {
                throw new common_1.NotFoundException('درخواست تأیید یافت نشد');
            }
            if (request.instagramUsername.toLowerCase() !== instagramUsername.toLowerCase()) {
                await this.addVerificationAttempt(requestId, verification_request_schema_1.VerificationMethod.OAUTH, 'failed', `نام کاربری اینستاگرام مطابقت ندارد. انتظار: ${request.instagramUsername}, دریافت شده: ${instagramUsername}`);
                throw new common_1.BadRequestException('نام کاربری اینستاگرام با حساب ادعا شده مطابقت ندارد');
            }
        }
        else {
            request = await this.initiateVerification(userId, instagramUsername, verification_request_schema_1.VerificationMethod.OAUTH);
        }
        await this.addVerificationAttempt(request._id.toString(), verification_request_schema_1.VerificationMethod.OAUTH, 'success', 'تأیید از طریق OAuth با موفقیت انجام شد');
        await this.completeVerification(request._id.toString());
        const updatedRequest = await this.verificationRequestModel
            .findById(request._id)
            .exec();
        if (!updatedRequest) {
            throw new common_1.NotFoundException('درخواست تأیید یافت نشد');
        }
        this.logger.log(`Instagram account verified via OAuth for user ${userId}: ${instagramUsername}`);
        return updatedRequest;
    }
    async getOrCreateOAuthRequest(userId, instagramUsername) {
        const existingRequest = await this.verificationRequestModel
            .findOne({
            userId: new mongoose_2.Types.ObjectId(userId),
            instagramUsername,
            method: verification_request_schema_1.VerificationMethod.OAUTH,
            status: { $in: [verification_request_schema_1.VerificationStatus.PENDING, verification_request_schema_1.VerificationStatus.IN_PROGRESS] },
        })
            .exec();
        if (existingRequest) {
            return existingRequest;
        }
        return this.initiateVerification(userId, instagramUsername, verification_request_schema_1.VerificationMethod.OAUTH);
    }
    async checkStoryVerification(requestId) {
        const request = await this.verificationRequestModel.findById(requestId).exec();
        if (!request) {
            throw new common_1.NotFoundException('درخواست تأیید یافت نشد');
        }
        if (!request.verificationCode) {
            throw new common_1.BadRequestException('کد تأیید یافت نشد');
        }
        if (request.expiresAt && request.expiresAt < new Date()) {
            await this.failVerification(requestId, 'درخواست تأیید منقضی شده است');
            throw new common_1.BadRequestException('درخواست تأیید منقضی شده است');
        }
        try {
            const found = await this.instagramScraperService.validateStoryVerification(request.instagramUsername, request.verificationCode);
            if (found) {
                await this.addVerificationAttempt(requestId, verification_request_schema_1.VerificationMethod.VERIFICATION_CODE, 'success', 'کد تأیید در استوری اینستاگرام یافت شد');
                await this.completeVerification(requestId);
                this.logger.log(`Story verification successful for request ${requestId}`);
                return true;
            }
            else {
                await this.addVerificationAttempt(requestId, verification_request_schema_1.VerificationMethod.VERIFICATION_CODE, 'failed', 'کد تأیید در استوری اینستاگرام یافت نشد');
                this.logger.log(`Story verification failed for request ${requestId} - code not found`);
                return false;
            }
        }
        catch (error) {
            this.logger.error(`Error checking story verification for request ${requestId}: ${error.message}`, error.stack);
            await this.addVerificationAttempt(requestId, verification_request_schema_1.VerificationMethod.VERIFICATION_CODE, 'failed', `خطا در بررسی استوری: ${error.message}`);
            return false;
        }
    }
    async checkPostVerification(requestId) {
        const request = await this.verificationRequestModel.findById(requestId).exec();
        if (!request) {
            throw new common_1.NotFoundException('درخواست تأیید یافت نشد');
        }
        if (!request.verificationCode) {
            throw new common_1.BadRequestException('کد تأیید یافت نشد');
        }
        if (request.expiresAt && request.expiresAt < new Date()) {
            await this.failVerification(requestId, 'درخواست تأیید منقضی شده است');
            throw new common_1.BadRequestException('درخواست تأیید منقضی شده است');
        }
        try {
            const found = await this.instagramScraperService.validatePostVerification(request.instagramUsername, request.verificationCode);
            if (found) {
                await this.addVerificationAttempt(requestId, verification_request_schema_1.VerificationMethod.VERIFICATION_CODE, 'success', 'کد تأیید در پست اینستاگرام یافت شد');
                await this.completeVerification(requestId);
                this.logger.log(`Post verification successful for request ${requestId}`);
                return true;
            }
            else {
                await this.addVerificationAttempt(requestId, verification_request_schema_1.VerificationMethod.VERIFICATION_CODE, 'failed', 'کد تأیید در پست اینستاگرام یافت نشد');
                this.logger.log(`Post verification failed for request ${requestId} - code not found`);
                return false;
            }
        }
        catch (error) {
            this.logger.error(`Error checking post verification for request ${requestId}: ${error.message}`, error.stack);
            await this.addVerificationAttempt(requestId, verification_request_schema_1.VerificationMethod.VERIFICATION_CODE, 'failed', `خطا در بررسی پست: ${error.message}`);
            return false;
        }
    }
    async checkBioVerification(requestId) {
        const request = await this.verificationRequestModel.findById(requestId).exec();
        if (!request) {
            throw new common_1.NotFoundException('درخواست تأیید یافت نشد');
        }
        if (!request.verificationUrl) {
            throw new common_1.BadRequestException('لینک تأیید یافت نشد');
        }
        if (request.expiresAt && request.expiresAt < new Date()) {
            await this.failVerification(requestId, 'درخواست تأیید منقضی شده است');
            throw new common_1.BadRequestException('درخواست تأیید منقضی شده است');
        }
        try {
            const found = await this.instagramScraperService.validateBioVerification(request.instagramUsername, request.verificationUrl);
            if (found) {
                await this.addVerificationAttempt(requestId, verification_request_schema_1.VerificationMethod.BIO_LINK, 'success', 'لینک تأیید در بیو اینستاگرام یافت شد');
                await this.completeVerification(requestId);
                this.logger.log(`Bio verification successful for request ${requestId}`);
                return true;
            }
            else {
                await this.addVerificationAttempt(requestId, verification_request_schema_1.VerificationMethod.BIO_LINK, 'failed', 'لینک تأیید در بیو اینستاگرام یافت نشد');
                this.logger.log(`Bio verification failed for request ${requestId} - URL not found`);
                return false;
            }
        }
        catch (error) {
            this.logger.error(`Error checking bio verification for request ${requestId}: ${error.message}`, error.stack);
            await this.addVerificationAttempt(requestId, verification_request_schema_1.VerificationMethod.BIO_LINK, 'failed', `خطا در بررسی بیو: ${error.message}`);
            return false;
        }
    }
    async checkVerificationCode(requestId, method) {
        this.logger.log(`Checking verification code for request ${requestId} via ${method}`);
        switch (method) {
            case 'story':
                return this.checkStoryVerification(requestId);
            case 'post':
                return this.checkPostVerification(requestId);
            case 'bio':
                return this.checkBioVerification(requestId);
            default:
                throw new common_1.BadRequestException('روش تأیید نامعتبر است');
        }
    }
    async uploadVerificationScreenshot(requestId, screenshot, fileName, mimeType) {
        const request = await this.verificationRequestModel.findById(requestId).exec();
        if (!request) {
            throw new common_1.NotFoundException('درخواست تأیید یافت نشد');
        }
        if (request.method !== verification_request_schema_1.VerificationMethod.SCREENSHOT) {
            throw new common_1.BadRequestException('این درخواست برای تأیید با اسکرین‌شات نیست');
        }
        if (request.expiresAt && request.expiresAt < new Date()) {
            await this.failVerification(requestId, 'درخواست تأیید منقضی شده است');
            throw new common_1.BadRequestException('درخواست تأیید منقضی شده است');
        }
        const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
        if (!allowedMimeTypes.includes(mimeType.toLowerCase())) {
            throw new common_1.BadRequestException('فرمت فایل نامعتبر است. فقط تصاویر JPEG، PNG و WebP مجاز هستند');
        }
        const maxSize = 10 * 1024 * 1024;
        if (screenshot.length > maxSize) {
            throw new common_1.BadRequestException('حجم فایل نباید بیشتر از 10 مگابایت باشد');
        }
        try {
            this.logger.log(`Uploading verification screenshot for request ${requestId}`);
            const uploadResult = await this.cdnService.uploadFile(screenshot, {
                fileName: `verification-${requestId}-${Date.now()}-${fileName}`,
                contentType: mimeType,
                isPublic: false,
                metadata: {
                    requestId,
                    userId: request.userId.toString(),
                    instagramUsername: request.instagramUsername,
                    uploadedAt: new Date().toISOString(),
                },
            });
            request.screenshotUrl = uploadResult.cdnUrl;
            request.status = verification_request_schema_1.VerificationStatus.IN_PROGRESS;
            request.attempts.push({
                timestamp: new Date(),
                method: verification_request_schema_1.VerificationMethod.SCREENSHOT,
                status: 'failed',
                notes: 'اسکرین‌شات آپلود شد و در صف بررسی قرار گرفت',
            });
            await request.save();
            this.logger.log(`Verification screenshot uploaded and queued for review: ${requestId}`);
            return request;
        }
        catch (error) {
            this.logger.error(`Failed to upload verification screenshot for request ${requestId}: ${error.message}`, error.stack);
            await this.addVerificationAttempt(requestId, verification_request_schema_1.VerificationMethod.SCREENSHOT, 'failed', `خطا در آپلود اسکرین‌شات: ${error.message}`);
            throw new common_1.BadRequestException('خطا در آپلود اسکرین‌شات. لطفاً دوباره تلاش کنید');
        }
    }
    async manualReview(requestId, approved, reviewNotes) {
        const request = await this.verificationRequestModel.findById(requestId).exec();
        if (!request) {
            throw new common_1.NotFoundException('درخواست تأیید یافت نشد');
        }
        if (approved) {
            await this.addVerificationAttempt(requestId, request.method, 'success', `تأیید توسط ادمین: ${reviewNotes}`);
            await this.completeVerification(requestId);
            this.logger.log(`Manual verification approved for request ${requestId}`);
        }
        else {
            await this.addVerificationAttempt(requestId, request.method, 'failed', `رد شده توسط ادمین: ${reviewNotes}`);
            await this.failVerification(requestId, reviewNotes);
            this.logger.log(`Manual verification rejected for request ${requestId}`);
        }
    }
};
exports.VerificationService = VerificationService;
exports.VerificationService = VerificationService = VerificationService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(verification_request_schema_1.VerificationRequest.name)),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        instagram_scraper_service_1.InstagramScraperService,
        cdn_service_1.CDNService,
        email_service_1.EmailService])
], VerificationService);
//# sourceMappingURL=verification.service.js.map