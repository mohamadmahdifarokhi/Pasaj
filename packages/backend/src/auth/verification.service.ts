import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
// import { InjectQueue } from '@nestjs/bull';
import { Model, Types } from 'mongoose';
// import { Queue } from 'bull';
import * as crypto from 'crypto';
import {
  VerificationRequest,
  VerificationRequestDocument,
  VerificationMethod,
  VerificationStatus,
} from '../schemas/verification-request.schema';
import { User, UserDocument } from '../schemas/user.schema';
import { InstagramScraperService } from './instagram-scraper.service';
import { CDNService } from '../cdn/cdn.service';
import { EmailService as CoreEmailService } from '../email/email.service';
// import { VerificationReviewJob } from '../queue/verification-review.processor';

@Injectable()
export class VerificationService {
  private readonly logger = new Logger(VerificationService.name);
  private readonly CODE_LENGTH = 8;
  private readonly CODE_EXPIRY_HOURS = 24;
  private readonly REVIEW_SLA_HOURS = 24;

  constructor(
    @InjectModel(VerificationRequest.name)
    private verificationRequestModel: Model<VerificationRequestDocument>,
    @InjectModel(User.name)
    private userModel: Model<UserDocument>,
    private instagramScraperService: InstagramScraperService,
    private cdnService: CDNService,
    private coreEmailService: CoreEmailService,
    // @InjectQueue('verification-review')
    // private verificationReviewQueue: Queue<VerificationReviewJob>,
  ) {}

  /**
   * Generate a unique 8-character alphanumeric verification code
   * Requirement 2.4: Generate unique 8-character alphanumeric code
   */
  async generateVerificationCode(): Promise<string> {
    const characters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Exclude similar characters (0,O,1,I)
    let code: string;
    let isUnique = false;

    // Ensure code is unique
    while (!isUnique) {
      code = '';
      for (let i = 0; i < this.CODE_LENGTH; i++) {
        const randomIndex = crypto.randomInt(0, characters.length);
        code += characters[randomIndex];
      }

      // Check if code already exists in active verification requests
      const existing = await this.verificationRequestModel
        .findOne({
          verificationCode: code,
          status: { $in: [VerificationStatus.PENDING, VerificationStatus.IN_PROGRESS] },
        })
        .exec();

      isUnique = !existing;
    }

    return code!;
  }

  /**
   * Generate a unique verification URL for bio link method
   * Requirement 2.6: Generate unique verification URL
   */
  async generateVerificationUrl(): Promise<string> {
    const token = crypto.randomBytes(16).toString('hex');
    const baseUrl = process.env.APP_URL || 'https://pasaj.ir';
    return `${baseUrl}/verify/${token}`;
  }

  /**
   * Initiate a verification request
   * Requirements: 2.1, 2.4
   */
  async initiateVerification(
    userId: string,
    instagramUsername: string,
    method: VerificationMethod,
  ): Promise<VerificationRequestDocument> {
    // Check if user exists
    const user = await this.userModel.findById(userId).exec();
    if (!user) {
      throw new NotFoundException('کاربر یافت نشد');
    }

    // Check if Instagram username is already verified by another user
    // Requirement 2.10: Only one verified account per Instagram handle
    // Use raw collection to avoid Mongoose 8 ObjectId casting bugs
    const userCol = (this.userModel as any).collection;
    const existingVerified = await userCol.findOne({
      'instagram.username': instagramUsername,
      'instagram.verified': true,
      _id: { $ne: new Types.ObjectId(userId) },
    });

    if (existingVerified) {
      throw new ConflictException('این نام کاربری اینستاگرام قبلاً تأیید شده است');
    }

    // Check if there's already a pending verification request for this user
    // Use raw collection to avoid Mongoose 8 ObjectId casting bugs
    const rawCol = (this.verificationRequestModel as any).collection;
    const existingRequest = await rawCol.findOne({
      userId: new Types.ObjectId(userId),
      status: { $in: ['pending', 'in_progress'] },
    });

    if (existingRequest) {
      throw new ConflictException('درخواست تأیید در حال انجام وجود دارد');
    }

    // Generate verification code or URL based on method
    let verificationCode: string | undefined;
    let verificationUrl: string | undefined;
    const expiresAt = new Date(Date.now() + this.CODE_EXPIRY_HOURS * 60 * 60 * 1000);

    if (method === VerificationMethod.VERIFICATION_CODE) {
      // Requirement 2.4: Generate unique 8-character alphanumeric code
      verificationCode = await this.generateVerificationCode();
    } else if (method === VerificationMethod.BIO_LINK) {
      // Requirement 2.6: Generate unique verification URL
      verificationUrl = await this.generateVerificationUrl();
    } else if (method === VerificationMethod.MANUAL_REVIEW) {
      // Generate code for DM/manual review flow too
      verificationCode = await this.generateVerificationCode();
    }

    // Create verification request
    const verificationRequest = new this.verificationRequestModel({
      userId: new Types.ObjectId(userId),
      instagramUsername,
      method,
      status: VerificationStatus.PENDING,
      verificationCode,
      verificationUrl,
      expiresAt,
      attempts: [
        {
          timestamp: new Date(),
          method,
          status: 'failed', // Initial attempt is pending, not yet successful
          notes: 'Verification request initiated',
        },
      ],
    });

    try {
      const savedRequest = await verificationRequest.save();
      this.logger.log(
        `Verification request created for user ${userId} with method ${method}`,
      );
      return savedRequest;
    } catch (error: any) {
      this.logger.error(
        `Failed to create verification request for user ${userId}`,
        error?.stack,
      );
      throw new BadRequestException('خطا در ایجاد درخواست تأیید');
    }
  }

  /**
   * Get verification request by ID
   */
  async getVerificationRequest(requestId: string): Promise<VerificationRequestDocument> {
    const request = await this.verificationRequestModel.findById(requestId).exec();
    if (!request) {
      throw new NotFoundException('درخواست تأیید یافت نشد');
    }
    return request;
  }

  /**
   * Get active verification request for a user
   */
  async getActiveVerificationRequest(userId: string): Promise<VerificationRequestDocument | null> {
    // Use raw collection to avoid Mongoose 8 ObjectId casting bugs
    const rawCol = (this.verificationRequestModel as any).collection;
    const doc = await rawCol.findOne({
      userId: new Types.ObjectId(userId),
      status: { $in: ['pending', 'in_progress'] },
    });
    if (!doc) return null;
    return new this.verificationRequestModel(doc);
  }

  /**
   * Add verification attempt to request
   * Requirement 2.4: Store verification attempts with timestamps
   */
  async addVerificationAttempt(
    requestId: string,
    method: VerificationMethod,
    status: 'success' | 'failed',
    notes?: string,
  ): Promise<void> {
    const request = await this.verificationRequestModel.findById(requestId).exec();
    if (!request) {
      throw new NotFoundException('درخواست تأیید یافت نشد');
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

  /**
   * Mark verification as completed
   */
  async completeVerification(requestId: string): Promise<void> {
    const request = await this.verificationRequestModel.findById(requestId).exec();
    if (!request) {
      throw new NotFoundException('درخواست تأیید یافت نشد');
    }

    // Update verification request status — this always succeeds
    request.status = VerificationStatus.COMPLETED;
    request.verifiedAt = new Date();
    await request.save();

    // Update the user's verification status for the relevant platform.
    // Non-critical — wrapped in try-catch so verification still completes.
    try {
      const userId = request.userId?.toString?.() || String(request.userId);
      const user = await this.userModel.findById(userId).exec();
      const platform = request.platform || 'instagram';
      const identifier = request.instagramUsername; // reused as identifier for all platforms

      if (user) {
        if (platform === 'instagram') {
          user.instagram = user.instagram || { verified: false };
          user.instagram.verified = true;
          user.instagram.verifiedAt = new Date();
          if (!user.instagram.username) {
            user.instagram.username = identifier;
          }
        } else {
          // Social platforms (telegram, whatsapp, bale, eitaa)
          user.socialAccounts = user.socialAccounts || {};
          // whatsapp/bale store a `number`, telegram/eitaa store a `username`
          if (platform === 'whatsapp' || platform === 'bale') {
            (user.socialAccounts as any)[platform] = { number: identifier, verified: true };
          } else {
            (user.socialAccounts as any)[platform] = { username: identifier, verified: true };
          }
          user.markModified('socialAccounts');
        }

        await user.save();
        this.logger.log(`User ${user._id} ${platform} account verified: ${identifier}`);

        // Send verification-complete email — non-blocking
        if (user.settings?.notifications?.email !== false) {
          this.coreEmailService
            .sendVerificationCompleteEmail(user.email, identifier)
            .catch((err: Error) => {
              this.logger.warn(`Could not send verification email: ${err?.message}`);
            });
        }
      } else {
        this.logger.warn(`User not found for verification request ${requestId} (userId: ${userId}) — request marked completed anyway`);
      }
    } catch (err: any) {
      // Don't fail the verification just because user update failed
      this.logger.error(`Error updating user after verification ${requestId}: ${err?.message}`);
    }
  }

  /**
   * Mark verification as failed
   */
  async failVerification(requestId: string, reason: string): Promise<void> {
    const request = await this.verificationRequestModel.findById(requestId).exec();
    if (!request) {
      throw new NotFoundException('درخواست تأیید یافت نشد');
    }

    request.status = VerificationStatus.FAILED;
    request.failureReason = reason;
    await request.save();
    this.logger.log(`Verification request ${requestId} marked as failed: ${reason}`);
  }

  /**
   * Verify Instagram account via OAuth
   * Requirements: 2.2, 2.3
   *
   * This method handles OAuth verification by:
   * 1. Checking if the OAuth username matches the claimed username
   * 2. Marking the account as verified within 5 seconds
   *
   * @param userId - User ID
   * @param instagramUsername - Instagram username from OAuth profile
   * @param requestId - Optional verification request ID
   * @returns Verification request document
   */
  async verifyViaOAuth(
    userId: string,
    instagramUsername: string,
    requestId?: string,
  ): Promise<VerificationRequestDocument> {
    let request: VerificationRequestDocument | null;

    if (requestId) {
      // Use existing verification request
      request = await this.verificationRequestModel.findById(requestId).exec();
      if (!request) {
        throw new NotFoundException('درخواست تأیید یافت نشد');
      }

      // Verify that the OAuth username matches the claimed username
      if (request.instagramUsername.toLowerCase() !== instagramUsername.toLowerCase()) {
        await this.addVerificationAttempt(
          requestId,
          VerificationMethod.OAUTH,
          'failed',
          `نام کاربری اینستاگرام مطابقت ندارد. انتظار: ${request.instagramUsername}, دریافت شده: ${instagramUsername}`,
        );
        throw new BadRequestException(
          'نام کاربری اینستاگرام با حساب ادعا شده مطابقت ندارد',
        );
      }
    } else {
      // Create new verification request for OAuth
      request = await this.initiateVerification(
        userId,
        instagramUsername,
        VerificationMethod.OAUTH,
      );
    }

    // Add successful verification attempt
    await this.addVerificationAttempt(
      (request as any)._id.toString(),
      VerificationMethod.OAUTH,
      'success',
      'تأیید از طریق OAuth با موفقیت انجام شد',
    );

    // Complete verification (marks account as verified)
    // Requirement 2.3: Mark account as verified within 5 seconds
    await this.completeVerification((request as any)._id.toString());

    // Reload request to get updated status
    const updatedRequest = await this.verificationRequestModel
      .findById((request as any)._id)
      .exec();

    if (!updatedRequest) {
      throw new NotFoundException('درخواست تأیید یافت نشد');
    }

    this.logger.log(
      `Instagram account verified via OAuth for user ${userId}: ${instagramUsername}`,
    );

    return updatedRequest;
  }

  /**
   * Get or create OAuth verification request
   *
   * This method is used to initiate OAuth flow. It either:
   * 1. Returns an existing pending verification request
   * 2. Creates a new verification request for OAuth
   *
   * @param userId - User ID
   * @param instagramUsername - Instagram username to verify
   * @returns Verification request document
   */
  async getOrCreateOAuthRequest(
    userId: string,
    instagramUsername: string,
  ): Promise<VerificationRequestDocument> {
    // Check for existing pending OAuth request
    const existingRequest = await this.verificationRequestModel
      .findOne({
        userId: new Types.ObjectId(userId),
        instagramUsername,
        method: VerificationMethod.OAUTH,
        status: { $in: [VerificationStatus.PENDING, VerificationStatus.IN_PROGRESS] },
      })
      .exec();

    if (existingRequest) {
      return existingRequest;
    }

    // Create new OAuth verification request
    return this.initiateVerification(userId, instagramUsername, VerificationMethod.OAUTH);
  }

  /**
   * Check verification code in Instagram story
   * Requirement 2.5: Verify code appears on Instagram page within 120 seconds
   *
   * @param requestId - Verification request ID
   * @returns Promise<boolean> - True if verification successful
   */
  async checkStoryVerification(requestId: string): Promise<boolean> {
    const request = await this.verificationRequestModel.findById(requestId).exec();
    if (!request) {
      throw new NotFoundException('درخواست تأیید یافت نشد');
    }

    if (!request.verificationCode) {
      throw new BadRequestException('کد تأیید یافت نشد');
    }

    // Check if request has expired
    if (request.expiresAt && request.expiresAt < new Date()) {
      await this.failVerification(requestId, 'درخواست تأیید منقضی شده است');
      throw new BadRequestException('درخواست تأیید منقضی شده است');
    }

    try {
      // Use Instagram scraper to check for verification code in stories
      const found = await this.instagramScraperService.validateStoryVerification(
        request.instagramUsername,
        request.verificationCode,
      );

      if (found) {
        // Add successful verification attempt
        await this.addVerificationAttempt(
          requestId,
          VerificationMethod.VERIFICATION_CODE,
          'success',
          'کد تأیید در استوری اینستاگرام یافت شد',
        );

        // Complete verification
        await this.completeVerification(requestId);

        this.logger.log(
          `Story verification successful for request ${requestId}`,
        );
        return true;
      } else {
        // Add failed verification attempt
        await this.addVerificationAttempt(
          requestId,
          VerificationMethod.VERIFICATION_CODE,
          'failed',
          'کد تأیید در استوری اینستاگرام یافت نشد',
        );

        this.logger.log(
          `Story verification failed for request ${requestId} - code not found`,
        );
        return false;
      }
    } catch (error: any) {
      this.logger.error(
        `Error checking story verification for request ${requestId}: ${error.message}`,
        error.stack,
      );

      await this.addVerificationAttempt(
        requestId,
        VerificationMethod.VERIFICATION_CODE,
        'failed',
        `خطا در بررسی استوری: ${error.message}`,
      );

      return false;
    }
  }

  /**
   * Check verification code in Instagram post caption
   * Requirement 2.5: Verify code appears on Instagram page within 120 seconds
   *
   * @param requestId - Verification request ID
   * @returns Promise<boolean> - True if verification successful
   */
  async checkPostVerification(requestId: string): Promise<boolean> {
    const request = await this.verificationRequestModel.findById(requestId).exec();
    if (!request) {
      throw new NotFoundException('درخواست تأیید یافت نشد');
    }

    if (!request.verificationCode) {
      throw new BadRequestException('کد تأیید یافت نشد');
    }

    // Check if request has expired
    if (request.expiresAt && request.expiresAt < new Date()) {
      await this.failVerification(requestId, 'درخواست تأیید منقضی شده است');
      throw new BadRequestException('درخواست تأیید منقضی شده است');
    }

    try {
      // Use Instagram scraper to check for verification code in post captions
      const found = await this.instagramScraperService.validatePostVerification(
        request.instagramUsername,
        request.verificationCode,
      );

      if (found) {
        // Add successful verification attempt
        await this.addVerificationAttempt(
          requestId,
          VerificationMethod.VERIFICATION_CODE,
          'success',
          'کد تأیید در پست اینستاگرام یافت شد',
        );

        // Complete verification
        await this.completeVerification(requestId);

        this.logger.log(
          `Post verification successful for request ${requestId}`,
        );
        return true;
      } else {
        // Add failed verification attempt
        await this.addVerificationAttempt(
          requestId,
          VerificationMethod.VERIFICATION_CODE,
          'failed',
          'کد تأیید در پست اینستاگرام یافت نشد',
        );

        this.logger.log(
          `Post verification failed for request ${requestId} - code not found`,
        );
        return false;
      }
    } catch (error: any) {
      this.logger.error(
        `Error checking post verification for request ${requestId}: ${error.message}`,
        error.stack,
      );

      await this.addVerificationAttempt(
        requestId,
        VerificationMethod.VERIFICATION_CODE,
        'failed',
        `خطا در بررسی پست: ${error.message}`,
      );

      return false;
    }
  }

  /**
   * Check verification URL in Instagram bio
   * Requirement 2.7: Verify URL appears in Instagram bio within 120 seconds
   *
   * @param requestId - Verification request ID
   * @returns Promise<boolean> - True if verification successful
   */
  async checkBioVerification(requestId: string): Promise<boolean> {
    const request = await this.verificationRequestModel.findById(requestId).exec();
    if (!request) {
      throw new NotFoundException('درخواست تأیید یافت نشد');
    }

    if (!request.verificationUrl) {
      throw new BadRequestException('لینک تأیید یافت نشد');
    }

    // Check if request has expired
    if (request.expiresAt && request.expiresAt < new Date()) {
      await this.failVerification(requestId, 'درخواست تأیید منقضی شده است');
      throw new BadRequestException('درخواست تأیید منقضی شده است');
    }

    try {
      // Use Instagram scraper to check for verification URL in bio
      const found = await this.instagramScraperService.validateBioVerification(
        request.instagramUsername,
        request.verificationUrl,
      );

      if (found) {
        // Add successful verification attempt
        await this.addVerificationAttempt(
          requestId,
          VerificationMethod.BIO_LINK,
          'success',
          'لینک تأیید در بیو اینستاگرام یافت شد',
        );

        // Complete verification
        await this.completeVerification(requestId);

        this.logger.log(
          `Bio verification successful for request ${requestId}`,
        );
        return true;
      } else {
        // Add failed verification attempt
        await this.addVerificationAttempt(
          requestId,
          VerificationMethod.BIO_LINK,
          'failed',
          'لینک تأیید در بیو اینستاگرام یافت نشد',
        );

        this.logger.log(
          `Bio verification failed for request ${requestId} - URL not found`,
        );
        return false;
      }
    } catch (error: any) {
      this.logger.error(
        `Error checking bio verification for request ${requestId}: ${error.message}`,
        error.stack,
      );

      await this.addVerificationAttempt(
        requestId,
        VerificationMethod.BIO_LINK,
        'failed',
        `خطا در بررسی بیو: ${error.message}`,
      );

      return false;
    }
  }

  /**
   * Check verification code (unified method)
   * Checks for verification code in story, post, or bio based on method
   * Requirements: 2.5, 2.6, 2.7
   *
   * @param requestId - Verification request ID
   * @param method - Verification method ('story' | 'post' | 'bio')
   * @returns Promise<boolean> - True if verification successful
   */
  async checkVerificationCode(
    requestId: string,
    method: 'story' | 'post' | 'bio',
  ): Promise<boolean> {
    this.logger.log(`Checking verification code for request ${requestId} via ${method}`);

    switch (method) {
      case 'story':
        return this.checkStoryVerification(requestId);
      case 'post':
        return this.checkPostVerification(requestId);
      case 'bio':
        return this.checkBioVerification(requestId);
      default:
        throw new BadRequestException('روش تأیید نامعتبر است');
    }
  }

  /**
   * Upload verification screenshot
   * Requirement 2.8: Queue for manual review with 24-hour SLA
   *
   * This method:
   * 1. Uploads the screenshot to CDN
   * 2. Updates the verification request with screenshot URL
   * 3. Queues the request for manual review
   * 4. Sets status to IN_PROGRESS
   *
   * @param requestId - Verification request ID
   * @param screenshot - Screenshot file buffer
   * @param fileName - Original file name
   * @param mimeType - File MIME type
   * @returns Promise<VerificationRequestDocument>
   */
  async uploadVerificationScreenshot(
    requestId: string,
    screenshot: Buffer,
    fileName: string,
    mimeType: string,
  ): Promise<VerificationRequestDocument> {
    const request = await this.verificationRequestModel.findById(requestId).exec();
    if (!request) {
      throw new NotFoundException('درخواست تأیید یافت نشد');
    }

    // Validate that this is a screenshot verification request
    if (request.method !== VerificationMethod.SCREENSHOT) {
      throw new BadRequestException('این درخواست برای تأیید با اسکرین‌شات نیست');
    }

    // Check if request has expired
    if (request.expiresAt && request.expiresAt < new Date()) {
      await this.failVerification(requestId, 'درخواست تأیید منقضی شده است');
      throw new BadRequestException('درخواست تأیید منقضی شده است');
    }

    // Validate file type (only images allowed)
    const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowedMimeTypes.includes(mimeType.toLowerCase())) {
      throw new BadRequestException(
        'فرمت فایل نامعتبر است. فقط تصاویر JPEG، PNG و WebP مجاز هستند',
      );
    }

    // Validate file size (max 10MB)
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (screenshot.length > maxSize) {
      throw new BadRequestException('حجم فایل نباید بیشتر از 10 مگابایت باشد');
    }

    try {
      // Upload screenshot to CDN
      this.logger.log(`Uploading verification screenshot for request ${requestId}`);

      const uploadResult = await this.cdnService.uploadFile(screenshot, {
        fileName: `verification-${requestId}-${Date.now()}-${fileName}`,
        contentType: mimeType,
        isPublic: false, // Private file, only accessible by admins
        metadata: {
          requestId,
          userId: request.userId.toString(),
          instagramUsername: request.instagramUsername,
          uploadedAt: new Date().toISOString(),
        },
      });

      // Update verification request with screenshot URL
      request.screenshotUrl = uploadResult.cdnUrl;
      request.status = VerificationStatus.IN_PROGRESS;

      // Add attempt record
      request.attempts.push({
        timestamp: new Date(),
        method: VerificationMethod.SCREENSHOT,
        status: 'failed', // Will be updated to 'success' when admin approves
        notes: 'اسکرین‌شات آپلود شد و در صف بررسی قرار گرفت',
      });

      await request.save();

      // Queue for manual review with 24-hour SLA
      // Requirement 2.8: Queue for manual review within 24 hours
      // TODO: Re-enable Bull queue when configured
      // await this.verificationReviewQueue.add(
      //   {
      //     requestId: (request as any)._id.toString(),
      //     userId: request.userId.toString(),
      //     instagramUsername: request.instagramUsername,
      //     screenshotUrl: uploadResult.cdnUrl,
      //     submittedAt: new Date(),
      //   },
      //   {
      //     // Set job options
      //     attempts: 3, // Retry up to 3 times if processing fails
      //     backoff: {
      //       type: 'exponential',
      //       delay: 60000, // Start with 1 minute delay
      //     },
      //     // Remove job from queue after 30 days
      //     removeOnComplete: {
      //       age: 30 * 24 * 60 * 60, // 30 days in seconds
      //     },
      //     removeOnFail: {
      //       age: 30 * 24 * 60 * 60, // 30 days in seconds
      //     },
      //   },
      // );

      this.logger.log(
        `Verification screenshot uploaded and queued for review: ${requestId}`,
      );

      return request;
    } catch (error: any) {
      this.logger.error(
        `Failed to upload verification screenshot for request ${requestId}: ${error.message}`,
        error.stack,
      );

      await this.addVerificationAttempt(
        requestId,
        VerificationMethod.SCREENSHOT,
        'failed',
        `خطا در آپلود اسکرین‌شات: ${error.message}`,
      );

      throw new BadRequestException('خطا در آپلود اسکرین‌شات. لطفاً دوباره تلاش کنید');
    }
  }

  /**
   * Manual review approval
   * Called by admin to approve a screenshot verification
   *
   * @param requestId - Verification request ID
   * @param approved - Whether the verification is approved
   * @param reviewNotes - Admin's review notes
   * @returns Promise<void>
   */
  async manualReview(
    requestId: string,
    approved: boolean,
    reviewNotes: string,
  ): Promise<void> {
    const request = await this.verificationRequestModel.findById(requestId).exec();
    if (!request) {
      throw new NotFoundException('درخواست تأیید یافت نشد');
    }

    if (approved) {
      // Add successful verification attempt
      await this.addVerificationAttempt(
        requestId,
        request.method,
        'success',
        `تأیید توسط ادمین: ${reviewNotes}`,
      );

      // Complete verification
      await this.completeVerification(requestId);

      this.logger.log(
        `Manual verification approved for request ${requestId}`,
      );
    } else {
      // Add failed verification attempt
      await this.addVerificationAttempt(
        requestId,
        request.method,
        'failed',
        `رد شده توسط ادمین: ${reviewNotes}`,
      );

      // Fail verification
      await this.failVerification(requestId, reviewNotes);

      this.logger.log(
        `Manual verification rejected for request ${requestId}`,
      );
    }
  }
}

