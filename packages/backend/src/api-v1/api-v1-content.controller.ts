import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Req,
  HttpCode,
  HttpStatus,
  UseGuards,
  UsePipes,
  ValidationPipe,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiKeyAuthGuard } from '../api-keys/api-key-auth.guard';
import { ContentService } from '../content/content.service';

/**
 * V1 Content API Controller
 *
 * Provides content management endpoints for Enterprise API consumers.
 * All endpoints require a valid API key (Bearer token).
 *
 * Requirements: 20.6, 20.9, 20.10
 */
@Controller('v1/content')
@UseGuards(ApiKeyAuthGuard)
export class ApiV1ContentController {
  constructor(private readonly contentService: ContentService) {}

  /**
   * GET /api/v1/content
   * List all content for the authenticated API user.
   * Requirements: 20.6
   */
  @Get()
  async listContent(
    @Req() req: Request,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('status') status?: 'processing' | 'ready' | 'failed',
    @Query('visibility') visibility?: 'public' | 'private' | 'unlisted',
  ) {
    const userId = (req as any).apiUserId;
    const result = await this.contentService.getContentByUserId(userId, {
      page,
      limit: Math.min(limit, 100),
      status,
      visibility,
    });

    return {
      data: result.items.map((c: any) => ({
        id: c._id.toString(),
        type: c.type,
        title: c.title,
        description: c.description,
        status: c.status,
        visibility: c.visibility,
        tags: c.tags,
        category: c.category,
        media: c.media,
        analytics: c.analytics,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      })),
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        hasMore: result.hasMore,
      },
    };
  }

  /**
   * GET /api/v1/content/:id
   * Get a single content item by ID.
   * Requirements: 20.6
   */
  @Get(':id')
  async getContent(@Req() req: Request, @Param('id') id: string) {
    const userId = (req as any).apiUserId;
    const content = await this.contentService.getContentById(id);
    return {
      id: (content as any)._id.toString(),
      type: content.type,
      title: content.title,
      description: content.description,
      status: content.status,
      visibility: content.visibility,
      tags: content.tags,
      category: content.category,
      media: content.media,
      analytics: content.analytics,
      createdAt: (content as any).createdAt,
      updatedAt: (content as any).updatedAt,
    };
  }

  /**
   * PUT /api/v1/content/:id
   * Update content metadata (title, description, tags, visibility).
   * Requirements: 20.6
   */
  @Put(':id')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async updateContent(
    @Req() req: Request,
    @Param('id') id: string,
    @Body()
    body: {
      title?: string;
      description?: string;
      tags?: string[];
      category?: string;
      visibility?: 'public' | 'private' | 'unlisted';
    },
  ) {
    const userId = (req as any).apiUserId;
    const updated = await this.contentService.updateContent(id, userId, body);
    return {
      id: (updated as any)._id.toString(),
      title: updated.title,
      description: updated.description,
      tags: updated.tags,
      category: updated.category,
      visibility: updated.visibility,
      status: updated.status,
      updatedAt: (updated as any).updatedAt,
    };
  }

  /**
   * DELETE /api/v1/content/:id
   * Delete a content item.
   * Requirements: 20.6
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteContent(@Req() req: Request, @Param('id') id: string) {
    const userId = (req as any).apiUserId;
    await this.contentService.deleteContent(id, userId);
  }
}
