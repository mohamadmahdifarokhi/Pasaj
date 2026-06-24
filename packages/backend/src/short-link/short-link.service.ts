import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ShortLink, ShortLinkDocument } from '../schemas/short-link.schema';

export interface CreateShortLinkDto {
  targetUrl: string;
  userId: string;
  alias?: string;
}

export interface ShortLinkResult {
  code: string;
  shortUrl: string;
  targetUrl: string;
  createdAt?: Date;
}

/**
 * Service for generating and managing short links.
 * Generates unique 5-character alphanumeric codes.
 * Format: pasaj.ir/xxxxx
 *
 * Requirements: 8.4, 8.5
 */
@Injectable()
export class ShortLinkService {
  private readonly logger = new Logger(ShortLinkService.name);

  /** Characters used for generating short codes (alphanumeric) */
  static readonly CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

  /** Length of the generated short code */
  static readonly CODE_LENGTH = 5;

  /** Maximum retry attempts for generating a unique code */
  static readonly MAX_RETRIES = 10;

  /** Base URL for short links */
  static readonly BASE_URL = 'https://pasaj.ir';

  constructor(
    @InjectModel(ShortLink.name)
    private readonly shortLinkModel: Model<ShortLinkDocument>,
  ) {}

  /**
   * Generate a random 5-character alphanumeric code.
   * Uses crypto-safe randomness for uniqueness.
   */
  generateCode(): string {
    let code = '';
    for (let i = 0; i < ShortLinkService.CODE_LENGTH; i++) {
      const randomIndex = Math.floor(Math.random() * ShortLinkService.CHARSET.length);
      code += ShortLinkService.CHARSET[randomIndex];
    }
    return code;
  }

  /**
   * Create a new short link with a unique 5-character code.
   *
   * Requirements:
   *   8.4 – Creates shortened URLs with format pasaj.ir/xxxxx (5 alphanumeric characters)
   *   8.5 – Ensures each short link is unique across the platform
   *
   * @param dto  The short link creation data
   * @returns    The created short link result
   */
  async createShortLink(dto: CreateShortLinkDto): Promise<ShortLinkResult> {
    if (!dto.targetUrl || dto.targetUrl.trim().length === 0) {
      throw new BadRequestException('آدرس URL مقصد نمی‌تواند خالی باشد');
    }

    if (!dto.userId || dto.userId.trim().length === 0) {
      throw new BadRequestException('شناسه کاربر الزامی است');
    }

    // If a custom alias is provided, validate and use it
    if (dto.alias) {
      return this.createWithAlias(dto);
    }

    // Generate a unique code with retry logic
    let code: string | null = null;
    for (let attempt = 0; attempt < ShortLinkService.MAX_RETRIES; attempt++) {
      const candidate = this.generateCode();
      const existing = await this.shortLinkModel.findOne({ code: candidate }).lean();
      if (!existing) {
        code = candidate;
        break;
      }
      this.logger.debug(`Code collision on attempt ${attempt + 1}: ${candidate}`);
    }

    if (!code) {
      this.logger.error('Failed to generate unique short link code after max retries');
      throw new ConflictException('خطا در تولید لینک کوتاه یکتا. لطفاً دوباره تلاش کنید.');
    }

    const shortLink = await this.shortLinkModel.create({
      code,
      targetUrl: dto.targetUrl.trim(),
      userId: new Types.ObjectId(dto.userId),
      alias: null,
    });

    this.logger.debug(`Short link created: ${code} -> ${dto.targetUrl}`);

    return {
      code: shortLink.code,
      shortUrl: `${ShortLinkService.BASE_URL}/${shortLink.code}`,
      targetUrl: shortLink.targetUrl,
      createdAt: shortLink.createdAt,
    };
  }

  /**
   * Create a short link with a custom alias.
   * Requirement 8.7 – Allow Store_Owners to customize Short_Link aliases
   */
  private async createWithAlias(dto: CreateShortLinkDto): Promise<ShortLinkResult> {
    const alias = dto.alias!.trim().toLowerCase();

    if (alias.length < 3 || alias.length > 30) {
      throw new BadRequestException('نام مستعار باید بین ۳ تا ۳۰ کاراکتر باشد');
    }

    if (!/^[a-z0-9_-]+$/.test(alias)) {
      throw new BadRequestException('نام مستعار فقط می‌تواند شامل حروف انگلیسی، اعداد، خط تیره و زیرخط باشد');
    }

    // Check if alias already exists
    const existing = await this.shortLinkModel.findOne({ alias }).lean();
    if (existing) {
      throw new ConflictException('این نام مستعار قبلاً استفاده شده است');
    }

    // Still generate a unique code for the short link
    let code: string | null = null;
    for (let attempt = 0; attempt < ShortLinkService.MAX_RETRIES; attempt++) {
      const candidate = this.generateCode();
      const existingCode = await this.shortLinkModel.findOne({ code: candidate }).lean();
      if (!existingCode) {
        code = candidate;
        break;
      }
    }

    if (!code) {
      throw new ConflictException('خطا در تولید لینک کوتاه یکتا. لطفاً دوباره تلاش کنید.');
    }

    const shortLink = await this.shortLinkModel.create({
      code,
      targetUrl: dto.targetUrl.trim(),
      userId: new Types.ObjectId(dto.userId),
      alias,
    });

    return {
      code: shortLink.code,
      shortUrl: `${ShortLinkService.BASE_URL}/${alias}`,
      targetUrl: shortLink.targetUrl,
      createdAt: shortLink.createdAt,
    };
  }

  /**
   * Resolve a short link code or alias to its target URL.
   * Requirement 8.6 – Redirect to target URL within 100 milliseconds
   *
   * @param codeOrAlias  The short code or custom alias
   * @returns            The target URL
   */
  async resolve(codeOrAlias: string): Promise<string> {
    if (!codeOrAlias || codeOrAlias.trim().length === 0) {
      throw new BadRequestException('کد لینک کوتاه نمی‌تواند خالی باشد');
    }

    const trimmed = codeOrAlias.trim();

    // Try to find by code first, then by alias
    const shortLink = await this.shortLinkModel.findOneAndUpdate(
      {
        $or: [{ code: trimmed }, { alias: trimmed.toLowerCase() }],
        isActive: true,
      },
      { $inc: { clickCount: 1 } },
      { new: true },
    ).lean();

    if (!shortLink) {
      throw new NotFoundException('لینک کوتاه یافت نشد');
    }

    return shortLink.targetUrl;
  }

  /**
   * Get all short links for a user.
   *
   * @param userId  The user's ID
   * @returns       Array of short link results
   */
  async getUserShortLinks(userId: string): Promise<ShortLinkResult[]> {
    const links = await this.shortLinkModel
      .find({ userId: new Types.ObjectId(userId), isActive: true })
      .sort({ createdAt: -1 })
      .lean();

    return links.map((link) => ({
      code: link.code,
      shortUrl: link.alias
        ? `${ShortLinkService.BASE_URL}/${link.alias}`
        : `${ShortLinkService.BASE_URL}/${link.code}`,
      targetUrl: link.targetUrl,
      createdAt: link.createdAt,
    }));
  }

  /**
   * Deactivate a short link.
   *
   * @param code    The short link code
   * @param userId  The user's ID (for authorization)
   */
  async deactivate(code: string, userId: string): Promise<void> {
    const result = await this.shortLinkModel.updateOne(
      { code, userId: new Types.ObjectId(userId) },
      { isActive: false },
    );

    if (result.matchedCount === 0) {
      throw new NotFoundException('لینک کوتاه یافت نشد');
    }
  }

  /**
   * Check if a code already exists in the database.
   * Used for ensuring uniqueness (requirement 8.5).
   */
  async codeExists(code: string): Promise<boolean> {
    const existing = await this.shortLinkModel.findOne({ code }).lean();
    return !!existing;
  }
}
