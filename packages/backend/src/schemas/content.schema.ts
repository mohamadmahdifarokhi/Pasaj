import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ContentDocument = Content & Document;

@Schema({ collection: 'content', timestamps: true })
export class Content {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ required: true, enum: ['video', 'image'] })
  type: 'video' | 'image';

  @Prop({ required: true })
  title: string;

  @Prop()
  description?: string;

  @Prop()
  caption?: string;

  @Prop({ required: true, enum: ['upload', 'instagram', 'scrape'] })
  source: 'upload' | 'instagram' | 'scrape';

  @Prop({
    type: {
      instagramUrl: { type: String },
      instagramId: { type: String },
      originalCaption: { type: String },
      originalDate: { type: Date },
      // Instagram engagement stats at time of import
      instagramLikes: { type: Number, default: 0 },
      instagramComments: { type: Number, default: 0 },
      instagramViews: { type: Number, default: 0 },
      instagramSaves: { type: Number, default: 0 },
      // Playable video URL (Instagram CDN .mp4) for video posts
      videoUrl: { type: String },
      // Instagram comments data (full text from Apify)
      instagramCommentsData: { type: [{ username: String, text: String, likes: Number, timestamp: String, source: String }], default: [] },
      // For other integrations (youtube, tiktok)
      externalPlatform: { type: String }, // 'instagram' | 'youtube' | 'tiktok'
      externalLikes: { type: Number, default: 0 },
      externalComments: { type: Number, default: 0 },
      externalViews: { type: Number, default: 0 },
      externalSaves: { type: Number, default: 0 },
      externalShares: { type: Number, default: 0 },
    },
  })
  sourceMetadata?: {
    instagramUrl?: string;
    instagramId?: string;
    originalCaption?: string;
    originalDate?: Date;
    instagramLikes?: number;
    instagramComments?: number;
    instagramViews?: number;
    instagramSaves?: number;
    videoUrl?: string;
    instagramCommentsData?: Array<{ username: string; text: string; likes: number; timestamp: string; source: string }>;
    externalPlatform?: string;
    externalLikes?: number;
    externalComments?: number;
    externalViews?: number;
    externalSaves?: number;
    externalShares?: number;
  };

  @Prop({
    type: {
      original: {
        url: { type: String, required: true },
        cdnUrl: { type: String, required: true },
        size: { type: Number, required: true },
      },
      processed: [
        {
          url: { type: String },
          cdnUrl: { type: String },
          size: { type: Number },
          quality: { type: String },
          resolution: { type: String },
        },
      ],
      thumbnail: { type: String, required: true },
    },
    required: true,
  })
  media: {
    original: {
      url: string;
      cdnUrl: string;
      size: number;
    };
    processed?: Array<{
      url: string;
      cdnUrl: string;
      size: number;
      quality?: string;
      resolution?: string;
    }>;
    thumbnail: string;
  };

  @Prop({
    type: {
      duration: { type: Number },
      resolution: {
        width: { type: Number, required: true },
        height: { type: Number, required: true },
      },
      size: { type: Number, required: true },
      format: { type: String, required: true },
      codec: { type: String },
    },
    required: true,
  })
  metadata: {
    duration?: number;
    resolution: { width: number; height: number };
    size: number;
    format: string;
    codec?: string;
  };

  @Prop({
    type: [
      {
        productId: { type: Types.ObjectId, ref: 'Product', required: true },
        timestamp: { type: Number },
        position: {
          x: { type: Number },
          y: { type: Number },
        },
      },
    ],
    default: [],
  })
  products: Array<{
    productId: Types.ObjectId;
    timestamp?: number;
    position?: { x: number; y: number };
  }>;

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop()
  category?: string;

  @Prop({ required: true, enum: ['processing', 'ready', 'failed'], default: 'processing' })
  status: 'processing' | 'ready' | 'failed';

  @Prop()
  errorMessage?: string;

  @Prop({ type: [String], default: [] })
  errorHistory: string[];

  @Prop({ required: true, enum: ['public', 'private', 'unlisted'], default: 'public' })
  visibility: 'public' | 'private' | 'unlisted';

  @Prop({
    type: {
      views: { type: Number, default: 0 },
      uniqueViews: { type: Number, default: 0 },
      averageWatchTime: { type: Number },
      completionRate: { type: Number },
      // Internal platform engagement
      likes: { type: Number, default: 0 },
      comments: { type: Number, default: 0 },
      saves: { type: Number, default: 0 },
      shares: { type: Number, default: 0 },
    },
    default: { views: 0, uniqueViews: 0, likes: 0, comments: 0, saves: 0, shares: 0 },
  })
  analytics: {
    views: number;
    uniqueViews: number;
    averageWatchTime?: number;
    completionRate?: number;
    likes: number;
    comments: number;
    saves: number;
    shares: number;
  };

  @Prop()
  publishedAt?: Date;

  /**
   * Comments made on the Pasaj platform itself (distinct from Instagram
   * comments stored in sourceMetadata.instagramCommentsData). Merged with
   * Instagram comments in the UI to show a single combined thread.
   */
  @Prop({
    type: [
      {
        userId: { type: Types.ObjectId, ref: 'User' },
        username: { type: String, required: true },
        text: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    default: [],
  })
  siteComments?: Array<{
    userId?: Types.ObjectId;
    username: string;
    text: string;
    createdAt: Date;
  }>;

  /** Fields manually edited by user — sync won't overwrite these */
  @Prop({ type: { title: Boolean, description: Boolean, tags: Boolean, category: Boolean }, default: {} })
  userEdited?: {
    title?: boolean;
    description?: boolean;
    tags?: boolean;
    category?: boolean;
  };
}

export const ContentSchema = SchemaFactory.createForClass(Content);

// Indexes
ContentSchema.index({ userId: 1 });
ContentSchema.index({ status: 1 });
ContentSchema.index({ createdAt: -1 });
ContentSchema.index({ publishedAt: -1 });
ContentSchema.index({ tags: 1 });
ContentSchema.index({ userId: 1, status: 1 });
ContentSchema.index({ userId: 1, publishedAt: -1 });
ContentSchema.index({ userId: 1, createdAt: -1 });
