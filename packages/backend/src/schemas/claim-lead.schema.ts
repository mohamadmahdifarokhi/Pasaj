import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ClaimLeadDocument = ClaimLead & Document;

/**
 * ClaimLead
 *
 * Represents a "claimable storefront" generated from a public Instagram page.
 *
 * Marketing flow (consent-based):
 *   1. Admin (or an automated, rate-limited job) creates a lead for a public
 *      Instagram handle.
 *   2. The platform builds a PRIVATE preview storefront pre-filled with the
 *      page's public content (noindex, unlisted — never published without the
 *      owner's consent).
 *   3. A unique claim code + secure token + short link are generated, plus a
 *      ready-to-send outreach message.
 *   4. The real owner opens the claim link, sees their own content already in
 *      place (no empty page), sets a password, and the store goes live with a
 *      welcome wallet credit.
 *
 * This avoids the two risky behaviours of naive "auto-publish + mass DM"
 * strategies: it never publishes someone's content publicly before they
 * consent, and it never silently creates an active account in their name.
 */
@Schema({ collection: 'claim_leads', timestamps: true })
export class ClaimLead {
  /** Instagram handle (without @), lowercased. */
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  instagramUsername: string;

  /**
   * Lifecycle status of the lead.
   *  - pending:       created, preview not built yet
   *  - preview_ready: private preview storefront built, claim link generated
   *  - contacted:     outreach message has been sent
   *  - claimed:       owner verified ownership and activated the store
   *  - rejected:      not eligible (already on platform, opted out, etc.)
   */
  @Prop({
    required: true,
    enum: ['pending', 'preview_ready', 'contacted', 'claimed', 'rejected'],
    default: 'pending',
  })
  status: 'pending' | 'preview_ready' | 'contacted' | 'claimed' | 'rejected';

  /** The placeholder ("unclaimed") user that owns the preview storefront. */
  @Prop({ type: Types.ObjectId, ref: 'User' })
  previewUserId?: Types.ObjectId;

  /** Slug of the preview storefront (defaults to the Instagram username). */
  @Prop()
  storefrontSlug?: string;

  /** Short, human-friendly claim code (e.g. shared verbally / in a DM). */
  @Prop({ unique: true, sparse: true })
  claimCode?: string;

  /** Secure random token embedded in the claim link (defence-in-depth). */
  @Prop()
  claimToken?: string;

  /** When the claim token expires. */
  @Prop()
  claimTokenExpiresAt?: Date;

  /** Short-link code (pasaj.ir/xxxxx) pointing at the claim page. */
  @Prop()
  shortLinkCode?: string;

  /** Number of public posts mirrored into the preview. */
  @Prop({ default: 0 })
  previewContentCount: number;

  /** Snapshot of the public profile at preview time (for outreach + display). */
  @Prop({
    type: {
      fullName: String,
      followerCount: Number,
      mediaCount: Number,
      profilePicUrl: String,
      biography: String,
    },
    default: {},
  })
  profileSnapshot?: {
    fullName?: string;
    followerCount?: number;
    mediaCount?: number;
    profilePicUrl?: string;
    biography?: string;
  };

  /** Welcome wallet credit (IRR) granted on successful claim. */
  @Prop({ default: 0 })
  welcomeCreditIRR: number;

  /** Pre-generated outreach message (Persian) to send to the owner. */
  @Prop()
  outreachMessage?: string;

  /** Channel the outreach was/will be sent through. */
  @Prop({ enum: ['instagram_dm', 'whatsapp', 'telegram', 'email', 'manual', 'other'] })
  outreachChannel?: 'instagram_dm' | 'whatsapp' | 'telegram' | 'email' | 'manual' | 'other';

  /** How the lead entered the funnel. */
  @Prop({ enum: ['admin', 'referral', 'self_signup', 'import'], default: 'admin' })
  source: 'admin' | 'referral' | 'self_signup' | 'import';

  /** Referral code that produced this lead, if any. */
  @Prop()
  referralCode?: string;

  /** Admin user who created the lead. */
  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;

  @Prop()
  contactedAt?: Date;

  @Prop()
  claimedAt?: Date;

  /** Free-form note for the marketing team. */
  @Prop()
  note?: string;

  createdAt?: Date;
  updatedAt?: Date;
}

export const ClaimLeadSchema = SchemaFactory.createForClass(ClaimLead);

ClaimLeadSchema.index({ instagramUsername: 1 }, { unique: true });
ClaimLeadSchema.index({ claimCode: 1 }, { unique: true, sparse: true });
ClaimLeadSchema.index({ status: 1, createdAt: -1 });
ClaimLeadSchema.index({ shortLinkCode: 1 });
