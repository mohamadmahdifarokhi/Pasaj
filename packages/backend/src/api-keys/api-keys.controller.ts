import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  Body,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiKeysService } from './api-keys.service';
import { CreateApiKeyDto } from './dto/create-api-key.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { FeatureAccessGuard, RequiresFeature } from '../subscription/guards/feature-access.guard';
import { UserDocument } from '../schemas/user.schema';

/**
 * ApiKeysController
 * Provides endpoints to create, list, and revoke API keys.
 * Restricted to Enterprise tier users via FeatureAccessGuard.
 * Requirements: 20.1, 20.3
 */
@Controller('api-keys')
@UseGuards(JwtAuthGuard, FeatureAccessGuard)
@RequiresFeature('apiAccess')
export class ApiKeysController {
  constructor(private readonly apiKeysService: ApiKeysService) {}

  /**
   * POST /api/api-keys
   * Generate a new API key.
   * The full key is returned only in this response.
   * Requirements: 20.3
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async createApiKey(
    @Req() req: Request & { user: UserDocument },
    @Body() createApiKeyDto: CreateApiKeyDto,
  ) {
    const userId = (req.user as any)._id.toString();
    const result = await this.apiKeysService.createApiKey(userId, createApiKeyDto.name);

    return {
      id: result.id,
      key: result.key, // Full key — shown only once
      keyPrefix: result.keyPrefix,
      name: result.name,
      createdAt: result.createdAt,
      message:
        'کلید API با موفقیت ایجاد شد. این کلید را در جای امنی ذخیره کنید — دیگر نمایش داده نخواهد شد.',
    };
  }

  /**
   * GET /api/api-keys
   * List all active API keys for the authenticated user.
   * Only the prefix (first 8 chars) is returned, not the full key.
   * Requirements: 20.1
   */
  @Get()
  async listApiKeys(@Req() req: Request & { user: UserDocument }) {
    const userId = (req.user as any)._id.toString();
    const keys = await this.apiKeysService.listApiKeys(userId);

    return { apiKeys: keys };
  }

  /**
   * DELETE /api/api-keys/:id
   * Revoke an API key by ID.
   * Requirements: 20.1
   */
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async revokeApiKey(
    @Req() req: Request & { user: UserDocument },
    @Param('id') keyId: string,
  ) {
    const userId = (req.user as any)._id.toString();
    await this.apiKeysService.revokeApiKey(userId, keyId);

    return { message: 'کلید API با موفقیت لغو شد' };
  }
}
