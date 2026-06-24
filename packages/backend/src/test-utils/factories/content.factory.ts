/**
 * Content Factory
 *
 * Generates test content data (videos, images) with realistic defaults.
 * Supports various content states and sources.
 */

export interface ContentFactoryData {
  userId: string;
  type: 'video' | 'image';
  title: string;
  description?: string;
  source: 'upload' | 'instagram' | 'scrape';
  sourceMetadata?: {
    instagramUrl?: string;
    instagramId?: string;
    originalCaption?: string;
    originalDate?: Date;
  };
  media: {
    original: {
      url: string;
      cdnUrl: string;
      size: number;
      quality?: string;
      resolution?: string;
    };
    processed?: Array<{
      url: string;
      cdnUrl: string;
      size: number;
      quality: string;
      resolution: string;
    }>;
    thumbnail: string;
  };
  metadata: {
    duration?: number;
    resolution: { width: number; height: number };
    size: number;
    format: string;
    codec?: string;
  };
  products: Array<{
    productId: string;
    timestamp?: number;
    position?: { x: number; y: number };
  }>;
  tags: string[];
  category?: string;
  status: 'processing' | 'ready' | 'failed';
  visibility: 'public' | 'private' | 'unlisted';
  analytics: {
    views: number;
    uniqueViews: number;
    averageWatchTime?: number;
    completionRate?: number;
  };
  createdAt: Date;
  updatedAt: Date;
  publishedAt?: Date;
}

let _contentCounter = 0;

function nextContentCounter(): number {
  return ++_contentCounter;
}

export function resetContentCounter(): void {
  _contentCounter = 0;
}

export const ContentFactory = {
  /**
   * Build a single content data object with optional overrides.
   */
  build(overrides: Partial<ContentFactoryData> = {}): ContentFactoryData {
    const n = nextContentCounter();
    const now = new Date();
    const type = overrides.type || 'video';
    const fileSize = type === 'video' ? 50 * 1024 * 1024 : 2 * 1024 * 1024;

    const defaultProcessed = type === 'video'
      ? [
          { url: `https://cdn.pasaj.ir/content/${n}/1080p.mp4`, cdnUrl: `https://cdn.pasaj.ir/content/${n}/1080p.mp4`, size: fileSize * 0.8, quality: 'high', resolution: '1080p' },
          { url: `https://cdn.pasaj.ir/content/${n}/720p.mp4`, cdnUrl: `https://cdn.pasaj.ir/content/${n}/720p.mp4`, size: fileSize * 0.5, quality: 'medium', resolution: '720p' },
          { url: `https://cdn.pasaj.ir/content/${n}/480p.mp4`, cdnUrl: `https://cdn.pasaj.ir/content/${n}/480p.mp4`, size: fileSize * 0.3, quality: 'low', resolution: '480p' },
        ]
      : undefined;

    return {
      userId: overrides.userId || `user_${n}`,
      type,
      title: overrides.title || `محتوای تست ${n}`,
      description: overrides.description ?? `توضیحات محتوای تست شماره ${n}`,
      source: overrides.source || 'upload',
      sourceMetadata: overrides.sourceMetadata,
      media: {
        original: {
          url: `https://cdn.pasaj.ir/content/${n}/original.${type === 'video' ? 'mp4' : 'jpg'}`,
          cdnUrl: `https://cdn.pasaj.ir/content/${n}/original.${type === 'video' ? 'mp4' : 'jpg'}`,
          size: fileSize,
          ...overrides.media?.original,
        },
        processed: overrides.media?.processed ?? defaultProcessed,
        thumbnail: overrides.media?.thumbnail || `https://cdn.pasaj.ir/content/${n}/thumb.jpg`,
      },
      metadata: {
        duration: type === 'video' ? 60 + n : undefined,
        resolution: { width: 1920, height: 1080 },
        size: fileSize,
        format: type === 'video' ? 'mp4' : 'jpeg',
        codec: type === 'video' ? 'h264' : undefined,
        ...overrides.metadata,
      },
      products: overrides.products || [],
      tags: overrides.tags || ['تست', 'محصول'],
      category: overrides.category,
      status: overrides.status || 'ready',
      visibility: overrides.visibility || 'public',
      analytics: {
        views: 0,
        uniqueViews: 0,
        averageWatchTime: type === 'video' ? 0 : undefined,
        completionRate: type === 'video' ? 0 : undefined,
        ...overrides.analytics,
      },
      createdAt: overrides.createdAt || now,
      updatedAt: overrides.updatedAt || now,
      publishedAt: overrides.publishedAt ?? now,
    };
  },

  /**
   * Build multiple content data objects.
   */
  buildMany(count: number, overrides: Partial<ContentFactoryData> = {}): ContentFactoryData[] {
    return Array.from({ length: count }, () => ContentFactory.build(overrides));
  },

  /**
   * Build a video content item.
   */
  buildVideo(overrides: Partial<ContentFactoryData> = {}): ContentFactoryData {
    return ContentFactory.build({ ...overrides, type: 'video' });
  },

  /**
   * Build an image content item.
   */
  buildImage(overrides: Partial<ContentFactoryData> = {}): ContentFactoryData {
    return ContentFactory.build({ ...overrides, type: 'image' });
  },

  /**
   * Build content in processing state.
   */
  buildProcessing(overrides: Partial<ContentFactoryData> = {}): ContentFactoryData {
    return ContentFactory.build({ ...overrides, status: 'processing' });
  },

  /**
   * Build content that failed processing.
   */
  buildFailed(overrides: Partial<ContentFactoryData> = {}): ContentFactoryData {
    return ContentFactory.build({ ...overrides, status: 'failed' });
  },

  /**
   * Build content imported from Instagram.
   */
  buildFromInstagram(overrides: Partial<ContentFactoryData> = {}): ContentFactoryData {
    const n = nextContentCounter();
    return ContentFactory.build({
      ...overrides,
      source: 'instagram',
      sourceMetadata: {
        instagramUrl: `https://www.instagram.com/p/test${n}/`,
        instagramId: `instagram_${n}`,
        originalCaption: `کپشن اینستاگرام ${n}`,
        originalDate: new Date(Date.now() - n * 24 * 60 * 60 * 1000),
        ...overrides.sourceMetadata,
      },
    });
  },
};
