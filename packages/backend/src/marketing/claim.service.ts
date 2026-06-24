import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { randomBytes } from 'crypto';
import * as bcrypt from 'bcrypt';

import { ClaimLead, ClaimLeadDocument } from '../schemas/claim-lead.schema';
import { MarketingConfig, MarketingConfigDocument } from '../schemas/marketing-config.schema';
import { User, UserDocument } from '../schemas/user.schema';
import { Content, ContentDocument } from '../schemas/content.schema';
import { StorefrontsService } from '../storefronts/storefronts.service';
import { ShortLinkService } from '../short-link/short-link.service';
import { WalletService } from '../wallet/wallet.service';
import { ReferralService } from './referral.service';
import { HikerApiService } from '../scraper/hikerapi.service';
import { ApifyInstagramService } from '../scraper/apify-instagram.service';

const BCRYPT_COST = 12;

@Injectable()
export class ClaimService {
  private readonly logger = new Logger(ClaimService.name);

  constructor(
    @InjectModel(ClaimLead.name) private readonly leadModel: Model<ClaimLeadDocument>,
    @InjectModel(MarketingConfig.name) private readonly configModel: Model<MarketingConfigDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Content.name) private readonly contentModel: Model<ContentDocument>,
    private readonly storefrontsService: StorefrontsService,
    private readonly shortLinkService: ShortLinkService,
    private readonly walletService: WalletService,
    private readonly referralService: ReferralService,
    private readonly hikerApi: HikerApiService,
    private readonly apify: ApifyInstagramService,
  ) {}

  // ─── Config ─────────────────────────────────────────────────────────────

  async getConfig(): Promise<MarketingConfigDocument> {
    let config = await this.configModel.findOne({ key: 'global' });
    if (!config) config = await this.configModel.create({ key: 'global' });
    return config;
  }

  // ─── Build a claimable preview ────────────────────────────────────────────

  /**
   * Build (or refresh) a private preview storefront for a public Instagram
   * handle and generate a claim link + outreach message.
   *
   * Consent-first: the preview is created as an UNCLAIMED account with
   * UNLISTED/noindex content. Nothing is published publicly and no active
   * account is created in the owner's name until they claim it.
   */
  async buildPreview(
    instagramUsername: string,
    opts: { createdBy?: string; source?: ClaimLead['source']; note?: string } = {},
  ): Promise<ClaimLeadDocument> {
    const config = await this.getConfig();
    if (!config.claimEnabled) {
      throw new BadRequestException('فلوی ادعای فروشگاه در حال حاضر غیرفعال است');
    }

    const handle = instagramUsername.replace('@', '').trim().toLowerCase();
    if (!handle || !/^[a-z0-9._]{1,30}$/.test(handle)) {
      throw new BadRequestException('نام کاربری اینستاگرام نامعتبر است');
    }

    // Refuse if a real (claimed) account already owns this handle/slug.
    const existingClaimed = await this.userModel
      .findOne({ username: handle, unclaimed: { $ne: true } })
      .lean();
    if (existingClaimed) {
      throw new ConflictException('این فروشگاه قبلاً در پاساژ فعال شده است');
    }

    // Fetch the public profile + posts (no wallet charge — this is outreach).
    const { profile, posts } = await this.fetchPublicPage(handle, config.previewPostCount);
    if (!profile) {
      throw new NotFoundException('پروفایل عمومی اینستاگرام یافت نشد یا خصوصی است');
    }

    // Get or create the placeholder (unclaimed) user that holds the preview.
    let lead = await this.leadModel.findOne({ instagramUsername: handle });
    const previewUser = await this.getOrCreatePreviewUser(handle, profile, opts.source);

    // Ensure a storefront exists for the preview user.
    const storefront = await this.storefrontsService.ensureStorefront(
      (previewUser as any)._id.toString(),
    );

    // Mirror public posts into UNLISTED content (idempotent on instagramId).
    const mirrored = await this.mirrorPosts((previewUser as any)._id, handle, posts);

    // Generate claim credentials + short link.
    const claimCode = await this.generateUniqueClaimCode();
    const claimToken = randomBytes(24).toString('hex');
    const ttlMs = config.claimTokenTtlHours * 60 * 60 * 1000;
    const claimTokenExpiresAt = new Date(Date.now() + ttlMs);

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://pasaj.ir';
    const claimUrl = `${baseUrl}/claim/${claimCode}?token=${claimToken}`;

    let shortLinkCode: string | undefined;
    try {
      const short = await this.shortLinkService.createShortLink({
        targetUrl: claimUrl,
        userId: (previewUser as any)._id.toString(),
      });
      shortLinkCode = short.code;
    } catch (err: any) {
      this.logger.warn(`Short link creation failed for ${handle}: ${err.message}`);
    }

    const shortUrl = shortLinkCode ? `${baseUrl}/${shortLinkCode}` : claimUrl;
    const outreachMessage = this.buildOutreachMessage(
      handle,
      profile.fullName || handle,
      shortUrl,
      config.claimWelcomeCreditIRR,
    );

    const update: Partial<ClaimLead> = {
      status: 'preview_ready',
      previewUserId: (previewUser as any)._id,
      storefrontSlug: storefront.slug,
      claimCode,
      claimToken,
      claimTokenExpiresAt,
      shortLinkCode,
      previewContentCount: mirrored,
      profileSnapshot: {
        fullName: profile.fullName,
        followerCount: profile.followerCount,
        mediaCount: profile.mediaCount,
        profilePicUrl: profile.profilePicUrl,
        biography: profile.biography,
      },
      welcomeCreditIRR: config.claimWelcomeCreditIRR,
      outreachMessage,
      source: opts.source || 'admin',
      createdBy: opts.createdBy ? new Types.ObjectId(opts.createdBy) : undefined,
      note: opts.note,
    };

    if (lead) {
      Object.assign(lead, update);
      await lead.save();
    } else {
      lead = await this.leadModel.create({ instagramUsername: handle, ...update });
    }

    this.logger.log(
      `Preview built for @${handle}: ${mirrored} posts mirrored, claim code ${claimCode}`,
    );
    return lead;
  }

  // ─── Claim flow ────────────────────────────────────────────────────────────

  /** Public lookup of a claim by code (for the /claim/[code] landing page). */
  async getClaimByCode(claimCode: string, token?: string): Promise<{
    instagramUsername: string;
    storefrontSlug?: string;
    previewContentCount: number;
    profileSnapshot?: ClaimLead['profileSnapshot'];
    welcomeCreditIRR: number;
    status: ClaimLead['status'];
    expired: boolean;
  }> {
    const lead = await this.leadModel.findOne({ claimCode: claimCode.trim() });
    if (!lead) throw new NotFoundException('لینک ادعای فروشگاه نامعتبر است');

    // Token check is defence-in-depth; the short, random code is the primary key.
    if (lead.claimToken && token && lead.claimToken !== token) {
      throw new BadRequestException('توکن ادعا نامعتبر است');
    }

    const expired =
      !!lead.claimTokenExpiresAt && lead.claimTokenExpiresAt.getTime() < Date.now();

    return {
      instagramUsername: lead.instagramUsername,
      storefrontSlug: lead.storefrontSlug,
      previewContentCount: lead.previewContentCount,
      profileSnapshot: lead.profileSnapshot,
      welcomeCreditIRR: lead.welcomeCreditIRR,
      status: lead.status,
      expired,
    };
  }

  /**
   * Activate a claimed store: validate the claim, attach the owner's real
   * credentials, flip the account to active, publish mirrored content, grant
   * the welcome credit, and settle any referral.
   */
  async claimStore(params: {
    claimCode: string;
    token?: string;
    email: string;
    password: string;
    phone: string;
    referralCode?: string;
  }): Promise<{ userId: string; username: string; storefrontSlug?: string; welcomeCreditIRR: number }> {
    const { claimCode, token, email, password, phone, referralCode } = params;

    const lead = await this.leadModel.findOne({ claimCode: claimCode.trim() });
    if (!lead) throw new NotFoundException('لینک ادعای فروشگاه نامعتبر است');
    if (lead.status === 'claimed') {
      throw new ConflictException('این فروشگاه قبلاً ادعا و فعال شده است');
    }
    if (lead.claimToken && token && lead.claimToken !== token) {
      throw new BadRequestException('توکن ادعا نامعتبر است');
    }
    if (lead.claimTokenExpiresAt && lead.claimTokenExpiresAt.getTime() < Date.now()) {
      throw new BadRequestException('مهلت این لینک ادعا به پایان رسیده است. لطفاً لینک جدید درخواست کنید.');
    }
    if (!lead.previewUserId) {
      throw new BadRequestException('پیش‌نمایش فروشگاه هنوز ساخته نشده است');
    }

    const emailLc = email.toLowerCase().trim();
    const emailClash = await this.userModel
      .findOne({ email: emailLc, _id: { $ne: lead.previewUserId } })
      .lean();
    if (emailClash) {
      throw new ConflictException('این ایمیل قبلاً ثبت شده است');
    }

    const previewUser = await this.userModel.findById(lead.previewUserId);
    if (!previewUser) throw new NotFoundException('حساب پیش‌نمایش یافت نشد');

    // Attach real owner credentials & activate the account.
    previewUser.email = emailLc;
    previewUser.phone = phone;
    previewUser.passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    previewUser.unclaimed = false;
    if (referralCode) previewUser.referredByCode = referralCode.toUpperCase().trim();
    await previewUser.save();

    const userId = (previewUser as any)._id.toString();

    // Publish the mirrored content (unlisted -> public).
    await this.contentModel.updateMany(
      { userId: previewUser._id, visibility: 'unlisted', source: 'scrape' },
      { $set: { visibility: 'public' } },
    );

    // Grant the welcome wallet credit.
    if (lead.welcomeCreditIRR > 0) {
      try {
        await this.walletService.topUp(
          userId,
          lead.welcomeCreditIRR,
          'اعتبار هدیه فعال‌سازی فروشگاه',
        );
      } catch (err: any) {
        this.logger.error(`Welcome credit failed for ${userId}: ${err.message}`);
      }
    }

    // Settle referral attribution (if any).
    const refCode = referralCode || lead.referralCode;
    if (refCode) {
      try {
        await this.referralService.recordSignup(refCode, userId);
        await this.referralService.qualifyReferral(userId);
      } catch (err: any) {
        this.logger.warn(`Referral settlement failed for ${userId}: ${err.message}`);
      }
    }

    lead.status = 'claimed';
    lead.claimedAt = new Date();
    lead.claimToken = undefined;
    await lead.save();

    this.logger.log(`Store claimed: @${lead.instagramUsername} by ${emailLc}`);
    return {
      userId,
      username: previewUser.username,
      storefrontSlug: lead.storefrontSlug,
      welcomeCreditIRR: lead.welcomeCreditIRR,
    };
  }

  // ─── Admin listing ──────────────────────────────────────────────────────

  async listLeads(
    status?: ClaimLead['status'],
    page = 1,
    limit = 20,
  ): Promise<{ leads: ClaimLeadDocument[]; total: number }> {
    const filter = status ? { status } : {};
    const [leads, total] = await Promise.all([
      this.leadModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      this.leadModel.countDocuments(filter),
    ]);
    return { leads, total };
  }

  async markContacted(
    leadId: string,
    channel: ClaimLead['outreachChannel'],
  ): Promise<ClaimLeadDocument> {
    const lead = await this.leadModel.findById(leadId);
    if (!lead) throw new NotFoundException('لید یافت نشد');
    if (lead.status === 'preview_ready') lead.status = 'contacted';
    lead.outreachChannel = channel;
    lead.contactedAt = new Date();
    await lead.save();
    return lead;
  }

  async getFunnelStats(): Promise<Record<ClaimLead['status'], number> & { conversionRate: number }> {
    const rows = await this.leadModel.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    const counts: any = { pending: 0, preview_ready: 0, contacted: 0, claimed: 0, rejected: 0 };
    for (const r of rows) counts[r._id] = r.count;
    const reachable = counts.contacted + counts.claimed;
    counts.conversionRate = reachable > 0 ? Math.round((counts.claimed / reachable) * 100) : 0;
    return counts;
  }

  // ─── Internals ──────────────────────────────────────────────────────────

  private async fetchPublicPage(
    handle: string,
    maxPosts: number,
  ): Promise<{
    profile: {
      fullName: string;
      followerCount: number;
      mediaCount: number;
      profilePicUrl: string;
      biography: string;
    } | null;
    posts: Array<{
      instagramId: string;
      type: 'image' | 'video';
      url: string;
      displayUrl: string;
      videoUrl?: string;
      caption: string;
      timestamp: Date;
      likesCount: number;
      commentsCount: number;
      viewsCount: number;
    }>;
  }> {
    // Prefer HikerAPI (production), fall back to Apify.
    if (this.hikerApi.isConfigured) {
      const p = await this.hikerApi.getUserProfile(handle);
      if (!p || p.isPrivate) return { profile: null, posts: [] };
      const posts = await this.hikerApi.getAllUserPosts(p.pk, maxPosts);
      return {
        profile: {
          fullName: p.fullName,
          followerCount: p.followerCount,
          mediaCount: p.mediaCount,
          profilePicUrl: p.profilePicUrl,
          biography: p.biography,
        },
        posts: posts.map((post) => ({
          instagramId: post.id,
          type: post.type,
          url: post.url,
          displayUrl: post.displayUrl,
          videoUrl: post.videoUrl,
          caption: post.caption,
          timestamp: post.timestamp,
          likesCount: post.likesCount,
          commentsCount: post.commentsCount,
          viewsCount: post.viewsCount,
        })),
      };
    }

    if (this.apify.isConfigured) {
      const posts = await this.apify.fetchUserPosts(handle, maxPosts);
      if (posts.length === 0) return { profile: null, posts: [] };
      return {
        // Apify post fetch doesn't return a full profile; synthesise a minimal one.
        profile: {
          fullName: handle,
          followerCount: 0,
          mediaCount: posts.length,
          profilePicUrl: '',
          biography: '',
        },
        posts: posts.map((post) => ({
          instagramId: post.instagramId,
          type: post.type,
          url: post.url,
          displayUrl: post.displayUrl,
          videoUrl: post.videoUrl,
          caption: post.caption,
          timestamp: post.timestamp,
          likesCount: post.likesCount,
          commentsCount: post.commentsCount,
          viewsCount: 0,
        })),
      };
    }

    this.logger.warn('No Instagram source configured (HikerAPI/Apify) — cannot build preview');
    return { profile: null, posts: [] };
  }

  private async getOrCreatePreviewUser(
    handle: string,
    profile: { fullName: string; biography: string; profilePicUrl: string },
    source?: ClaimLead['source'],
  ): Promise<UserDocument> {
    const existing = await this.userModel.findOne({ username: handle });
    if (existing) {
      if (!existing.unclaimed) {
        throw new ConflictException('این فروشگاه قبلاً در پاساژ فعال شده است');
      }
      return existing;
    }

    // Placeholder credentials: a non-loginable account until claimed.
    // Email is namespaced to avoid clashes; password is random & discarded.
    const placeholderEmail = `unclaimed+${handle}@claim.pasaj.ir`;
    const randomPass = randomBytes(24).toString('hex');
    const passwordHash = await bcrypt.hash(randomPass, BCRYPT_COST);

    const user = new this.userModel({
      email: placeholderEmail,
      username: handle,
      phone: '00000000000',
      passwordHash,
      unclaimed: true,
      profile: {
        displayName: profile.fullName || handle,
        bio: profile.biography || undefined,
        avatar: profile.profilePicUrl || undefined,
      },
      instagram: { username: handle, verified: false },
      subscription: {
        plan: 'free',
        status: 'active',
        currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      },
      settings: {
        language: 'fa',
        timezone: 'Asia/Tehran',
        notifications: { email: false, push: false, sms: false },
      },
    });
    return user.save();
  }

  /** Mirror posts into UNLISTED content; idempotent on instagramId. */
  private async mirrorPosts(
    userId: Types.ObjectId,
    handle: string,
    posts: Array<{
      instagramId: string;
      type: 'image' | 'video';
      url: string;
      displayUrl: string;
      videoUrl?: string;
      caption: string;
      timestamp: Date;
      likesCount: number;
      commentsCount: number;
      viewsCount: number;
    }>,
  ): Promise<number> {
    let count = 0;
    for (const post of posts) {
      try {
        const exists = await this.contentModel
          .findOne({ userId, 'sourceMetadata.instagramId': post.instagramId })
          .lean();
        if (exists) {
          count++;
          continue;
        }
        const mediaUrl =
          (post.type === 'video' ? post.videoUrl : post.displayUrl) ||
          post.displayUrl ||
          post.videoUrl ||
          '';
        await this.contentModel.create({
          userId,
          type: post.type,
          title: post.caption
            ? post.caption.slice(0, 100).replace(/\n/g, ' ')
            : `پست اینستاگرام @${handle}`,
          description: post.caption || '',
          caption: post.caption || '',
          source: 'scrape',
          sourceMetadata: {
            instagramUrl: post.url,
            instagramId: post.instagramId,
            originalCaption: post.caption,
            originalDate: post.timestamp,
            instagramLikes: post.likesCount,
            instagramComments: post.commentsCount,
            instagramViews: post.viewsCount,
            videoUrl: post.videoUrl,
          },
          media: {
            original: { url: mediaUrl, cdnUrl: mediaUrl, size: 0 },
            thumbnail: post.displayUrl || '',
          },
          metadata: {
            resolution: { width: 1080, height: 1080 },
            size: 0,
            format: post.type === 'video' ? 'mp4' : 'jpg',
          },
          products: [],
          tags: this.extractHashtags(post.caption),
          status: 'ready',
          // UNLISTED: visible only via the claim preview, never indexed/listed
          // publicly until the owner claims and activates the store.
          visibility: 'unlisted',
          analytics: {
            views: post.viewsCount || post.likesCount || 0,
            uniqueViews: 0,
            likes: 0,
            comments: 0,
            saves: 0,
            shares: 0,
          },
          publishedAt: post.timestamp,
        });
        count++;
      } catch (err: any) {
        this.logger.warn(`Failed to mirror post ${post.instagramId}: ${err.message}`);
      }
    }
    return count;
  }

  private extractHashtags(caption: string): string[] {
    if (!caption) return [];
    const matches = caption.match(/#[\w\u0600-\u06FF]+/g) || [];
    return matches.map((t) => t.slice(1)).slice(0, 20);
  }

  private async generateUniqueClaimCode(): Promise<string> {
    const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 10; attempt++) {
      let code = '';
      for (let i = 0; i < 7; i++) {
        code += charset[Math.floor(Math.random() * charset.length)];
      }
      const clash = await this.leadModel.findOne({ claimCode: code }).lean();
      if (!clash) return code;
    }
    throw new ConflictException('خطا در تولید کد ادعای یکتا');
  }

  private buildOutreachMessage(
    handle: string,
    displayName: string,
    claimUrl: string,
    welcomeCreditIRR: number,
  ): string {
    const credit = welcomeCreditIRR.toLocaleString('fa-IR');
    return [
      `سلام ${displayName} عزیز 👋`,
      '',
      `ما توی «پاساژ» یه فروشگاه آنلاین برای پیج شما (@${handle}) آماده کردیم؛ پست‌های خودتون از قبل داخلش چیده شده.`,
      '',
      `🛍️ یه نگاه بنداز: ${claimUrl}`,
      '',
      `اگه دوستش داشتی، فقط کافیه تأییدش کنی تا فروشگاهت رسماً فعال بشه. به‌عنوان هدیه شروع، ${credit} ریال اعتبار هم توی کیف پولت می‌ذاریم.`,
      '',
      'هر سوالی داشتی همینجا در خدمتیم 🌹',
    ].join('\n');
  }
}
