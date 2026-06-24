import { Controller, Get, Post, Patch, Delete, Param, Query, Body, Request, ParseIntPipe, DefaultValuePipe, HttpCode, HttpStatus, UseGuards } from '@nestjs/common';
import { ContentService, ContentListOptions, UpdateContentDto } from './content.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CsrfGuard } from '../auth/guards/csrf.guard';

@Controller('content')
export class ContentController {
  constructor(private readonly contentService: ContentService) {}

  /**
   * GET /api/content/explore — public explore endpoint
   * Returns public content from ALL users for the landing page.
   * No auth required.
   */
  @Get('explore')
  async getExploreContent(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(21), ParseIntPipe) limit: number,
    @Query('category') category?: string,
    @Query('type') type?: 'image' | 'video',
    @Query('q') q?: string,
  ) {
    return this.contentService.getExploreContent({ page, limit: Math.min(limit, 50), category, type, q });
  }

  /**
   * Get content by username with pagination
   * Requirements:
   * - 6.2: Display all Content_Items in reverse chronological order
   * - 6.6: Implement infinite scroll loading 20 Content_Items per page
   *
   * Query parameters:
   * - page: Page number (default: 1)
   * - limit: Items per page (default: 20, max: 50)
   * - status: Filter by status (optional)
   * - visibility: Filter by visibility (optional)
   */
  @Get('user/:username')
  async getContentByUsername(
    @Param('username') username: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('status') status?: 'processing' | 'ready' | 'failed',
    @Query('visibility') visibility?: 'public' | 'private' | 'unlisted',
  ) {
    const options: ContentListOptions = {
      page,
      limit,
      status,
      visibility,
    };

    return this.contentService.getContentByUsername(username, options);
  }

  /**
   * Get single content item by ID
   */
  @Get(':id')
  async getContentById(@Param('id') id: string) {
    return this.contentService.getContentById(id);
  }

  /**
   * Like a content item (internal platform like)
   */
  @Post(':id/like')
  @HttpCode(HttpStatus.OK)
  async likeContent(@Param('id') id: string) {
    return this.contentService.incrementEngagement(id, 'likes');
  }

  /**
   * Save a content item (internal platform save/bookmark)
   */
  @Post(':id/save')
  @HttpCode(HttpStatus.OK)
  async saveContent(@Param('id') id: string) {
    return this.contentService.incrementEngagement(id, 'saves');
  }

  /**
   * Share a content item (internal platform share)
   */
  @Post(':id/share')
  @HttpCode(HttpStatus.OK)
  async shareContent(@Param('id') id: string) {
    return this.contentService.incrementEngagement(id, 'shares');
  }

  /**
   * Add a comment on Pasaj (requires login). Stored alongside Instagram
   * comments and merged in the UI.
   */
  @Post(':id/comment')
  @UseGuards(JwtAuthGuard, CsrfGuard)
  @HttpCode(HttpStatus.CREATED)
  async commentContent(
    @Param('id') id: string,
    @Request() req: any,
    @Body() body: { text: string },
  ) {
    const userId = req.user.userId || req.user._id?.toString();
    const username = req.user.profile?.displayName || req.user.username || 'کاربر';
    const comment = await this.contentService.addSiteComment(id, { userId, username, text: body?.text });
    return { success: true, comment };
  }

  /**
   * PATCH /api/content/:id — update content (title, description, visibility, etc.)
   * User edits are flagged so sync won't overwrite them.
   */
  @Patch(':id')
  @UseGuards(JwtAuthGuard, CsrfGuard)
  @HttpCode(HttpStatus.OK)
  async updateContent(
    @Param('id') id: string,
    @Request() req: any,
    @Body() body: UpdateContentDto,
  ) {
    const userId = req.user.userId || req.user._id?.toString();
    const updated = await this.contentService.updateContent(id, userId, body);
    return { success: true, content: updated };
  }

  /**
   * DELETE /api/content/:id — delete content
   */
  @Delete(':id')
  @UseGuards(JwtAuthGuard, CsrfGuard)
  @HttpCode(HttpStatus.OK)
  async deleteContent(
    @Param('id') id: string,
    @Request() req: any,
  ) {
    const userId = req.user.userId || req.user._id?.toString();
    await this.contentService.deleteContent(id, userId);
    return { success: true, message: 'محتوا حذف شد' };
  }
}
