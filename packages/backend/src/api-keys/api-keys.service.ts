import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as crypto from 'crypto';
import { ApiKey, ApiKeyDocument } from '../schemas/api-key.schema';

/**
 * ApiKeysService
 * Handles generation, listing, and revocation of API keys for Enterprise users.
 * Requirements: 20.1, 20.3
 */
@Injectable()
export class ApiKeysService {
  private readonly logger = new Logger(ApiKeysService.name);

  constructor(
    @InjectModel(ApiKey.name)
    private readonly apiKeyModel: Model<ApiKeyDocument>,
  ) {}

  /**
   * Generate a new API key for the given user.
   * The raw key is returned ONLY at creation time and is never stored.
   * Requirements: 20.3
   */
  async createApiKey(
    userId: string,
    name: string,
  ): Promise<{ id: string; key: string; keyPrefix: string; name: string; createdAt: Date }> {
    // Generate 32 cryptographically random bytes → 64-char hex string
    const rawKey = crypto.randomBytes(32).toString('hex');

    // First 8 characters used as a display prefix
    const keyPrefix = rawKey.substring(0, 8);

    // SHA-256 hash stored in the database
    const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');

    const apiKey = await this.apiKeyModel.create({
      userId: new Types.ObjectId(userId),
      keyHash,
      keyPrefix,
      name,
      lastUsedAt: null,
      revokedAt: null,
    });

    this.logger.log(`API key created for user ${userId}: prefix=${keyPrefix}`);

    return {
      id: (apiKey as any)._id.toString(),
      key: rawKey, // Returned only once
      keyPrefix,
      name: apiKey.name,
      createdAt: apiKey.createdAt!,
    };
  }

  /**
   * List all active (non-revoked) API keys for a user.
   * The full key is never returned — only the prefix.
   * Requirements: 20.1
   */
  async listApiKeys(userId: string): Promise<
    {
      id: string;
      keyPrefix: string;
      name: string;
      createdAt: Date;
      lastUsedAt: Date | null;
    }[]
  > {
    const keys = await this.apiKeyModel
      .find({
        userId: new Types.ObjectId(userId),
        revokedAt: null,
      })
      .sort({ createdAt: -1 })
      .lean();

    return keys.map((k) => ({
      id: (k as any)._id.toString(),
      keyPrefix: k.keyPrefix,
      name: k.name,
      createdAt: k.createdAt!,
      lastUsedAt: k.lastUsedAt,
    }));
  }

  /**
   * Revoke an API key by setting revokedAt.
   * Only the owning user may revoke their own keys.
   * Requirements: 20.1
   */
  async revokeApiKey(userId: string, keyId: string): Promise<void> {
    const apiKey = await this.apiKeyModel.findById(keyId);

    if (!apiKey) {
      throw new NotFoundException('کلید API یافت نشد');
    }

    if (apiKey.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به حذف این کلید API نیستید');
    }

    if (apiKey.revokedAt) {
      throw new ForbiddenException('این کلید API قبلاً لغو شده است');
    }

    apiKey.revokedAt = new Date();
    await apiKey.save();

    this.logger.log(`API key ${keyId} revoked by user ${userId}`);
  }

  /**
   * Validate an API key presented in a Bearer token.
   * Updates lastUsedAt on successful validation.
   * Returns the userId if valid, null otherwise.
   * Requirements: 20.2
   */
  async validateApiKey(rawKey: string): Promise<string | null> {
    const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');

    const apiKey = await this.apiKeyModel.findOne({
      keyHash,
      revokedAt: null,
    });

    if (!apiKey) {
      return null;
    }

    // Update lastUsedAt asynchronously — don't block the request
    this.apiKeyModel
      .updateOne({ _id: apiKey._id }, { lastUsedAt: new Date() })
      .exec()
      .catch((err) => this.logger.error('Failed to update lastUsedAt', err));

    return apiKey.userId.toString();
  }
}
