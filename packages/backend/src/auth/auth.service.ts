import {
  Injectable,
  ConflictException,
  InternalServerErrorException,
  UnauthorizedException,
  Logger,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { User, UserDocument } from '../schemas/user.schema';
import { RegisterDto } from './dto/register.dto';
import { EmailService } from './email.service';
import { JwtTokenService, AuthTokens } from './jwt.service';
import { SessionService } from './session.service';
import { StorefrontsService } from '../storefronts/storefronts.service';

export interface LoginResult extends AuthTokens {
  sessionId: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly BCRYPT_COST_FACTOR = 12;

  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private emailService: EmailService,
    private jwtTokenService: JwtTokenService,
    private sessionService: SessionService,
    @Inject(forwardRef(() => StorefrontsService))
    private storefrontsService: StorefrontsService,
  ) {}

  async register(registerDto: RegisterDto): Promise<User> {
    const { email, password, phone, instagramHandle } = registerDto;

    // Check if email already exists
    const existingUser = await this.userModel.findOne({ email }).exec();
    if (existingUser) {
      throw new ConflictException('این ایمیل قبلاً ثبت شده است');
    }

    // Hash password with bcrypt cost factor 12
    const passwordHash = await bcrypt.hash(password, this.BCRYPT_COST_FACTOR);

    // Generate username from email (before @ symbol)
    const emailParts = email.split('@');
    const baseUsername = emailParts[0]?.toLowerCase() || 'user';
    let username = baseUsername;
    let counter = 1;

    // Ensure username uniqueness
    while (await this.userModel.findOne({ username }).exec()) {
      username = `${baseUsername}${counter}`;
      counter++;
    }

    // Create user with Free tier subscription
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
        currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year from now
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

      // Create default storefront for the user
      // Requirements: 6.1, 6.8 - Initialize default storefront on user registration
      try {
        await this.storefrontsService.createDefaultStorefront(
          (savedUser as any)._id.toString(),
          savedUser.username,
          savedUser.profile.displayName,
        );
        this.logger.log(`Default storefront created for user: ${savedUser.username}`);
      } catch (storefrontError: any) {
        this.logger.error(
          `Failed to create storefront for user ${savedUser.username}`,
          storefrontError?.stack,
        );
        // Don't fail registration if storefront creation fails
        // User can create storefront later
      }

      // Send confirmation email asynchronously (non-blocking)
      this.emailService
        .sendConfirmationEmail(savedUser.email, savedUser.username)
        .catch((error: Error) => {
          this.logger.error(
            `Failed to send confirmation email to ${savedUser.email}`,
            error.stack,
          );
        });

      return savedUser;
    } catch (error: any) {
      this.logger.error('Failed to register user', error?.stack);
      if (error?.code === 11000) {
        // Duplicate key error
        throw new ConflictException('این ایمیل یا نام کاربری قبلاً ثبت شده است');
      }
      throw new InternalServerErrorException('خطا در ثبت نام کاربر');
    }
  }

  async validatePassword(plainPassword: string, hashedPassword: string): Promise<boolean> {
    return bcrypt.compare(plainPassword, hashedPassword);
  }

  /**
   * Validate user credentials for login
   */
  async validateUser(email: string, password: string): Promise<UserDocument | null> {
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

  /**
   * Login user and generate tokens with session
   * Requirement: 19.7 - Session management with 7 day expiration
   */
  async login(user: UserDocument, ipAddress: string, userAgent: string): Promise<LoginResult> {
    const userId = (user as any)._id.toString();

    // Generate JWT tokens
    const tokens = await this.jwtTokenService.generateTokens(userId, user.email, user.username);

    // Create session in Redis with 7-day TTL
    const sessionId = await this.sessionService.createSession(
      userId,
      user.email,
      user.username,
      ipAddress,
      userAgent,
    );

    this.logger.log(`User logged in successfully: ${user.email}`);

    return {
      ...tokens,
      sessionId,
    };
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshToken(refreshToken: string): Promise<{ accessToken: string }> {
    try {
      const accessToken = await this.jwtTokenService.refreshAccessToken(refreshToken);
      return { accessToken };
    } catch (error) {
      this.logger.error('Failed to refresh token', error);
      throw new UnauthorizedException('توکن تازه‌سازی نامعتبر است');
    }
  }

  /**
   * Logout user and cleanup session
   * Requirement: 19.7 - Logout with session cleanup
   */
  async logout(sessionId: string): Promise<void> {
    await this.sessionService.deleteSession(sessionId);
    this.logger.log(`User logged out, session deleted: ${sessionId}`);
  }

  /**
   * Logout user from all sessions
   */
  async logoutAllSessions(userId: string): Promise<number> {
    const deletedCount = await this.sessionService.deleteAllUserSessions(userId);
    this.logger.log(`User ${userId} logged out from all sessions: ${deletedCount} sessions deleted`);
    return deletedCount;
  }

  /**
   * Request password reset - generates secure token and sends email
   * Requirements: 19.5, 19.6
   */
  async requestPasswordReset(email: string): Promise<void> {
    const user = await this.userModel.findOne({ email: email.toLowerCase() }).exec();

    // Always return success to prevent email enumeration attacks
    // But only send email if user exists
    if (!user) {
      this.logger.warn(`Password reset requested for non-existent email: ${email}`);
      return;
    }

    // Generate secure reset token using crypto.randomBytes
    const resetToken = crypto.randomBytes(32).toString('hex');

    // Hash the token before storing (security best practice)
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    // Set token expiration to 1 hour from now (Requirement 19.6)
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    try {
      // Store hashed token and expiration in database
      user.passwordReset = {
        token: hashedToken,
        expiresAt,
      };
      await user.save();

      this.logger.log(`Password reset token generated for user: ${user.email}`);

      // Send reset email with unhashed token (user needs this)
      await this.emailService.sendPasswordResetEmail(user.email, resetToken);

      this.logger.log(`Password reset email sent to: ${user.email}`);
    } catch (error: any) {
      this.logger.error(`Failed to process password reset for ${email}`, error?.stack);
      throw new InternalServerErrorException('خطا در پردازش درخواست بازیابی رمز عبور');
    }
  }

  /**
   * Update notification preferences for a user.
   * Requirements: 24.9
   */
  async updateNotificationPreferences(
    userId: string,
    prefs: {
      email?: boolean;
      push?: boolean;
      sms?: boolean;
    },
  ): Promise<{
    email: boolean;
    push: boolean;
    sms: boolean;
  }> {
    const user = await this.userModel.findById(userId).exec();
    if (!user) {
      throw new NotFoundException('کاربر یافت نشد');
    }

    // Merge with existing preferences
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

  /**
   * Get notification preferences for a user.
   * Requirements: 24.9
   */
  async getNotificationPreferences(userId: string): Promise<{
    email: boolean;
    push: boolean;
    sms: boolean;
  }> {
    const user = await this.userModel.findById(userId).select('settings').lean();
    if (!user) {
      throw new NotFoundException('کاربر یافت نشد');
    }

    return user.settings?.notifications ?? { email: true, push: true, sms: false };
  }

  /**
   * Get a user's contact info (phone/email) and current verification flags.
   * Used by the OTP send/verify endpoints.
   */
  async getContactInfo(userId: string): Promise<{
    email: string;
    phone: string;
    emailVerified: boolean;
    phoneVerified: boolean;
  }> {
    const user = await this.userModel
      .findById(userId)
      .select('email phone emailVerified phoneVerified')
      .lean();
    if (!user) {
      throw new NotFoundException('کاربر یافت نشد');
    }
    return {
      email: user.email,
      phone: user.phone,
      emailVerified: !!user.emailVerified,
      phoneVerified: !!user.phoneVerified,
    };
  }

  /**
   * Mark a user's phone or email as verified after a successful OTP check.
   */
  async markContactVerified(userId: string, channel: 'phone' | 'email'): Promise<void> {
    const field = channel === 'phone' ? 'phoneVerified' : 'emailVerified';
    await this.userModel.updateOne({ _id: userId }, { $set: { [field]: true } }).exec();
    this.logger.log(`User ${userId} ${channel} marked as verified`);
  }

  /**
   * Confirm password reset - validates token and updates password
   * Requirements: 19.5, 19.6
   */
  async confirmPasswordReset(token: string, newPassword: string): Promise<void> {
    // Hash the provided token to compare with stored hash
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    // Find user with matching token that hasn't expired
    const user = await this.userModel
      .findOne({
        'passwordReset.token': hashedToken,
        'passwordReset.expiresAt': { $gt: new Date() }, // Token not expired
      })
      .exec();

    if (!user) {
      this.logger.warn('Invalid or expired password reset token used');
      throw new BadRequestException('توکن بازیابی نامعتبر یا منقضی شده است');
    }

    try {
      // Hash new password with bcrypt cost factor 12
      const passwordHash = await bcrypt.hash(newPassword, this.BCRYPT_COST_FACTOR);

      // Update password and clear reset token
      user.passwordHash = passwordHash;
      user.passwordReset = undefined;
      await user.save();

      this.logger.log(`Password reset successful for user: ${user.email}`);
    } catch (error: any) {
      this.logger.error(`Failed to reset password for user ${user.email}`, error?.stack);
      throw new InternalServerErrorException('خطا در تنظیم رمز عبور جدید');
    }
  }
}
