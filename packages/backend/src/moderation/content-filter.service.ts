import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Content, ContentDocument } from '../schemas/content.schema';
import {
  ModerationRecord,
  ModerationDocument,
  ModerationStatus,
  ModerationAction,
} from '../schemas/moderation.schema';

/**
 * Prohibited keyword list for automated content filtering.
 * This list should be expanded based on Iranian regulations and platform policies.
 * Requirements: 21.9
 */
const PROHIBITED_KEYWORDS: string[] = [
  // Violence
  'خشونت',
  // Explicit terms would be added here based on platform policy
  // Spam patterns
  'کلاهبرداری',
  'فریب',
  'تقلب',
];

export interface FilterResult {
  flagged: boolean;
  matchedKeywords: string[];
  contentId: string;
}

/**
 * ContentFilterService
 *
 * Automated content filtering service that:
 * 1. Scans content title, description, and caption for prohibited keywords
 * 2. Auto-flags matching content for moderation review
 * 3. Maintains a configurable keyword blocklist
 *
 * Requirements: 21.9
 */
@Injectable()
export class ContentFilterService {
  private readonly logger = new Logger(ContentFilterService.name);

  /** In-memory keyword list (could be loaded from DB/config in production) */
  private prohibitedKeywords: Set<string> = new Set(
    PROHIBITED_KEYWORDS.map((k) => k.toLowerCase()),
  );

  constructor(
    @InjectModel(Content.name)
    private readonly contentModel: Model<ContentDocument>,
    @InjectModel(ModerationRecord.name)
    private readonly moderationModel: Model<ModerationDocument>,
  ) {}

  /**
   * Scan a content item for prohibited keywords.
   * If matches are found, auto-create a moderation flag.
   *
   * Requirements: 21.9
   */
  async scanContent(contentId: string): Promise<FilterResult> {
    const content = await this.contentModel.findById(contentId).exec();
    if (!content) {
      return { flagged: false, matchedKeywords: [], contentId };
    }

    const textToScan = [
      content.title,
      content.description,
      content.caption,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const matchedKeywords: string[] = [];
    for (const keyword of this.prohibitedKeywords) {
      if (textToScan.includes(keyword)) {
        matchedKeywords.push(keyword);
      }
    }

    if (matchedKeywords.length > 0) {
      await this.autoFlagContent(content, matchedKeywords);
      this.logger.warn(
        `Content ${contentId} auto-flagged for keywords: ${matchedKeywords.join(', ')}`,
      );
    }

    return { flagged: matchedKeywords.length > 0, matchedKeywords, contentId };
  }

  /**
   * Scan multiple content items (e.g. after bulk import).
   * Requirements: 21.9
   */
  async scanBatch(contentIds: string[]): Promise<FilterResult[]> {
    return Promise.all(contentIds.map((id) => this.scanContent(id)));
  }

  /**
   * Add a keyword to the prohibited list.
   * Requirements: 21.9
   */
  addKeyword(keyword: string): void {
    this.prohibitedKeywords.add(keyword.toLowerCase().trim());
    this.logger.log(`Prohibited keyword added: ${keyword}`);
  }

  /**
   * Remove a keyword from the prohibited list.
   * Requirements: 21.9
   */
  removeKeyword(keyword: string): void {
    this.prohibitedKeywords.delete(keyword.toLowerCase().trim());
    this.logger.log(`Prohibited keyword removed: ${keyword}`);
  }

  /**
   * Get current prohibited keyword list.
   * Requirements: 21.9
   */
  getKeywords(): string[] {
    return Array.from(this.prohibitedKeywords).sort();
  }

  /**
   * Check a text snippet directly against the keyword list (without DB).
   * Useful for real-time validation during content upload.
   * Requirements: 21.9
   */
  checkText(text: string): { flagged: boolean; matchedKeywords: string[] } {
    const lower = text.toLowerCase();
    const matched = Array.from(this.prohibitedKeywords).filter((kw) =>
      lower.includes(kw),
    );
    return { flagged: matched.length > 0, matchedKeywords: matched };
  }

  // ─── Private helpers ──────────────────────────────────────────────────────

  private async autoFlagContent(
    content: ContentDocument,
    matchedKeywords: string[],
  ): Promise<void> {
    const contentId = (content as any)._id;

    // Find or create moderation record
    let record = await this.moderationModel
      .findOne({ contentId })
      .exec();

    if (!record) {
      record = new this.moderationModel({
        contentId,
        contentOwnerId: content.userId,
        status: ModerationStatus.PENDING,
        flagCount: 0,
        isHidden: false,
        auditLog: [],
      });
    }

    // Increment flag count and add audit entry
    record.flagCount += 1;
    record.auditLog.push({
      action: ModerationAction.FLAG,
      performedByRole: 'system',
      reason: `کلمات ممنوعه یافت شد: ${matchedKeywords.join(', ')}`,
      timestamp: new Date(),
    });

    // Auto-hide if 3+ flags (mirroring the manual threshold)
    if (record.flagCount >= 3 && !record.isHidden) {
      record.isHidden = true;
      await this.contentModel.updateOne(
        { _id: contentId },
        { visibility: 'unlisted' },
      ).exec();
    }

    await record.save();
  }
}
