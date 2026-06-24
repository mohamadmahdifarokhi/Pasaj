import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  UsePipes,
  ValidationPipe,
  UseGuards,
  Req,
  Res,
  Get,
  Query,
  BadRequestException,
  UseInterceptors,
  UploadedFile,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { AuthGuard } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { VerificationService } from './verification.service';
import { OtpService } from './otp.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { PasswordResetRequestDto } from './dto/password-reset-request.dto';
import { PasswordResetConfirmDto } from './dto/password-reset-confirm.dto';
import { InitiateVerificationDto } from './dto/initiate-verification.dto';
import { UploadVerificationScreenshotDto } from './dto/upload-verification-screenshot.dto';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CsrfGuard } from './guards/csrf.guard';
import { UserDocument } from '../schemas/user.schema';
import { VerificationMethod } from '../schemas/verification-request.schema';
import * as crypto from 'crypto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly verificationService: VerificationService,
    private readonly otpService: OtpService,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async register(@Body() registerDto: RegisterDto) {
    const user = await this.authService.register(registerDto);

    // Return user without password hash
    return {
      id: (user as any)._id || (user as any).id,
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

  /**
   * POST /api/auth/otp/send
   * Send a one-time code to the logged-in user's phone or email.
   * channel: 'phone' | 'email'
   */
  @Post('otp/send')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, CsrfGuard)
  @Throttle({ default: { limit: 5, ttl: 600000 } }) // 5 sends per 10 minutes
  async sendOtp(
    @Req() req: Request & { user: UserDocument },
    @Body() body: { channel: 'phone' | 'email' },
  ) {
    const channel = body?.channel;
    if (channel !== 'phone' && channel !== 'email') {
      throw new BadRequestException('کانال نامعتبر است. گزینه‌ها: phone, email');
    }

    const userId = (req.user as any)._id.toString();
    const contact = await this.authService.getContactInfo(userId);
    const target = channel === 'phone' ? contact.phone : contact.email;

    if (!target) {
      throw new BadRequestException(
        channel === 'phone' ? 'شماره تلفنی برای حساب شما ثبت نشده است' : 'ایمیلی برای حساب شما ثبت نشده است',
      );
    }

    const result = await this.otpService.sendOtp(channel, target);
    return {
      success: true,
      channel,
      // Mask the target for display
      target: channel === 'phone' ? this.maskPhone(target) : this.maskEmail(target),
      cooldownSeconds: result.cooldownSeconds,
      message: 'کد تأیید ارسال شد',
    };
  }

  /**
   * POST /api/auth/otp/verify
   * Verify a one-time code for the logged-in user's phone or email.
   */
  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, CsrfGuard)
  @Throttle({ default: { limit: 10, ttl: 600000 } })
  async verifyOtp(
    @Req() req: Request & { user: UserDocument },
    @Body() body: { channel: 'phone' | 'email'; code: string },
  ) {
    const channel = body?.channel;
    if (channel !== 'phone' && channel !== 'email') {
      throw new BadRequestException('کانال نامعتبر است. گزینه‌ها: phone, email');
    }

    const userId = (req.user as any)._id.toString();
    const contact = await this.authService.getContactInfo(userId);
    const target = channel === 'phone' ? contact.phone : contact.email;

    await this.otpService.verifyOtp(channel, target, body?.code);
    await this.authService.markContactVerified(userId, channel);

    return {
      success: true,
      channel,
      verified: true,
      message: channel === 'phone' ? 'شماره تلفن تأیید شد' : 'ایمیل تأیید شد',
    };
  }

  private maskPhone(phone: string): string {
    const p = phone.replace(/\s/g, '');
    if (p.length < 4) return p;
    return p.slice(0, 4) + '***' + p.slice(-2);
  }

  private maskEmail(email: string): string {
    const [name, domain] = email.split('@');
    if (!domain || !name) return email;
    const shown = name.length <= 2 ? name[0] : name.slice(0, 2);
    return `${shown}***@${domain}`;
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(LocalAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 900000 } }) // 5 attempts per 15 minutes (900000ms)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async login(
    @Req() req: Request & { user: UserDocument },
    @Res({ passthrough: true }) res: Response,
  ) {
    // Extract IP address and user agent for session tracking
    const ipAddress = req.ip || req.socket.remoteAddress || 'unknown';
    const userAgent = req.headers['user-agent'] || 'unknown';

    const result = await this.authService.login(req.user, ipAddress, userAgent);

    // Generate CSRF token
    const csrfToken = crypto.randomBytes(32).toString('hex');

    // Set httpOnly cookies for tokens
    res.cookie('access_token', result.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production', // HTTPS only in production
      sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
      maxAge: 15 * 60 * 1000, // 15 minutes
    });

    res.cookie('refresh_token', result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    // Set session ID cookie with 7-day expiration
    res.cookie('session_id', result.sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    // Set CSRF token cookie (not httpOnly, so client can read it)
    res.cookie('csrf_token', csrfToken, {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    // Return user info and CSRF token
    return {
      user: {
        id: (req.user as any)._id.toString(),
        email: req.user.email,
        username: req.user.username,
        profile: req.user.profile,
        subscription: req.user.subscription,
        isAdmin: req.user.isAdmin ?? false,
      },
      csrfToken, // Client needs this to send in X-CSRF-Token header
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, CsrfGuard)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    // Get session ID from cookie
    const sessionId = req.cookies?.['session_id'];

    // Delete session from Redis if exists
    if (sessionId) {
      await this.authService.logout(sessionId);
    }

    // Clear all auth cookies
    res.clearCookie('access_token');
    res.clearCookie('refresh_token');
    res.clearCookie('session_id');
    res.clearCookie('csrf_token');

    return { message: 'خروج با موفقیت انجام شد' };
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, CsrfGuard)
  async logoutAll(@Req() req: Request & { user: UserDocument }, @Res({ passthrough: true }) res: Response) {
    const userId = (req.user as any)._id.toString();

    // Delete all sessions for this user
    const deletedCount = await this.authService.logoutAllSessions(userId);

    // Clear all auth cookies
    res.clearCookie('access_token');
    res.clearCookie('refresh_token');
    res.clearCookie('session_id');
    res.clearCookie('csrf_token');

    return {
      message: 'خروج از همه نشست‌ها با موفقیت انجام شد',
      deletedSessions: deletedCount,
    };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = req.cookies?.['refresh_token'];

    if (!refreshToken) {
      throw new Error('توکن تازه‌سازی یافت نشد');
    }

    const { accessToken } = await this.authService.refreshToken(refreshToken);

    // Set new access token cookie
    res.cookie('access_token', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
      maxAge: 15 * 60 * 1000, // 15 minutes
    });

    return { message: 'توکن با موفقیت تازه‌سازی شد' };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getProfile(@Req() req: Request & { user: UserDocument }) {
    return {
      id: (req.user as any)._id.toString(),
      email: req.user.email,
      username: req.user.username,
      phone: req.user.phone,
      phoneVerified: (req.user as any).phoneVerified ?? false,
      emailVerified: (req.user as any).emailVerified ?? false,
      profile: req.user.profile,
      instagram: req.user.instagram,
      socialAccounts: (req.user as any).socialAccounts || {},
      subscription: req.user.subscription,
      settings: req.user.settings,
      isAdmin: req.user.isAdmin ?? false,
      lastLoginAt: req.user.lastLoginAt,
      createdAt: req.user.createdAt,
    };
  }

  /**
   * Get notification preferences for the current user.
   * Requirements: 24.9
   */
  @Get('notifications/preferences')
  @UseGuards(JwtAuthGuard)
  async getNotificationPreferences(@Req() req: Request & { user: UserDocument }) {
    const userId = (req.user as any)._id.toString();
    return this.authService.getNotificationPreferences(userId);
  }

  /**
   * Update notification preferences for the current user.
   * Allows enabling/disabling email, push, and SMS notifications individually.
   * Requirements: 24.9
   */
  @Post('notifications/preferences')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, CsrfGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async updateNotificationPreferences(
    @Req() req: Request & { user: UserDocument },
    @Body() body: { email?: boolean; push?: boolean; sms?: boolean },
  ) {
    const userId = (req.user as any)._id.toString();
    const updated = await this.authService.updateNotificationPreferences(userId, body);
    return {
      message: 'تنظیمات اطلاع‌رسانی با موفقیت به‌روزرسانی شد',
      preferences: updated,
    };
  }

  @Post('password-reset/request')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 3600000 } }) // 3 attempts per hour
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async requestPasswordReset(@Body() passwordResetRequestDto: PasswordResetRequestDto) {
    await this.authService.requestPasswordReset(passwordResetRequestDto.email);

    // Always return success message to prevent email enumeration
    return {
      message: 'اگر این ایمیل در سیستم ثبت شده باشد، لینک بازیابی رمز عبور برای شما ارسال خواهد شد',
    };
  }

  @Post('password-reset/confirm')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 3600000 } }) // 5 attempts per hour
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async confirmPasswordReset(@Body() passwordResetConfirmDto: PasswordResetConfirmDto) {
    await this.authService.confirmPasswordReset(
      passwordResetConfirmDto.token,
      passwordResetConfirmDto.newPassword,
    );

    return {
      message: 'رمز عبور با موفقیت تغییر کرد. اکنون می‌توانید با رمز عبور جدید وارد شوید',
    };
  }

  /**
   * Initiate Instagram verification
   * Requirements: 2.1, 2.4
   * Creates a verification request with the specified method
   */
  @Post('verification/request')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard, CsrfGuard)
  @Throttle({ default: { limit: 3, ttl: 3600000 } }) // 3 attempts per hour
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async initiateVerification(
    @Req() req: Request & { user: UserDocument },
    @Body() initiateVerificationDto: InitiateVerificationDto,
  ) {
    const userId = (req.user as any)._id.toString();

    const verificationRequest = await this.verificationService.initiateVerification(
      userId,
      initiateVerificationDto.instagramUsername,
      initiateVerificationDto.method,
    );

    // Return verification request details
    return {
      id: (verificationRequest as any)._id.toString(),
      instagramUsername: verificationRequest.instagramUsername,
      method: verificationRequest.method,
      status: verificationRequest.status,
      verificationCode: verificationRequest.verificationCode,
      verificationUrl: verificationRequest.verificationUrl,
      expiresAt: verificationRequest.expiresAt,
      createdAt: verificationRequest.createdAt,
    };
  }

  /**
   * Initiate Instagram DM verification (no CSRF required — uses session auth only)
   * This endpoint is specifically for the DM-based verification flow where
   * the user sends a code via Instagram DM to @pasaj for manual admin review.
   *
   * Requirements: 2.1, 2.4, 2.8
   */
  @Post('verification/dm-request')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 3600000 } }) // 5 attempts per hour
  async initiateDmVerification(
    @Req() req: Request & { user: UserDocument },
    @Body() body: { instagramUsername: string },
  ) {
    const userId = (req.user as any)._id.toString();
    const ig = (body.instagramUsername || '').replace('@', '').trim();

    if (!ig) {
      throw new BadRequestException('نام کاربری اینستاگرام الزامی است');
    }

    // Cancel any existing pending request first (to allow re-request)
    const existing = await this.verificationService.getActiveVerificationRequest(userId);
    if (existing && (existing as any).instagramUsername !== ig) {
      // Different username — fail the old one so user can start fresh
      await this.verificationService.failVerification(
        (existing as any)._id.toString(),
        'درخواست جدید با نام کاربری متفاوت ثبت شد',
      );
    } else if (existing) {
      // Same username — return existing request
      return {
        id: (existing as any)._id.toString(),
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

    const verificationRequest = await this.verificationService.initiateVerification(
      userId,
      ig,
      VerificationMethod.MANUAL_REVIEW,
    );

    return {
      id: (verificationRequest as any)._id.toString(),
      instagramUsername: verificationRequest.instagramUsername,
      method: verificationRequest.method,
      status: verificationRequest.status,
      code: verificationRequest.verificationCode,
      verificationCode: verificationRequest.verificationCode,
      expiresAt: verificationRequest.expiresAt,
      createdAt: verificationRequest.createdAt,
    };
  }

  /**
   * Get active verification request for current user
   */
  @Get('verification/active')
  @UseGuards(JwtAuthGuard)
  async getActiveVerification(@Req() req: Request & { user: UserDocument }) {
    const userId = (req.user as any)._id.toString();

    const verificationRequest = await this.verificationService.getActiveVerificationRequest(userId);

    if (!verificationRequest) {
      return { verificationRequest: null };
    }

    return {
      verificationRequest: {
        id: (verificationRequest as any)._id.toString(),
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

  /**
   * Initiate Instagram OAuth verification
   * Requirements: 2.2
   *
   * This endpoint initiates the OAuth flow by:
   * 1. Creating or retrieving a verification request
   * 2. Redirecting to Instagram OAuth provider
   *
   * Query parameters:
   * - instagramUsername: The Instagram username to verify
   */
  @Get('instagram/oauth')
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 3600000 } }) // 5 attempts per hour
  async initiateInstagramOAuth(
    @Req() req: Request & { user: UserDocument },
    @Query('instagramUsername') instagramUsername: string,
    @Res() res: Response,
  ) {
    if (!instagramUsername) {
      return res.status(HttpStatus.BAD_REQUEST).json({
        message: 'نام کاربری اینستاگرام الزامی است',
      });
    }

    const userId = (req.user as any)._id.toString();

    // Create or get existing OAuth verification request
    const verificationRequest = await this.verificationService.getOrCreateOAuthRequest(
      userId,
      instagramUsername,
    );

    // Store verification request ID in session for callback
    // This allows us to match the OAuth callback with the verification request
    const state = Buffer.from(
      JSON.stringify({
        requestId: (verificationRequest as any)._id.toString(),
        userId,
      }),
    ).toString('base64');

    // Redirect to Instagram OAuth
    // The passport strategy will handle the actual redirect
    const instagramAuthUrl = `/auth/instagram/redirect?state=${state}`;
    return res.redirect(instagramAuthUrl);
  }

  /**
   * Instagram OAuth redirect endpoint
   * Requirements: 2.2
   *
   * This endpoint triggers the passport Instagram strategy which redirects
   * to Instagram's OAuth authorization page.
   */
  @Get('instagram/redirect')
  @UseGuards(AuthGuard('instagram'))
  async instagramRedirect() {
    // This method is intentionally empty
    // The @UseGuards decorator triggers the passport strategy
    // which handles the redirect to Instagram
  }

  /**
   * Instagram OAuth callback handler
   * Requirements: 2.2, 2.3
   *
   * This endpoint handles the OAuth callback from Instagram:
   * 1. Receives the OAuth profile and tokens
   * 2. Verifies the Instagram username matches the claimed account
   * 3. Marks the account as verified on success (within 5 seconds)
   */
  @Get('instagram/callback')
  @UseGuards(AuthGuard('instagram'))
  async instagramCallback(
    @Req() req: Request & { user: any },
    @Query('state') state: string,
    @Res() res: Response,
  ) {
    try {
      // Decode state to get verification request ID and user ID
      const decodedState = JSON.parse(Buffer.from(state, 'base64').toString());
      const { requestId, userId } = decodedState;

      // Extract Instagram username from OAuth profile
      const { instagramUsername } = req.user;

      // Verify via OAuth
      // This will:
      // 1. Check if username matches the claimed account
      // 2. Mark account as verified within 5 seconds (Requirement 2.3)
      await this.verificationService.verifyViaOAuth(
        userId,
        instagramUsername,
        requestId,
      );

      // Redirect to success page
      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
      return res.redirect(
        `${frontendUrl}/verification/success?method=oauth&username=${instagramUsername}`,
      );
    } catch (error: any) {
      // Redirect to error page
      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
      const errorMessage = encodeURIComponent(error.message || 'خطا در تأیید اینستاگرام');
      return res.redirect(`${frontendUrl}/verification/error?message=${errorMessage}`);
    }
  }

  /**
   * Check verification code
   * Requirements: 2.5, 2.6, 2.7
   *
   * This endpoint checks if the verification code or URL appears in the user's
   * Instagram story, post, or bio based on the specified method.
   *
   * Query parameters:
   * - requestId: Verification request ID
   * - method: Verification method ('story' | 'post' | 'bio')
   */
  @Post('verification/check')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, CsrfGuard)
  @Throttle({ default: { limit: 10, ttl: 600000 } }) // 10 attempts per 10 minutes
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async checkVerificationCode(
    @Req() req: Request & { user: UserDocument },
    @Body() body: { requestId: string; method: 'story' | 'post' | 'bio' },
  ) {
    const { requestId, method } = body;

    if (!requestId || !method) {
      throw new BadRequestException('شناسه درخواست و روش تأیید الزامی است');
    }

    // Verify that the request belongs to the current user
    const verificationRequest = await this.verificationService.getVerificationRequest(requestId);
    const userId = (req.user as any)._id.toString();

    if (verificationRequest.userId.toString() !== userId) {
      throw new BadRequestException('درخواست تأیید متعلق به شما نیست');
    }

    // Check verification code
    const verified = await this.verificationService.checkVerificationCode(requestId, method);

    if (verified) {
      return {
        success: true,
        message: 'تأیید با موفقیت انجام شد',
        verified: true,
      };
    } else {
      return {
        success: false,
        message: 'کد تأیید یافت نشد. لطفاً مطمئن شوید که کد را در اینستاگرام قرار داده‌اید',
        verified: false,
      };
    }
  }

  /**
   * POST /api/auth/verification/dm-confirm
   * User confirms they sent the DM — moves request to IN_PROGRESS for admin review
   */
  @Post('verification/dm-confirm')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, CsrfGuard)
  async confirmDmSent(
    @Req() req: Request & { user: UserDocument },
    @Body() body: { instagramUsername: string; code: string; requestId?: string },
  ) {
    const userId = (req.user as any)._id.toString();

    // Find the active verification request for this user
    const activeRequest = await this.verificationService.getActiveVerificationRequest(userId);

    if (activeRequest) {
      // Move to IN_PROGRESS so admin can see it
      await this.verificationService.addVerificationAttempt(
        (activeRequest as any)._id.toString(),
        'manual_review' as any,
        'failed', // stays failed until admin approves
        `کاربر اعلام کرد DM با کد ${body.code} ارسال شده`,
      );
      // Update status to in_progress
      (activeRequest as any).status = 'in_progress';
      await (activeRequest as any).save();

      return {
        success: true,
        requestId: (activeRequest as any)._id.toString(),
        message: 'درخواست ثبت شد و در انتظار بررسی ادمین است',
      };
    }

    // No active request — create one with manual_review method
    try {
      const newRequest = await this.verificationService.initiateVerification(
        userId,
        body.instagramUsername,
        'manual_review' as any,
      );
      // Immediately move to in_progress
      (newRequest as any).status = 'in_progress';
      (newRequest as any).verificationCode = body.code;
      await (newRequest as any).save();

      return {
        success: true,
        requestId: (newRequest as any)._id.toString(),
        message: 'درخواست ثبت شد و در انتظار بررسی ادمین است',
      };
    } catch (err: any) {
      // If conflict (already exists), just return ok
      return { success: true, message: 'درخواست قبلاً ثبت شده است' };
    }
  }

  /**
   * POST /api/auth/update-username
   * Change the user's username (storefront slug)
   */
  @Post('update-username')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, CsrfGuard)
  async updateUsername(
    @Req() req: Request & { user: UserDocument },
    @Body() body: { username: string },
  ) {
    const userId = (req.user as any)._id.toString();
    const newUsername = body.username?.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');

    if (!newUsername || newUsername.length < 3) {
      throw new BadRequestException('یوزرنیم باید حداقل ۳ کاراکتر باشد');
    }
    if (newUsername.length > 30) {
      throw new BadRequestException('یوزرنیم نباید بیشتر از ۳۰ کاراکتر باشد');
    }

    // Check if username is taken
    const existing = await this.authService['userModel'].findOne({
      username: newUsername,
      _id: { $ne: userId },
    }).lean().exec();

    if (existing) {
      throw new BadRequestException('این یوزرنیم قبلاً استفاده شده است');
    }

    // Update username using raw collection to avoid Mongoose ObjectId casting issues
    const userCol = this.authService['userModel'].collection;
    const { Types } = await import('mongoose');
    const result = await userCol.updateOne(
      { _id: new Types.ObjectId(userId) },
      { $set: { username: newUsername, updatedAt: new Date() } },
    );

    if (result.matchedCount === 0) {
      throw new BadRequestException('کاربر یافت نشد');
    }

    // Also update storefront slug if exists
    try {
      const storefrontCol = this.authService['userModel'].db.collection('storefronts');
      await storefrontCol.updateOne(
        { userId: new Types.ObjectId(userId) },
        { $set: { slug: newUsername, updatedAt: new Date() } },
      );
    } catch { /* storefront may not exist yet */ }

    return {
      success: true,
      username: newUsername,
      oldUsername: (req.user as any).username,
      message: `یوزرنیم با موفقیت به @${newUsername} تغییر کرد`,
    };
  }

  /**
   * POST /api/auth/verification/change-username
   * Change Instagram username — resets verification and creates new request
   */
  @Post('verification/change-username')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, CsrfGuard)
  async changeInstagramUsername(
    @Req() req: Request & { user: UserDocument },
    @Body() body: { instagramUsername: string },
  ) {
    const userId = (req.user as any)._id.toString();
    const newUsername = body.instagramUsername?.trim().replace('@', '');

    if (!newUsername) {
      throw new BadRequestException('نام کاربری اینستاگرام الزامی است');
    }

    // 1. Cancel/delete any existing pending verification requests for this user
    const { VerificationRequest, VerificationStatus } = await import('../schemas/verification-request.schema');
    // Use the verificationService to get active request and cancel it
    const activeRequest = await this.verificationService.getActiveVerificationRequest(userId);
    if (activeRequest) {
      await this.verificationService.failVerification(
        (activeRequest as any)._id.toString(),
        'کاربر نام کاربری اینستاگرام را تغییر داد',
      );
    }

    // 2. Reset user's instagram verification
    const user = await this.verificationService['userModel'].findById(userId).exec();
    if (user) {
      user.instagram = { verified: false, username: newUsername } as any;
      await user.save();
    }

    // 3. Create new verification request
    try {
      const newRequest = await this.verificationService.initiateVerification(
        userId,
        newUsername,
        'manual_review' as any,
      );

      return {
        success: true,
        requestId: (newRequest as any)._id.toString(),
        instagramUsername: newUsername,
        verificationCode: newRequest.verificationCode,
        message: 'نام کاربری تغییر کرد. لطفاً تایید مجدد انجام دهید.',
      };
    } catch (err: any) {
      // If conflict, fetch the new active request
      const active = await this.verificationService.getActiveVerificationRequest(userId);
      if (active) {
        return {
          success: true,
          requestId: (active as any)._id.toString(),
          instagramUsername: newUsername,
          verificationCode: active.verificationCode,
          message: 'نام کاربری تغییر کرد.',
        };
      }
      throw err;
    }
  }

  /**
   * POST /api/auth/verification/social-request
   * Initiate verification for a social platform (telegram, whatsapp, bale, eitaa)
   * Same DM/code flow as Instagram verification
   */
  @Post('verification/social-request')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard, CsrfGuard)
  @Throttle({ default: { limit: 5, ttl: 3600000 } })
  async initiateSocialVerification(
    @Req() req: Request & { user: UserDocument },
    @Body() body: { platform: string; identifier: string },
  ) {
    const userId = (req.user as any)._id.toString();
    const platform = body.platform?.trim();
    const identifier = body.identifier?.trim().replace('@', '');

    const validPlatforms = ['telegram', 'whatsapp', 'bale', 'eitaa'];
    if (!platform || !validPlatforms.includes(platform)) {
      throw new BadRequestException('پلتفرم نامعتبر است. گزینه‌ها: telegram, whatsapp, bale, eitaa');
    }
    if (!identifier) {
      throw new BadRequestException('شناسه (نام کاربری یا شماره) الزامی است');
    }

    // Cancel any existing pending social verification for this platform
    const { Types } = await import('mongoose');
    const verificationCol = this.verificationService['verificationRequestModel'].collection;
    await verificationCol.updateMany(
      {
        userId: new Types.ObjectId(userId),
        platform: platform,
        status: { $in: ['pending', 'in_progress'] },
      },
      { $set: { status: 'failed', failureReason: 'درخواست جدید ثبت شد' } },
    );

    // Create verification request with platform field
    const verificationRequest = await this.verificationService.initiateVerification(
      userId,
      identifier, // stored in instagramUsername field (reused for all platforms)
      VerificationMethod.MANUAL_REVIEW,
    );

    // Update the platform field using raw collection
    await verificationCol.updateOne(
      { _id: (verificationRequest as any)._id },
      { $set: { platform: platform } },
    );

    return {
      id: (verificationRequest as any)._id.toString(),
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

  /**
   * GET /api/auth/verification/social-status
   * Get social verification status for all platforms
   */
  @Get('verification/social-status')
  @UseGuards(JwtAuthGuard)
  async getSocialVerificationStatus(@Req() req: Request & { user: UserDocument }) {
    const userId = (req.user as any)._id.toString();
    const user = req.user;

    return {
      socialAccounts: (user as any).socialAccounts || {},
      instagram: user.instagram || { verified: false },
    };
  }

  /**
   * Upload verification screenshot
   * Requirement 2.8: Queue for manual review with 24-hour SLA
   *
   * This endpoint:
   * 1. Accepts screenshot file upload
   * 2. Stores screenshot in CDN
   * 3. Queues for manual review
   * 4. Returns updated verification request
   */
  @Post('verification/screenshot')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, CsrfGuard)
  @UseInterceptors(FileInterceptor('screenshot'))
  @Throttle({ default: { limit: 5, ttl: 3600000 } }) // 5 attempts per hour
  async uploadVerificationScreenshot(
    @Req() req: Request & { user: UserDocument },
    @Body() body: UploadVerificationScreenshotDto,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 10 * 1024 * 1024 }), // 10MB
          new FileTypeValidator({ fileType: /(jpg|jpeg|png|webp)$/ }),
        ],
        fileIsRequired: true,
        errorHttpStatusCode: HttpStatus.BAD_REQUEST,
      }),
    )
    screenshot: Express.Multer.File,
  ) {
    const { requestId } = body;

    if (!requestId) {
      throw new BadRequestException('شناسه درخواست تأیید الزامی است');
    }

    // Verify that the request belongs to the current user
    const verificationRequest = await this.verificationService.getVerificationRequest(requestId);
    const userId = (req.user as any)._id.toString();

    if (verificationRequest.userId.toString() !== userId) {
      throw new BadRequestException('درخواست تأیید متعلق به شما نیست');
    }

    // Upload screenshot and queue for review
    const updatedRequest = await this.verificationService.uploadVerificationScreenshot(
      requestId,
      screenshot.buffer,
      screenshot.originalname,
      screenshot.mimetype,
    );

    return {
      success: true,
      message: 'اسکرین‌شات با موفقیت آپلود شد و در صف بررسی قرار گرفت. نتیجه بررسی ظرف 24 ساعت اعلام خواهد شد',
      verificationRequest: {
        id: (updatedRequest as any)._id.toString(),
        instagramUsername: updatedRequest.instagramUsername,
        method: updatedRequest.method,
        status: updatedRequest.status,
        screenshotUrl: updatedRequest.screenshotUrl,
        createdAt: updatedRequest.createdAt,
        updatedAt: updatedRequest.updatedAt,
      },
    };
  }
}
