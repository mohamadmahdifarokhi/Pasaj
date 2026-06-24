import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Content, ContentDocument } from '../schemas/content.schema';
import { User, UserDocument } from '../schemas/user.schema';
import { ContentIndexingService } from '../search/content-indexing.service';

export interface ContentListOptions {
  page?: number;
  limit?: number;
  status?: 'processing' | 'ready' | 'failed';
  visibility?: 'public' | 'private' | 'unlisted';
}

export interface UpdateContentDto {
  title?: string;
  description?: string;
  tags?: string[];
  category?: string;
  visibility?: 'public' | 'private' | 'unlisted';
  status?: 'processing' | 'ready' | 'failed';
}

export interface PaginatedContentResponse {
  items: ContentDocument[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

@Injectable()
export class ContentService {
  private readonly logger = new Logger(ContentService.name);

  constructor(
    @InjectModel(Content.name) private contentModel: Model<ContentDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private readonly contentIndexingService: ContentIndexingService,
  ) {}

  /** Base URL of this API without a trailing /api. */
  private apiBase(): string {
    return (process.env.API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
  }

  /**
   * Normalize Persian/Arabic text for matching: fold letter variants, strip
   * diacritics/ZWNJ, fold digits, lowercase. Mirrors the frontend normalizer.
   */
  private normalizeForSearch(input: string): string {
    if (!input) return '';
    let s = input.toLowerCase();
    const fa = '۰۱۲۳۴۵۶۷۸۹';
    const ar = '٠١٢٣٤٥٦٧٨٩';
    s = s.replace(/[۰-۹٠-٩]/g, (ch) => {
      const p = fa.indexOf(ch);
      if (p !== -1) return String(p);
      const a = ar.indexOf(ch);
      return a !== -1 ? String(a) : ch;
    });
    return s
      .replace(/[يىئ]/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/[أإآا]/g, 'ا')
      .replace(/[ةۀ]/g, 'ه')
      .replace(/ؤ/g, 'و')
      .replace(/[\u064B-\u0652]/g, '')
      .replace(/\u0640/g, '')
      .replace(/[\u200B-\u200F\u202A-\u202E]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /** Escape a string for safe use inside a RegExp. */
  private escapeRegExp(s: string): string {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Find user IDs whose username/displayName matches the query (so explore
   * search can surface a store's content by its handle).
   */
  private async findUserIdsMatching(q: string): Promise<Types.ObjectId[]> {
    const norm = this.normalizeForSearch(q);
    if (!norm) return [];
    const terms = norm.split(' ').filter((t) => t.length >= 2).slice(0, 5);
    if (terms.length === 0) return [];
    const userCol = this.userModel.collection;
    const ors = terms.map((t) => ({
      $or: [
        { username: { $regex: this.escapeRegExp(t), $options: 'i' } },
        { displayName: { $regex: this.escapeRegExp(t), $options: 'i' } },
      ],
    }));
    const users = await userCol
      .find({ $or: ors.flatMap((o) => o.$or) }, { projection: { _id: 1 } })
      .limit(200)
      .toArray();
    return users.map((u: any) => u._id);
  }

  /**
   * Build a Mongo $or clause for a free-text query across content fields.
   * Each query term is matched independently (AND-of-ORs would be stricter;
   * here we use a broad OR so the client-side ranker can re-order by relevance).
   */
  private buildSearchOr(q: string, userIds: Types.ObjectId[]): any[] {
    const norm = this.normalizeForSearch(q);
    const terms = norm.split(' ').filter((t) => t.length >= 2).slice(0, 6);
    const or: any[] = [];
    const fields = ['title', 'description', 'caption', 'category', 'tags', 'products.name'];
    for (const t of terms) {
      const rx = { $regex: this.escapeRegExp(t), $options: 'i' };
      for (const f of fields) or.push({ [f]: rx });
    }
    // Also match the raw (un-normalized) query for exact phrases.
    const raw = q.trim();
    if (raw.length >= 2) {
      const rx = { $regex: this.escapeRegExp(raw), $options: 'i' };
      or.push({ title: rx }, { description: rx }, { caption: rx });
    }
    if (userIds.length > 0) {
      or.push({ userId: { $in: userIds } });
    }
    return or;
  }

  /**
   * Rewrite a raw content document's media URLs into browser-usable URLs.
   *
   * - Local files (/api/uploads/...) become absolute.
   * - Instagram CDN images are proxied through /api/media-proxy (buffered).
   * - Instagram CDN videos are streamed through /api/media-proxy/video, which
   *   supports HTTP Range requests so <video> can play AND seek.
   *
   * For video posts, `media.original.url`/`cdnUrl` are normalised to the
   * playable source (preferring sourceMetadata.videoUrl), so the frontend can
   * rely on a single field regardless of how the post was imported.
   */
  private rewriteMediaUrls(obj: any): any {
    if (!obj?.media) return obj;
    const apiBase = this.apiBase();
    const isInstagram = (url: string) => url.includes('cdninstagram.com') || url.includes('fbcdn.net');

    const rewriteImage = (url?: string) => {
      if (!url) return url;
      if (url.startsWith('/api/uploads/')) return `${apiBase}${url}`;
      if (isInstagram(url)) return `${apiBase}/api/media-proxy?url=${encodeURIComponent(url)}`;
      return url;
    };
    const rewriteVideo = (url?: string) => {
      if (!url) return url;
      if (url.startsWith('/api/uploads/')) return `${apiBase}${url}`;
      if (isInstagram(url)) return `${apiBase}/api/media-proxy/video?url=${encodeURIComponent(url)}`;
      return url;
    };

    if (obj.media.thumbnail) obj.media.thumbnail = rewriteImage(obj.media.thumbnail);

    const isVideo = obj.type === 'video';
    if (isVideo) {
      // Prefer the explicit playable video URL captured at import time.
      const rawPlayable =
        obj.sourceMetadata?.videoUrl || obj.media.original?.url || obj.media.original?.cdnUrl || '';
      const playable = rewriteVideo(rawPlayable);
      if (obj.media.original) {
        obj.media.original.url = playable;
        obj.media.original.cdnUrl = playable;
      }
      if (obj.sourceMetadata?.videoUrl) obj.sourceMetadata.videoUrl = playable;
    } else {
      if (obj.media.original?.url) obj.media.original.url = rewriteImage(obj.media.original.url);
      if (obj.media.original?.cdnUrl) obj.media.original.cdnUrl = rewriteImage(obj.media.original.cdnUrl);
    }
    return obj;
  }

  /**
   * Get public content from ALL users for the explore/landing page.
   * No auth required. Returns items sorted by createdAt desc.
   */
  async getExploreContent(options: {
    page?: number;
    limit?: number;
    category?: string;
    type?: 'image' | 'video';
    q?: string;
  }): Promise<PaginatedContentResponse> {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(50, Math.max(1, options.limit || 21));
    const skip = (page - 1) * limit;

    const query: any = {
      status: 'ready',
      visibility: 'public',
    };

    if (options.category) {
      query.category = options.category;
    }
    if (options.type) {
      query.type = options.type;
    }

    // Server-side text search so results span the whole catalogue, not just
    // the page the client happens to have fetched. Persian-normalized,
    // diacritic/ZWNJ-insensitive, matched across the most relevant fields
    // (including the post owner's username).
    if (options.q && options.q.trim()) {
      const matchedUserIds = await this.findUserIdsMatching(options.q);
      const or = this.buildSearchOr(options.q, matchedUserIds);
      if (or.length > 0) query.$or = or;
    }

    try {
      const rawCol = this.contentModel.collection;
      const [rawItems, total] = await Promise.all([
        rawCol.find(query).sort({ publishedAt: -1, createdAt: -1 }).skip(skip).limit(limit).toArray(),
        rawCol.countDocuments(query),
      ]);

      // Rewrite URLs and add username
      const userIds = [...new Set(rawItems.map((d: any) => d.userId?.toString()))];
      // Batch fetch usernames
      const userCol = this.userModel.collection;
      const users = await userCol.find({ _id: { $in: userIds.map(id => new Types.ObjectId(id)) } }).toArray();
      const userMap = new Map(users.map((u: any) => [u._id.toString(), u.username || '']));

      const proxiedItems = rawItems.map((doc: any) => {
        const obj = { ...doc, _id: doc._id?.toString(), id: doc._id?.toString() };
        obj.username = userMap.get(doc.userId?.toString()) || '';
        return this.rewriteMediaUrls(obj);
      });

      const hasMore = skip + proxiedItems.length < total;

      this.logger.log(`Explore: fetched ${proxiedItems.length} items (page ${page}, total ${total})`);

      return {
        items: proxiedItems as any[],
        total,
        page,
        limit,
        hasMore,
      };
    } catch (error: any) {
      this.logger.error('Failed to fetch explore content', error?.stack);
      throw error;
    }
  }

  /**
   * Get content by username with pagination
   * Requirements:
   * - 6.2: Display all Content_Items in reverse chronological order
   * - 6.6: Implement infinite scroll loading 20 Content_Items per page
   */
  async getContentByUsername(
    username: string,
    options: ContentListOptions = {},
  ): Promise<PaginatedContentResponse> {
    // Find user by username
    const user = await this.userModel.findOne({ username }).exec();

    if (!user) {
      throw new NotFoundException('کاربر یافت نشد');
    }

    return this.getContentByUserId(user._id.toString(), options);
  }

  /**
   * Get content by userId with pagination
   * Requirements:
   * - 6.2: Display all Content_Items in reverse chronological order
   * - 6.6: Implement infinite scroll loading 20 Content_Items per page
   */
  async getContentByUserId(
    userId: string,
    options: ContentListOptions = {},
  ): Promise<PaginatedContentResponse> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    // Default pagination values
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(50, Math.max(1, options.limit || 20)); // Default 20, max 50
    const skip = (page - 1) * limit;

    // Build query
    const query: any = {
      userId: new Types.ObjectId(userId),
    };

    // Filter by status (default to 'ready' for public viewing)
    if (options.status) {
      query.status = options.status;
    } else {
      query.status = 'ready';
    }

    // Filter by visibility (default to 'public' for public viewing)
    if (options.visibility) {
      query.visibility = options.visibility;
    } else {
      query.visibility = 'public';
    }

    try {
      // Execute query with pagination
      // Sort by publishedAt (original post date) for correct chronological order
      // Falls back to createdAt for posts without publishedAt
      const rawCol = this.contentModel.collection;
      const [rawItems, total] = await Promise.all([
        rawCol.find(query).sort({ publishedAt: -1, createdAt: -1 }).skip(skip).limit(limit).toArray(),
        rawCol.countDocuments(query),
      ]);

      // Rewrite URLs: make local paths absolute, proxy Instagram CDN
      const proxiedItems = rawItems.map((doc: any) => {
        const obj = { ...doc, _id: doc._id?.toString() };
        return this.rewriteMediaUrls(obj);
      });

      const hasMore = skip + proxiedItems.length < total;

      this.logger.log(
        `Fetched ${proxiedItems.length} content items for user ${userId} (page ${page}, total ${total})`,
      );

      return {
        items: proxiedItems as any[],
        total,
        page,
        limit,
        hasMore,
      };
    } catch (error: any) {
      this.logger.error(`Failed to fetch content for user ${userId}`, error?.stack);
      throw error;
    }
  }

  /**
   * Get single content item by ID
   * Uses raw collection query to ensure all fields (including instagramCommentsData) are returned
   */
  async getContentById(contentId: string): Promise<any> {
    if (!Types.ObjectId.isValid(contentId)) {
      throw new BadRequestException('شناسه محتوا نامعتبر است');
    }

    // Use raw collection to avoid Mongoose stripping unschema'd fields
    const rawCol = this.contentModel.collection;
    const doc = await rawCol.findOne({ _id: new Types.ObjectId(contentId) });

    if (!doc) {
      throw new NotFoundException('محتوا یافت نشد');
    }

    // Rewrite media URLs (handles images + range-streamed videos)
    const obj: any = { ...doc, _id: doc._id?.toString(), id: doc._id?.toString() };
    return this.rewriteMediaUrls(obj);
  }

  /**
   * Increment view count for content
   */
  async incrementViews(contentId: string, isUnique: boolean = false): Promise<void> {
    if (!Types.ObjectId.isValid(contentId)) {
      throw new BadRequestException('شناسه محتوا نامعتبر است');
    }

    const updateFields: any = {
      $inc: {
        'analytics.views': 1,
      },
    };

    if (isUnique) {
      updateFields.$inc['analytics.uniqueViews'] = 1;
    }

    await this.contentModel.updateOne({ _id: new Types.ObjectId(contentId) }, updateFields).exec();
  }

  /**
   * Increment internal engagement counters (likes, saves, shares, comments)
   */
  async incrementEngagement(
    contentId: string,
    field: 'likes' | 'saves' | 'shares' | 'comments',
  ): Promise<{ [key: string]: number }> {
    if (!Types.ObjectId.isValid(contentId)) {
      throw new BadRequestException('شناسه محتوا نامعتبر است');
    }

    // Use the raw collection to avoid Mongoose 8 ObjectId cast issues.
    const rawCol = (this.contentModel as any).collection;
    const updated = await rawCol.findOneAndUpdate(
      { _id: new Types.ObjectId(contentId) },
      { $inc: { [`analytics.${field}`]: 1 } },
      { returnDocument: 'after' },
    );

    const doc = updated?.value ?? updated;
    if (!doc) {
      throw new NotFoundException('محتوا یافت نشد');
    }

    return { [field]: doc.analytics?.[field] ?? 0 };
  }

  /**
   * Add a comment made on the Pasaj platform. Stored in `siteComments` and
   * reflected in the `analytics.comments` counter.
   */
  async addSiteComment(
    contentId: string,
    comment: { userId?: string; username: string; text: string },
  ): Promise<{ username: string; text: string; createdAt: Date }> {
    if (!Types.ObjectId.isValid(contentId)) {
      throw new BadRequestException('شناسه محتوا نامعتبر است');
    }
    const text = (comment.text || '').trim();
    if (!text) {
      throw new BadRequestException('متن نظر خالی است');
    }
    const entry = {
      userId: comment.userId && Types.ObjectId.isValid(comment.userId) ? new Types.ObjectId(comment.userId) : undefined,
      username: comment.username || 'کاربر',
      text: text.slice(0, 1000),
      createdAt: new Date(),
    };
    const rawCol = (this.contentModel as any).collection;
    const updated = await rawCol.findOneAndUpdate(
      { _id: new Types.ObjectId(contentId) },
      { $push: { siteComments: entry }, $inc: { 'analytics.comments': 1 } },
      { returnDocument: 'after' },
    );
    const doc = updated?.value ?? updated;
    if (!doc) {
      throw new NotFoundException('محتوا یافت نشد');
    }
    return { username: entry.username, text: entry.text, createdAt: entry.createdAt };
  }

  /**
   * Update a content item and re-index it in Typesense.
   * Requirements:
   * - 7.1: Index content with Persian text
   * - 7.8: Update index within 30 seconds of changes
   *
   * @param contentId - The ID of the content to update
   * @param userId - The ID of the user performing the update (for ownership check)
   * @param dto - The fields to update
   */
  async updateContent(
    contentId: string,
    userId: string,
    dto: UpdateContentDto,
  ): Promise<ContentDocument> {
    if (!Types.ObjectId.isValid(contentId)) {
      throw new BadRequestException('شناسه محتوا نامعتبر است');
    }

    const content = await this.contentModel.findById(contentId).exec();

    if (!content) {
      throw new NotFoundException('محتوا یافت نشد');
    }

    if (content.userId.toString() !== userId) {
      throw new BadRequestException('دسترسی غیرمجاز');
    }

    // Apply updates
    if (dto.title !== undefined) { content.title = dto.title; (content as any).userEdited = { ...(content as any).userEdited, title: true }; }
    if (dto.description !== undefined) { content.description = dto.description; (content as any).userEdited = { ...(content as any).userEdited, description: true }; }
    if (dto.tags !== undefined) { content.tags = dto.tags; (content as any).userEdited = { ...(content as any).userEdited, tags: true }; }
    if (dto.category !== undefined) { content.category = dto.category; (content as any).userEdited = { ...(content as any).userEdited, category: true }; }
    if (dto.visibility !== undefined) content.visibility = dto.visibility;
    if (dto.status !== undefined) content.status = dto.status;

    const updated = await content.save();

    // Re-index in Typesense within 30 seconds (Requirement 7.8)
    await this.indexContent(updated);

    this.logger.log(`Content updated and re-indexed: ${contentId}`);
    return updated;
  }

  /**
   * Delete a content item and remove it from the Typesense index.
   * Requirements:
   * - 7.8: Update index within 30 seconds of changes
   *
   * @param contentId - The ID of the content to delete
   * @param userId - The ID of the user performing the deletion (for ownership check)
   */
  async deleteContent(contentId: string, userId: string): Promise<void> {
    if (!Types.ObjectId.isValid(contentId)) {
      throw new BadRequestException('شناسه محتوا نامعتبر است');
    }

    const content = await this.contentModel.findById(contentId).exec();

    if (!content) {
      throw new NotFoundException('محتوا یافت نشد');
    }

    if (content.userId.toString() !== userId) {
      throw new BadRequestException('دسترسی غیرمجاز');
    }

    await this.contentModel.deleteOne({ _id: new Types.ObjectId(contentId) }).exec();

    // Remove from Typesense index within 30 seconds (Requirement 7.8)
    await this.removeContentFromIndex(contentId);

    this.logger.log(`Content deleted and removed from index: ${contentId}`);
  }

  // ─── Search Index Integration ─────────────────────────────────────────────

  /**
   * Index a content document in Typesense.
   * Enqueues the operation so the index is updated within 30 seconds (Requirement 7.8).
   *
   * @param content - The content document to index
   */
  async indexContent(content: ContentDocument): Promise<void> {
    try {
      await this.contentIndexingService.scheduleIndex({
        id: content._id.toString(),
        userId: content.userId.toString(),
        title: content.title,
        description: content.description,
        type: content.type,
        tags: content.tags ?? [],
        category: content.category,
        createdAt: (content as any).createdAt ?? new Date(),
        viewCount: content.analytics?.views ?? 0,
      });
    } catch (error) {
      // Log but do not throw — indexing failures must not break content operations
      this.logger.error(`Failed to schedule index for content ${content._id}`, error);
    }
  }

  /**
   * Remove a content document from the Typesense index.
   * Enqueues the operation so the index is updated within 30 seconds (Requirement 7.8).
   *
   * @param contentId - The ID of the content to remove
   */
  async removeContentFromIndex(contentId: string): Promise<void> {
    try {
      await this.contentIndexingService.scheduleDelete(contentId);
    } catch (error) {
      this.logger.error(`Failed to schedule index delete for content ${contentId}`, error);
    }
  }
}
