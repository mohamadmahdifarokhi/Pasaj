# Pasaj Platform - Technical Design Document

## Overview

Pasaj (پاساژ) is a comprehensive content commerce platform designed specifically for Iranian content creators and businesses. The platform enables users to create shoppable video galleries, manage product catalogs, and provide seamless shopping experiences through custom storefronts.

### Core Value Proposition

- **Auto-Upload System**: Seamless content synchronization from Instagram and other sources
- **Hybrid Architecture**: Optimized for Iranian internet conditions with international fallback
- **Shoppable Content**: Direct product linking within video content
- **Custom Storefronts**: Branded, SEO-optimized public galleries
- **Persian-First**: Full RTL support with Persian localization

### Target Users

1. **Content Creators**: Instagram influencers, YouTubers, TikTokers
2. **Small Businesses**: Online shops, boutiques, service providers
3. **Enterprises**: Large brands requiring custom solutions and white-label options

### Success Metrics

- Auto-upload reliability: 95%+ success rate
- Upload completion time: <30s for videos under 100MB
- Storefront load time: <2s (Iranian users)
- Search response time: <200ms
- System uptime: 99.5%

## Architecture

### High-Level Architecture


```mermaid
graph TB
    subgraph "Client Layer"
        PWA[PWA Client<br/>Next.js 15]
        Mobile[Mobile Browser]
        Desktop[Desktop Browser]
    end
    
    subgraph "Iran Server (Primary)"
        IranAPI[NestJS API]
        IranDB[(MongoDB)]
        IranRedis[(Redis)]
        IranStorage[ArvanCloud CDN]
        IranQueue[BullMQ Queue]
    end
    
    subgraph "Foreign Server (Scraper)"
        ForeignAPI[Scraper Service]
        ForeignDB[(Sync DB)]
        ForeignStorage[Bunny.net CDN]
    end
    
    subgraph "External Services"
        Instagram[Instagram API]
        Payment[Iranian Payment<br/>Gateways]
        Search[Typesense]
    end
    
    PWA --> IranAPI
    Mobile --> IranAPI
    Desktop --> IranAPI
    
    IranAPI --> IranDB
    IranAPI --> IranRedis
    IranAPI --> IranQueue
    IranAPI --> Search
    IranAPI --> Payment
    
    IranQueue --> IranStorage
    IranQueue --> ForeignAPI
    
    ForeignAPI --> Instagram
    ForeignAPI --> ForeignStorage
    ForeignAPI --> ForeignDB
    
    ForeignAPI -.Sync.-> IranAPI
    ForeignStorage -.Replicate.-> IranStorage
```

### Hybrid Architecture Strategy


**Primary Server (Iran)**
- Location: Iranian data center (Liara, Arvan, or similar)
- Purpose: Serve all user-facing requests, handle uploads, manage database
- Storage: ArvanCloud CDN for fast Iranian access
- Database: Primary MongoDB instance
- Queue: BullMQ with Redis for job processing

**Secondary Server (Foreign)**
- Location: International (e.g., Germany, Netherlands)
- Purpose: Bulk import from Instagram, international scraping
- Storage: Bunny.net CDN for international content
- Database: Read replica for sync operations
- Trigger: Activated when international internet is available

**Synchronization Strategy**
1. User initiates bulk import from dashboard
2. Iran server creates import job and queues it
3. When international connection available, job sent to foreign server
4. Foreign server scrapes content and stores in Bunny.net
5. Metadata and URLs synced back to Iran server
6. Background job replicates content to ArvanCloud
7. Iran server updates database with local CDN URLs

**Failover Mechanism**
- Health checks every 30 seconds between servers
- If foreign server unavailable, queue jobs locally
- Retry mechanism with exponential backoff
- Manual trigger option for users to force sync

### System Components


```mermaid
graph LR
    subgraph "Frontend Layer"
        Dashboard[Creator Dashboard]
        Storefront[Public Storefront]
        Admin[Admin Panel]
    end
    
    subgraph "API Layer"
        Auth[Auth Module]
        Content[Content Module]
        Product[Product Module]
        Upload[Upload Module]
        Analytics[Analytics Module]
        Subscription[Subscription Module]
    end
    
    subgraph "Processing Layer"
        VideoProcessor[Video Processor]
        ImageProcessor[Image Processor]
        Scraper[Content Scraper]
        Verifier[Account Verifier]
    end
    
    subgraph "Data Layer"
        MongoDB[(MongoDB)]
        Redis[(Redis Cache)]
        SearchEngine[(Typesense)]
        CDN[CDN Storage]
    end
    
    Dashboard --> Auth
    Dashboard --> Content
    Dashboard --> Product
    Dashboard --> Upload
    Dashboard --> Analytics
    Dashboard --> Subscription
    
    Storefront --> Content
    Storefront --> Product
    
    Upload --> VideoProcessor
    Upload --> ImageProcessor
    Content --> Scraper
    Auth --> Verifier
    
    VideoProcessor --> CDN
    ImageProcessor --> CDN
    Scraper --> CDN
    
    Auth --> MongoDB
    Content --> MongoDB
    Product --> MongoDB
    Analytics --> MongoDB
    Subscription --> MongoDB
    
    Content --> SearchEngine
    Product --> SearchEngine
    
    Auth --> Redis
    Content --> Redis
```

## Components and Interfaces

### 1. Authentication & Verification Module


**Responsibilities**
- User registration and authentication
- Instagram account verification
- Session management
- Role-based access control

**Key Interfaces**

```typescript
interface AuthService {
  register(email: string, password: string, phone: string): Promise<User>;
  login(email: string, password: string): Promise<AuthToken>;
  verifyInstagram(userId: string, instagramUsername: string): Promise<VerificationRequest>;
  checkVerificationCode(requestId: string, method: 'story' | 'post' | 'bio'): Promise<boolean>;
  uploadVerificationScreenshot(requestId: string, screenshot: File): Promise<void>;
  refreshToken(refreshToken: string): Promise<AuthToken>;
}

interface VerificationService {
  generateVerificationCode(userId: string): Promise<string>;
  validateStoryVerification(username: string, code: string): Promise<boolean>;
  validatePostVerification(username: string, code: string): Promise<boolean>;
  validateBioVerification(username: string, code: string): Promise<boolean>;
  manualReview(requestId: string, approved: boolean, notes: string): Promise<void>;
}
```

**Verification Flow**

1. User enters Instagram username
2. System generates unique 6-digit code
3. User chooses verification method:
   - **Story**: Post code in Instagram story
   - **Post**: Include code in post caption
   - **Bio**: Add code to Instagram bio
   - **Screenshot**: Upload screenshot showing ownership
4. System validates (automated for story/post/bio, manual for screenshot)
5. Upon success, account marked as verified

### 2. Content Upload Module


**Responsibilities**
- Handle manual file uploads
- Manage chunked uploads for large files
- Client-side compression
- Resume interrupted uploads
- Background sync for PWA

**Key Interfaces**

```typescript
interface UploadService {
  initiateUpload(file: FileMetadata): Promise<UploadSession>;
  uploadChunk(sessionId: string, chunk: Blob, chunkIndex: number): Promise<ChunkStatus>;
  completeUpload(sessionId: string): Promise<Content>;
  resumeUpload(sessionId: string): Promise<UploadSession>;
  cancelUpload(sessionId: string): Promise<void>;
  compressVideo(file: File, quality: 'low' | 'medium' | 'high'): Promise<Blob>;
}

interface BackgroundSyncService {
  registerSync(files: File[]): Promise<void>;
  getSyncStatus(): Promise<SyncStatus[]>;
  cancelSync(syncId: string): Promise<void>;
}
```

**Upload Flow**

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant Queue
    participant Processor
    participant CDN
    
    Client->>Client: Compress video (optional)
    Client->>API: Initiate upload
    API->>API: Create upload session
    API-->>Client: Session ID + chunk URLs
    
    loop For each chunk
        Client->>API: Upload chunk
        API->>CDN: Store chunk
        API-->>Client: Chunk confirmed
    end
    
    Client->>API: Complete upload
    API->>Queue: Queue processing job
    API-->>Client: Upload complete
    
    Queue->>Processor: Process video
    Processor->>Processor: Compress, generate thumbnails
    Processor->>CDN: Store processed files
    Processor->>API: Update content status
```

**Upload Configuration**
- Chunk size: 5MB
- Max file size: 500MB (Free), 2GB (Pro), 5GB (Enterprise)
- Supported formats: MP4, MOV, AVI, WebM (video); JPG, PNG, WebP (image)
- Client-side compression: Target 720p for mobile uploads
- Resume timeout: 24 hours

### 3. Content Scraper Module


**Responsibilities**
- Bulk import from Instagram
- Scrape user's posts, reels, stories
- Extract metadata (captions, hashtags, dates)
- Download media files
- Handle rate limiting

**Key Interfaces**

```typescript
interface ScraperService {
  importFromInstagram(userId: string, username: string, options: ImportOptions): Promise<ImportJob>;
  getImportStatus(jobId: string): Promise<ImportStatus>;
  cancelImport(jobId: string): Promise<void>;
  retryFailedItems(jobId: string): Promise<void>;
}

interface ImportOptions {
  contentTypes: ('posts' | 'reels' | 'stories')[];
  dateRange?: { start: Date; end: Date };
  maxItems?: number;
  includeCarousels: boolean;
}

interface ImportStatus {
  jobId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: {
    total: number;
    completed: number;
    failed: number;
  };
  items: ImportedItem[];
}
```

**Scraping Strategy**

1. **Detection**: Check if international internet available
2. **Delegation**: If available, delegate to foreign server; otherwise queue locally
3. **Authentication**: Use Instagram session cookies (user-provided or OAuth)
4. **Pagination**: Fetch posts in batches of 50
5. **Download**: Download media files to temporary storage
6. **Processing**: Extract metadata, generate thumbnails
7. **Storage**: Upload to CDN (Bunny.net first, then replicate to ArvanCloud)
8. **Database**: Create content records with metadata
9. **Notification**: Notify user of completion

**Rate Limiting**
- Max 200 requests per hour per account
- Exponential backoff on rate limit errors
- Distribute requests across multiple IP addresses (foreign server)
- Queue system to manage concurrent scraping jobs

### 4. Content Processing Module


**Responsibilities**
- Video compression and transcoding
- Image optimization
- Thumbnail generation
- Metadata extraction
- Format conversion

**Key Interfaces**

```typescript
interface ProcessorService {
  processVideo(fileUrl: string, options: VideoProcessingOptions): Promise<ProcessedVideo>;
  processImage(fileUrl: string, options: ImageProcessingOptions): Promise<ProcessedImage>;
  generateThumbnail(videoUrl: string, timestamp?: number): Promise<string>;
  extractMetadata(fileUrl: string): Promise<MediaMetadata>;
}

interface VideoProcessingOptions {
  quality: 'low' | 'medium' | 'high' | 'original';
  maxResolution: '480p' | '720p' | '1080p' | '4k';
  codec: 'h264' | 'h265';
  format: 'mp4' | 'webm';
}

interface ProcessedVideo {
  originalUrl: string;
  variants: {
    quality: string;
    url: string;
    size: number;
    resolution: string;
  }[];
  thumbnail: string;
  duration: number;
  metadata: MediaMetadata;
}
```

**Processing Pipeline**

```mermaid
graph LR
    Upload[Upload Complete] --> Queue[Processing Queue]
    Queue --> Validate[Validate File]
    Validate --> Extract[Extract Metadata]
    Extract --> Transcode[Transcode Video]
    Transcode --> Thumbnail[Generate Thumbnails]
    Thumbnail --> Optimize[Optimize Images]
    Optimize --> CDN[Upload to CDN]
    CDN --> Update[Update Database]
    Update --> Notify[Notify User]
```

**FFmpeg Configuration**
```bash
# High quality (Pro/Enterprise)
ffmpeg -i input.mp4 -c:v libx264 -preset slow -crf 22 -c:a aac -b:a 128k output.mp4

# Medium quality (Free tier)
ffmpeg -i input.mp4 -c:v libx264 -preset medium -crf 28 -vf scale=-2:720 -c:a aac -b:a 96k output.mp4

# Thumbnail generation
ffmpeg -i input.mp4 -ss 00:00:01 -vframes 1 -vf scale=-2:360 thumbnail.jpg
```

### 5. Product Catalog Module


**Responsibilities**
- Product CRUD operations
- Inventory management
- Pricing and variants
- Product-content linking
- Search and filtering

**Key Interfaces**

```typescript
interface ProductService {
  createProduct(userId: string, product: CreateProductDto): Promise<Product>;
  updateProduct(productId: string, updates: UpdateProductDto): Promise<Product>;
  deleteProduct(productId: string): Promise<void>;
  linkToContent(productId: string, contentId: string, timestamp?: number): Promise<void>;
  searchProducts(userId: string, query: string, filters: ProductFilters): Promise<Product[]>;
  getProductAnalytics(productId: string, dateRange: DateRange): Promise<ProductAnalytics>;
}

interface Product {
  id: string;
  userId: string;
  name: string;
  description: string;
  price: number;
  currency: 'IRR' | 'USD';
  images: string[];
  variants: ProductVariant[];
  inventory: {
    tracked: boolean;
    quantity?: number;
    lowStockThreshold?: number;
  };
  category: string;
  tags: string[];
  linkedContent: ContentLink[];
  status: 'active' | 'draft' | 'archived';
  createdAt: Date;
  updatedAt: Date;
}

interface ContentLink {
  contentId: string;
  timestamp?: number; // For video products, when product appears
  position?: { x: number; y: number }; // For image products, hotspot location
}
```

**Product-Content Linking Flow**

1. User views content in dashboard
2. Clicks "Add Product" button
3. Searches existing products or creates new one
4. For videos: Specifies timestamp when product appears
5. For images: Clicks on image to place product hotspot
6. System creates link in database
7. Storefront displays product tags at specified times/positions

### 6. Storefront Module


**Responsibilities**
- Public-facing storefront rendering
- Custom domain support
- SEO optimization
- QR code generation
- Short link service
- PWA functionality

**Key Interfaces**

```typescript
interface StorefrontService {
  getStorefront(username: string): Promise<Storefront>;
  updateStorefrontSettings(userId: string, settings: StorefrontSettings): Promise<void>;
  generateQRCode(storefrontUrl: string): Promise<string>;
  createShortLink(storefrontUrl: string): Promise<string>;
  getStorefrontAnalytics(userId: string, dateRange: DateRange): Promise<StorefrontAnalytics>;
}

interface Storefront {
  username: string;
  displayName: string;
  bio: string;
  avatar: string;
  coverImage?: string;
  theme: StorefrontTheme;
  customDomain?: string;
  socialLinks: SocialLink[];
  content: Content[];
  products: Product[];
  seo: SEOMetadata;
}

interface StorefrontTheme {
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  layout: 'grid' | 'masonry' | 'list';
  showProductPrices: boolean;
  showViewCounts: boolean;
}
```

**Storefront Rendering Strategy**

- **SSR with Next.js 15**: Server-side render for SEO and performance
- **ISR (Incremental Static Regeneration)**: Cache storefronts, revalidate every 60 seconds
- **Edge Caching**: Cache at CDN level for faster delivery
- **Dynamic Routes**: `/[username]` for user storefronts
- **Custom Domains**: CNAME verification and SSL certificate provisioning

**SEO Optimization**
```typescript
// Next.js metadata generation
export async function generateMetadata({ params }): Promise<Metadata> {
  const storefront = await getStorefront(params.username);
  
  return {
    title: `${storefront.displayName} - فروشگاه پاساژ`,
    description: storefront.bio,
    openGraph: {
      title: storefront.displayName,
      description: storefront.bio,
      images: [storefront.avatar],
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: storefront.displayName,
      description: storefront.bio,
      images: [storefront.avatar],
    },
  };
}
```

### 7. Search Module


**Responsibilities**
- Full-text search across content and products
- Faceted filtering
- Persian text normalization
- Typo tolerance
- Search analytics

**Key Interfaces**

```typescript
interface SearchService {
  indexContent(content: Content): Promise<void>;
  indexProduct(product: Product): Promise<void>;
  search(query: string, filters: SearchFilters): Promise<SearchResults>;
  suggest(query: string): Promise<string[]>;
  deleteFromIndex(id: string, type: 'content' | 'product'): Promise<void>;
}

interface SearchFilters {
  userId?: string;
  contentType?: ('video' | 'image')[];
  priceRange?: { min: number; max: number };
  categories?: string[];
  tags?: string[];
  dateRange?: DateRange;
}

interface SearchResults {
  hits: SearchHit[];
  facets: {
    categories: FacetCount[];
    tags: FacetCount[];
    priceRanges: FacetCount[];
  };
  totalHits: number;
  processingTime: number;
}
```

**Typesense Schema**

```typescript
// Content collection
const contentSchema = {
  name: 'content',
  fields: [
    { name: 'id', type: 'string' },
    { name: 'userId', type: 'string', facet: true },
    { name: 'title', type: 'string' },
    { name: 'description', type: 'string' },
    { name: 'type', type: 'string', facet: true },
    { name: 'tags', type: 'string[]', facet: true },
    { name: 'createdAt', type: 'int64' },
    { name: 'viewCount', type: 'int32' },
  ],
  default_sorting_field: 'viewCount',
};

// Product collection
const productSchema = {
  name: 'products',
  fields: [
    { name: 'id', type: 'string' },
    { name: 'userId', type: 'string', facet: true },
    { name: 'name', type: 'string' },
    { name: 'description', type: 'string' },
    { name: 'price', type: 'float', facet: true },
    { name: 'category', type: 'string', facet: true },
    { name: 'tags', type: 'string[]', facet: true },
    { name: 'status', type: 'string', facet: true },
  ],
  default_sorting_field: 'price',
};
```

**Persian Text Handling**
- Normalize Persian/Arabic characters (ی/ي, ک/ك)
- Remove diacritics
- Handle zero-width characters
- Stemming for Persian words

### 8. Analytics Module


**Responsibilities**
- Track content views
- Monitor engagement metrics
- Analyze traffic sources
- Generate reports
- Real-time dashboard updates

**Key Interfaces**

```typescript
interface AnalyticsService {
  trackView(contentId: string, metadata: ViewMetadata): Promise<void>;
  trackEngagement(contentId: string, action: EngagementAction): Promise<void>;
  getContentAnalytics(contentId: string, dateRange: DateRange): Promise<ContentAnalytics>;
  getUserAnalytics(userId: string, dateRange: DateRange): Promise<UserAnalytics>;
  getRealtimeStats(userId: string): Promise<RealtimeStats>;
}

interface ViewMetadata {
  ipAddress: string;
  userAgent: string;
  referrer?: string;
  country?: string;
  city?: string;
  device: 'mobile' | 'tablet' | 'desktop';
}

interface ContentAnalytics {
  contentId: string;
  views: number;
  uniqueViews: number;
  averageWatchTime: number;
  completionRate: number;
  engagement: {
    productClicks: number;
    shares: number;
    saves: number;
  };
  trafficSources: {
    source: string;
    views: number;
  }[];
  topLocations: {
    country: string;
    city: string;
    views: number;
  }[];
}
```

**Analytics Pipeline**

```mermaid
graph LR
    Event[User Event] --> Buffer[Redis Buffer]
    Buffer --> Batch[Batch Processor]
    Batch --> Aggregate[Aggregation]
    Aggregate --> MongoDB[(MongoDB)]
    MongoDB --> Dashboard[Real-time Dashboard]
    
    Buffer -.Every 10s.-> Batch
    Aggregate -.WebSocket.-> Dashboard
```

**Data Aggregation Strategy**
- Buffer events in Redis for 10 seconds
- Batch process to reduce database writes
- Pre-aggregate common queries (daily, weekly, monthly)
- Use MongoDB aggregation pipeline for complex queries
- Cache frequently accessed analytics in Redis

### 9. Subscription Module


**Responsibilities**
- Manage subscription tiers
- Enforce feature limits
- Track storage usage
- Handle billing
- Process payments

**Key Interfaces**

```typescript
interface SubscriptionService {
  getSubscription(userId: string): Promise<Subscription>;
  upgradePlan(userId: string, planId: string): Promise<Subscription>;
  downgradePlan(userId: string, planId: string): Promise<Subscription>;
  cancelSubscription(userId: string): Promise<void>;
  checkFeatureAccess(userId: string, feature: string): Promise<boolean>;
  getUsageStats(userId: string): Promise<UsageStats>;
}

interface Subscription {
  userId: string;
  plan: 'free' | 'pro' | 'enterprise';
  status: 'active' | 'cancelled' | 'expired' | 'suspended';
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  autoRenew: boolean;
  features: FeatureAccess;
  usage: UsageStats;
}

interface FeatureAccess {
  maxStorageGB: number;
  maxVideos: number;
  maxProducts: number;
  customDomain: boolean;
  advancedAnalytics: boolean;
  prioritySupport: boolean;
  whiteLabel: boolean;
  apiAccess: boolean;
}

interface UsageStats {
  storageUsedGB: number;
  videoCount: number;
  productCount: number;
  monthlyViews: number;
  bandwidthUsedGB: number;
}
```

**Subscription Tiers**

| Feature | Free | Pro | Enterprise |
|---------|------|-----|------------|
| Storage | 5 GB | 100 GB | 1 TB |
| Videos | 50 | 1,000 | Unlimited |
| Products | 100 | 5,000 | Unlimited |
| Custom Domain | ❌ | ✅ | ✅ |
| Advanced Analytics | ❌ | ✅ | ✅ |
| Priority Support | ❌ | ✅ | ✅ |
| White Label | ❌ | ❌ | ✅ |
| API Access | ❌ | ✅ | ✅ |
| Price (Monthly) | Free | 500,000 IRR | Custom |

**Usage Enforcement**
- Check limits before upload/creation operations
- Soft limits: Warn user at 80% usage
- Hard limits: Block operations at 100% usage
- Grace period: 7 days after subscription expiration
- Automatic downgrade: Move to free tier after grace period

### 10. Notification Module


**Responsibilities**
- Send email notifications
- Push notifications for PWA
- SMS notifications (optional)
- In-app notifications
- Notification preferences

**Key Interfaces**

```typescript
interface NotificationService {
  sendEmail(userId: string, template: string, data: any): Promise<void>;
  sendPush(userId: string, notification: PushNotification): Promise<void>;
  sendInApp(userId: string, notification: InAppNotification): Promise<void>;
  getNotifications(userId: string, filters: NotificationFilters): Promise<Notification[]>;
  markAsRead(notificationId: string): Promise<void>;
  updatePreferences(userId: string, preferences: NotificationPreferences): Promise<void>;
}

interface PushNotification {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  data?: any;
  actions?: NotificationAction[];
}
```

**Notification Types**
- Upload complete
- Processing complete
- Import finished
- Verification approved/rejected
- Storage limit warning
- Subscription expiring
- New product view
- Low inventory alert

## Data Models

### User Model

```typescript
interface User {
  id: string;
  email: string;
  phone: string;
  passwordHash: string;
  profile: {
    displayName: string;
    username: string; // Unique, used in storefront URL
    avatar?: string;
    bio?: string;
    website?: string;
  };
  instagram: {
    username?: string;
    verified: boolean;
    verifiedAt?: Date;
  };
  subscription: {
    plan: 'free' | 'pro' | 'enterprise';
    status: 'active' | 'cancelled' | 'expired';
    currentPeriodEnd: Date;
  };
  settings: {
    language: 'fa' | 'en';
    timezone: string;
    notifications: NotificationPreferences;
  };
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt: Date;
}
```

### Content Model


```typescript
interface Content {
  id: string;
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
    original: MediaFile;
    processed?: MediaFile[];
    thumbnail: string;
  };
  metadata: {
    duration?: number; // For videos
    resolution: { width: number; height: number };
    size: number;
    format: string;
    codec?: string;
  };
  products: ProductLink[];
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

interface MediaFile {
  url: string;
  cdnUrl: string;
  size: number;
  quality?: string;
  resolution?: string;
}

interface ProductLink {
  productId: string;
  timestamp?: number; // For videos
  position?: { x: number; y: number }; // For images
}
```

### Product Model

```typescript
interface Product {
  id: string;
  userId: string;
  name: string;
  description: string;
  price: number;
  currency: 'IRR' | 'USD';
  compareAtPrice?: number; // Original price for discounts
  images: string[];
  variants: ProductVariant[];
  inventory: {
    tracked: boolean;
    quantity?: number;
    lowStockThreshold?: number;
    allowBackorder: boolean;
  };
  category: string;
  tags: string[];
  sku?: string;
  barcode?: string;
  weight?: number;
  dimensions?: {
    length: number;
    width: number;
    height: number;
    unit: 'cm' | 'in';
  };
  linkedContent: string[]; // Content IDs
  externalLinks: {
    type: 'website' | 'instagram' | 'telegram' | 'whatsapp';
    url: string;
  }[];
  status: 'active' | 'draft' | 'archived';
  seo: {
    title?: string;
    description?: string;
    keywords?: string[];
  };
  analytics: {
    views: number;
    clicks: number;
    conversionRate: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

interface ProductVariant {
  id: string;
  name: string;
  options: { [key: string]: string }; // e.g., { size: 'L', color: 'Red' }
  price?: number; // Override product price
  sku?: string;
  inventory?: number;
  image?: string;
}
```

### Storefront Model


```typescript
interface Storefront {
  userId: string;
  slug: string; // Same as username
  customDomain?: {
    domain: string;
    verified: boolean;
    sslEnabled: boolean;
  };
  theme: {
    primaryColor: string;
    secondaryColor: string;
    backgroundColor: string;
    textColor: string;
    fontFamily: string;
    layout: 'grid' | 'masonry' | 'list';
    gridColumns: 2 | 3 | 4;
  };
  branding: {
    logo?: string;
    coverImage?: string;
    favicon?: string;
    showPoweredBy: boolean; // Enterprise can hide
  };
  seo: {
    title: string;
    description: string;
    keywords: string[];
    ogImage?: string;
  };
  socialLinks: {
    instagram?: string;
    telegram?: string;
    whatsapp?: string;
    website?: string;
  };
  settings: {
    showProductPrices: boolean;
    showViewCounts: boolean;
    enableSearch: boolean;
    enableFilters: boolean;
    contactInfo: {
      email?: string;
      phone?: string;
      address?: string;
    };
  };
  analytics: {
    totalViews: number;
    uniqueVisitors: number;
    averageSessionDuration: number;
  };
  updatedAt: Date;
}
```

### Analytics Event Model

```typescript
interface AnalyticsEvent {
  id: string;
  type: 'view' | 'click' | 'share' | 'save' | 'product_click';
  userId: string;
  contentId?: string;
  productId?: string;
  metadata: {
    ipAddress: string;
    userAgent: string;
    referrer?: string;
    country?: string;
    city?: string;
    device: 'mobile' | 'tablet' | 'desktop';
    browser?: string;
    os?: string;
  };
  sessionId: string;
  timestamp: Date;
}

// Aggregated analytics (pre-computed)
interface DailyAnalytics {
  userId: string;
  date: Date;
  metrics: {
    views: number;
    uniqueViews: number;
    productClicks: number;
    shares: number;
    newFollowers: number;
  };
  topContent: {
    contentId: string;
    views: number;
  }[];
  topProducts: {
    productId: string;
    clicks: number;
  }[];
  trafficSources: {
    source: string;
    views: number;
  }[];
}
```

### Import Job Model


```typescript
interface ImportJob {
  id: string;
  userId: string;
  source: 'instagram' | 'youtube' | 'tiktok';
  sourceUsername: string;
  options: {
    contentTypes: string[];
    dateRange?: { start: Date; end: Date };
    maxItems?: number;
  };
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  progress: {
    total: number;
    completed: number;
    failed: number;
    currentItem?: string;
  };
  items: ImportedItem[];
  errors: ImportError[];
  server: 'iran' | 'foreign'; // Which server is processing
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
}

interface ImportedItem {
  sourceId: string;
  sourceUrl: string;
  contentId?: string; // Created content ID
  status: 'pending' | 'downloading' | 'processing' | 'completed' | 'failed';
  error?: string;
}

interface ImportError {
  item: string;
  error: string;
  timestamp: Date;
}
```

## Database Schema Design

### MongoDB Collections

**users**
- Primary key: `_id`
- Indexes: `email` (unique), `username` (unique), `instagram.username`

**content**
- Primary key: `_id`
- Indexes: `userId`, `status`, `createdAt`, `tags`, `category`
- Compound: `userId + status`, `userId + createdAt`

**products**
- Primary key: `_id`
- Indexes: `userId`, `status`, `category`, `tags`
- Compound: `userId + status`

**storefronts**
- Primary key: `userId`
- Indexes: `slug` (unique), `customDomain.domain` (unique, sparse)

**analytics_events**
- Primary key: `_id`
- Indexes: `userId`, `contentId`, `productId`, `timestamp`, `sessionId`
- TTL: 90 days (auto-delete old events)
- Compound: `userId + timestamp`, `contentId + timestamp`

**daily_analytics**
- Primary key: `_id`
- Indexes: `userId + date` (compound, unique)

**import_jobs**
- Primary key: `_id`
- Indexes: `userId`, `status`, `createdAt`

**subscriptions**
- Primary key: `userId`
- Indexes: `status`, `currentPeriodEnd`

### Redis Data Structures


**Session Storage**
```
session:{sessionId} -> JSON (user session data)
TTL: 7 days
```

**Rate Limiting**
```
ratelimit:{userId}:{endpoint} -> counter
TTL: 1 hour
```

**Upload Sessions**
```
upload:{sessionId} -> JSON (upload progress)
TTL: 24 hours
```

**Analytics Buffer**
```
analytics:buffer -> List (pending events)
Process every 10 seconds
```

**Cache**
```
cache:storefront:{username} -> JSON
TTL: 60 seconds

cache:content:{contentId} -> JSON
TTL: 300 seconds

cache:user:{userId} -> JSON
TTL: 300 seconds
```

**Real-time Stats**
```
stats:realtime:{userId} -> Hash (current online users, active views)
TTL: 60 seconds
```

## API Specifications

### REST API Endpoints

**Authentication**
```
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/logout
POST   /api/auth/refresh
POST   /api/auth/verify-instagram
GET    /api/auth/me
```

**Content Management**
```
GET    /api/content
GET    /api/content/:id
POST   /api/content
PUT    /api/content/:id
DELETE /api/content/:id
POST   /api/content/:id/products
DELETE /api/content/:id/products/:productId
```

**Upload**
```
POST   /api/upload/initiate
POST   /api/upload/:sessionId/chunk
POST   /api/upload/:sessionId/complete
DELETE /api/upload/:sessionId
GET    /api/upload/:sessionId/status
```

**Import**
```
POST   /api/import/instagram
GET    /api/import/:jobId
DELETE /api/import/:jobId
POST   /api/import/:jobId/retry
```

**Products**
```
GET    /api/products
GET    /api/products/:id
POST   /api/products
PUT    /api/products/:id
DELETE /api/products/:id
GET    /api/products/search
```

**Storefront**
```
GET    /api/storefront
PUT    /api/storefront
GET    /api/storefront/analytics
POST   /api/storefront/qr-code
POST   /api/storefront/short-link
```

**Analytics**
```
GET    /api/analytics/overview
GET    /api/analytics/content/:id
GET    /api/analytics/product/:id
GET    /api/analytics/realtime
POST   /api/analytics/track
```

**Subscription**
```
GET    /api/subscription
POST   /api/subscription/upgrade
POST   /api/subscription/cancel
GET    /api/subscription/usage
```

### WebSocket Events


**Client → Server**
```typescript
// Subscribe to real-time updates
{ type: 'subscribe', channel: 'analytics' }
{ type: 'subscribe', channel: 'import', jobId: string }
{ type: 'subscribe', channel: 'upload', sessionId: string }
```

**Server → Client**
```typescript
// Analytics updates
{ type: 'analytics:update', data: RealtimeStats }

// Import progress
{ type: 'import:progress', jobId: string, progress: Progress }
{ type: 'import:complete', jobId: string }
{ type: 'import:error', jobId: string, error: string }

// Upload progress
{ type: 'upload:progress', sessionId: string, progress: number }
{ type: 'upload:complete', sessionId: string, contentId: string }
{ type: 'upload:error', sessionId: string, error: string }

// Processing updates
{ type: 'processing:start', contentId: string }
{ type: 'processing:complete', contentId: string }
{ type: 'processing:error', contentId: string, error: string }
```

## Security Considerations

### Authentication & Authorization

**JWT Strategy**
- Access token: 15 minutes expiry
- Refresh token: 7 days expiry
- Tokens stored in httpOnly cookies
- CSRF protection with double-submit cookie pattern

**Password Security**
- bcrypt with salt rounds: 12
- Minimum password length: 8 characters
- Password strength requirements: uppercase, lowercase, number
- Rate limiting on login attempts: 5 attempts per 15 minutes

**Role-Based Access Control (RBAC)**
```typescript
enum Role {
  USER = 'user',
  ADMIN = 'admin',
  MODERATOR = 'moderator',
}

enum Permission {
  CONTENT_READ = 'content:read',
  CONTENT_WRITE = 'content:write',
  CONTENT_DELETE = 'content:delete',
  PRODUCT_READ = 'product:read',
  PRODUCT_WRITE = 'product:write',
  ANALYTICS_READ = 'analytics:read',
  SUBSCRIPTION_MANAGE = 'subscription:manage',
  ADMIN_ACCESS = 'admin:access',
}
```

### Data Protection

**Encryption**
- TLS 1.3 for all connections
- Encrypt sensitive data at rest (payment info, API keys)
- Use AES-256-GCM for encryption

**Data Sanitization**
- Sanitize all user inputs
- Validate file uploads (type, size, content)
- Strip EXIF data from images (optional, user preference)

**Rate Limiting**
```typescript
const rateLimits = {
  'auth/login': { max: 5, window: '15m' },
  'auth/register': { max: 3, window: '1h' },
  'upload/initiate': { max: 10, window: '1m' },
  'api/*': { max: 100, window: '1m' },
};
```

### Content Security

**File Upload Validation**
```typescript
const allowedVideoTypes = ['video/mp4', 'video/quicktime', 'video/x-msvideo'];
const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxFileSize = {
  free: 500 * 1024 * 1024, // 500MB
  pro: 2 * 1024 * 1024 * 1024, // 2GB
  enterprise: 5 * 1024 * 1024 * 1024, // 5GB
};

function validateUpload(file: File, userPlan: string): ValidationResult {
  // Check file type
  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: 'Invalid file type' };
  }
  
  // Check file size
  if (file.size > maxFileSize[userPlan]) {
    return { valid: false, error: 'File too large' };
  }
  
  // Scan for malware (integrate with ClamAV or similar)
  // ...
  
  return { valid: true };
}
```

**CDN Security**
- Signed URLs for private content
- Hotlink protection
- Geographic restrictions (optional)
- DDoS protection

### API Security

**Input Validation**
```typescript
// Use class-validator for DTOs
class CreateProductDto {
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  name: string;

  @IsString()
  @MaxLength(2000)
  description: string;

  @IsNumber()
  @Min(0)
  price: number;

  @IsArray()
  @ArrayMaxSize(10)
  @IsUrl({}, { each: true })
  images: string[];
}
```

**SQL/NoSQL Injection Prevention**
- Use parameterized queries
- Validate and sanitize all inputs
- Use MongoDB's built-in escaping

**XSS Prevention**
- Sanitize HTML content
- Use Content Security Policy headers
- Escape user-generated content in templates

## Error Handling

### Error Response Format


```typescript
interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: any;
    timestamp: string;
    requestId: string;
  };
}

// Example errors
const errors = {
  UNAUTHORIZED: { code: 'UNAUTHORIZED', status: 401, message: 'Authentication required' },
  FORBIDDEN: { code: 'FORBIDDEN', status: 403, message: 'Access denied' },
  NOT_FOUND: { code: 'NOT_FOUND', status: 404, message: 'Resource not found' },
  VALIDATION_ERROR: { code: 'VALIDATION_ERROR', status: 400, message: 'Validation failed' },
  RATE_LIMIT_EXCEEDED: { code: 'RATE_LIMIT_EXCEEDED', status: 429, message: 'Too many requests' },
  STORAGE_LIMIT_EXCEEDED: { code: 'STORAGE_LIMIT_EXCEEDED', status: 403, message: 'Storage limit exceeded' },
  UPLOAD_FAILED: { code: 'UPLOAD_FAILED', status: 500, message: 'Upload failed' },
  PROCESSING_FAILED: { code: 'PROCESSING_FAILED', status: 500, message: 'Processing failed' },
};
```

### Error Handling Strategy

**Client-Side**
- Display user-friendly error messages in Persian
- Retry failed requests with exponential backoff
- Show offline indicator when network unavailable
- Cache failed uploads for retry when online

**Server-Side**
- Log all errors with context (user, request, stack trace)
- Use structured logging (JSON format)
- Send critical errors to monitoring service (Sentry)
- Implement circuit breaker for external services

**Upload Error Recovery**
```typescript
async function uploadWithRetry(file: File, maxRetries = 3): Promise<Content> {
  let attempt = 0;
  
  while (attempt < maxRetries) {
    try {
      return await uploadFile(file);
    } catch (error) {
      attempt++;
      
      if (attempt >= maxRetries) {
        // Save to IndexedDB for later retry
        await saveFailedUpload(file);
        throw error;
      }
      
      // Exponential backoff
      await sleep(Math.pow(2, attempt) * 1000);
    }
  }
}
```

## Performance Optimization

### Caching Strategy

**Multi-Layer Caching**
```
Browser Cache (Service Worker)
  ↓
CDN Cache (ArvanCloud/Bunny.net)
  ↓
Redis Cache (Application)
  ↓
MongoDB (Database)
```

**Cache Invalidation**
- Time-based: TTL for each cache layer
- Event-based: Invalidate on content/product updates
- Manual: Admin can force cache clear

**Service Worker Caching**
```typescript
// Cache static assets
const STATIC_CACHE = 'static-v1';
const DYNAMIC_CACHE = 'dynamic-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      return cache.addAll([
        '/',
        '/styles/main.css',
        '/scripts/app.js',
        '/offline.html',
      ]);
    })
  );
});

// Network-first for API, cache-first for assets
self.addEventListener('fetch', (event) => {
  if (event.request.url.includes('/api/')) {
    // Network first
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const clone = response.clone();
          caches.open(DYNAMIC_CACHE).then((cache) => {
            cache.put(event.request, clone);
          });
          return response;
        })
        .catch(() => caches.match(event.request))
    );
  } else {
    // Cache first
    event.respondWith(
      caches.match(event.request).then((response) => {
        return response || fetch(event.request);
      })
    );
  }
});
```

### Database Optimization

**Indexing Strategy**
- Create indexes on frequently queried fields
- Use compound indexes for common query patterns
- Monitor slow queries and add indexes as needed

**Query Optimization**
```typescript
// Bad: Load all content then filter in memory
const allContent = await Content.find({ userId });
const videos = allContent.filter(c => c.type === 'video');

// Good: Filter in database
const videos = await Content.find({ userId, type: 'video' })
  .select('id title thumbnail createdAt')
  .limit(20)
  .sort({ createdAt: -1 });
```

**Aggregation Pipeline**
```typescript
// Efficient analytics query
const analytics = await AnalyticsEvent.aggregate([
  { $match: { userId, timestamp: { $gte: startDate } } },
  { $group: {
    _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
    views: { $sum: 1 },
    uniqueViews: { $addToSet: '$sessionId' },
  }},
  { $project: {
    date: '$_id',
    views: 1,
    uniqueViews: { $size: '$uniqueViews' },
  }},
  { $sort: { date: 1 } },
]);
```

### CDN Optimization

**Image Optimization**
- Serve WebP format with JPEG fallback
- Responsive images with srcset
- Lazy loading for below-fold images
- Blur-up placeholder technique

**Video Optimization**
- Adaptive bitrate streaming (HLS/DASH)
- Multiple quality variants
- Thumbnail sprites for preview scrubbing
- Preload metadata only, not full video

### Frontend Optimization

**Code Splitting**
```typescript
// Next.js dynamic imports
const Dashboard = dynamic(() => import('@/components/Dashboard'), {
  loading: () => <Spinner />,
  ssr: false,
});

const VideoPlayer = dynamic(() => import('@/components/VideoPlayer'), {
  loading: () => <Skeleton />,
});
```

**Bundle Optimization**
- Tree shaking to remove unused code
- Minification and compression
- Use SWC for faster builds
- Analyze bundle size with @next/bundle-analyzer

**Rendering Strategy**
- SSR for public storefronts (SEO)
- CSR for authenticated dashboard
- ISR for semi-static content
- Streaming SSR for faster TTFB

## Deployment Architecture

### Infrastructure


**Iran Server Setup**
```yaml
# docker-compose.yml
version: '3.8'

services:
  api:
    image: pasaj-api:latest
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - MONGODB_URI=mongodb://mongo:27017/pasaj
      - REDIS_URL=redis://redis:6379
    depends_on:
      - mongo
      - redis
    deploy:
      replicas: 2
      resources:
        limits:
          cpus: '2'
          memory: 4G

  frontend:
    image: pasaj-frontend:latest
    ports:
      - "80:3000"
      - "443:3000"
    environment:
      - NEXT_PUBLIC_API_URL=https://api.pasaj.ir
    deploy:
      replicas: 2

  mongo:
    image: mongo:7
    volumes:
      - mongo-data:/data/db
    deploy:
      resources:
        limits:
          cpus: '2'
          memory: 8G

  redis:
    image: redis:7-alpine
    volumes:
      - redis-data:/data
    command: redis-server --appendonly yes

  worker:
    image: pasaj-api:latest
    command: npm run worker
    environment:
      - NODE_ENV=production
      - MONGODB_URI=mongodb://mongo:27017/pasaj
      - REDIS_URL=redis://redis:6379
    depends_on:
      - mongo
      - redis
    deploy:
      replicas: 3

  typesense:
    image: typesense/typesense:0.25.0
    ports:
      - "8108:8108"
    volumes:
      - typesense-data:/data
    command: '--data-dir /data --api-key=${TYPESENSE_API_KEY}'

volumes:
  mongo-data:
  redis-data:
  typesense-data:
```

**Foreign Server Setup**
```yaml
# Minimal setup for scraping service
version: '3.8'

services:
  scraper:
    image: pasaj-scraper:latest
    ports:
      - "3001:3001"
    environment:
      - NODE_ENV=production
      - IRAN_SERVER_URL=https://api.pasaj.ir
      - BUNNY_CDN_KEY=${BUNNY_CDN_KEY}
    deploy:
      replicas: 1
      resources:
        limits:
          cpus: '1'
          memory: 2G
```

### CI/CD Pipeline

```yaml
# .github/workflows/deploy.yml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Build Docker images
        run: |
          docker build -t pasaj-api:${{ github.sha }} ./api
          docker build -t pasaj-frontend:${{ github.sha }} ./frontend
      
      - name: Push to registry
        run: |
          docker push pasaj-api:${{ github.sha }}
          docker push pasaj-frontend:${{ github.sha }}
      
      - name: Deploy to Iran server
        uses: appleboy/ssh-action@master
        with:
          host: ${{ secrets.IRAN_SERVER_HOST }}
          username: ${{ secrets.SSH_USER }}
          key: ${{ secrets.SSH_KEY }}
          script: |
            cd /opt/pasaj
            docker-compose pull
            docker-compose up -d
            docker-compose exec api npm run migrate
      
      - name: Deploy to foreign server
        uses: appleboy/ssh-action@master
        with:
          host: ${{ secrets.FOREIGN_SERVER_HOST }}
          username: ${{ secrets.SSH_USER }}
          key: ${{ secrets.SSH_KEY }}
          script: |
            cd /opt/pasaj-scraper
            docker-compose pull
            docker-compose up -d
```

### Monitoring & Logging

**Logging Stack**
- Application logs: Winston (JSON format)
- Log aggregation: Loki or ELK stack
- Metrics: Prometheus + Grafana
- Error tracking: Sentry
- Uptime monitoring: UptimeRobot

**Key Metrics to Monitor**
- API response time (p50, p95, p99)
- Error rate
- Upload success rate
- Processing queue length
- Database query performance
- CDN cache hit rate
- Storage usage per user
- Active users (DAU, MAU)

**Alerting Rules**
```yaml
# Prometheus alerts
groups:
  - name: pasaj
    rules:
      - alert: HighErrorRate
        expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.05
        for: 5m
        annotations:
          summary: "High error rate detected"
      
      - alert: SlowAPIResponse
        expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 2
        for: 5m
        annotations:
          summary: "API response time is slow"
      
      - alert: QueueBacklog
        expr: bullmq_queue_length > 1000
        for: 10m
        annotations:
          summary: "Processing queue has backlog"
```

### Backup Strategy

**Database Backups**
- Full backup: Daily at 2 AM Iran time
- Incremental backup: Every 6 hours
- Retention: 30 days
- Storage: Separate server + cloud storage (S3-compatible)

**Backup Script**
```bash
#!/bin/bash
# backup.sh

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/mongodb"

# MongoDB backup
mongodump --uri="mongodb://localhost:27017/pasaj" --out="$BACKUP_DIR/$DATE"

# Compress
tar -czf "$BACKUP_DIR/$DATE.tar.gz" "$BACKUP_DIR/$DATE"
rm -rf "$BACKUP_DIR/$DATE"

# Upload to S3
aws s3 cp "$BACKUP_DIR/$DATE.tar.gz" "s3://pasaj-backups/mongodb/$DATE.tar.gz"

# Delete local backup older than 7 days
find "$BACKUP_DIR" -name "*.tar.gz" -mtime +7 -delete

# Delete S3 backups older than 30 days
aws s3 ls "s3://pasaj-backups/mongodb/" | while read -r line; do
  createDate=$(echo $line | awk {'print $1" "$2'})
  createDate=$(date -d "$createDate" +%s)
  olderThan=$(date -d "30 days ago" +%s)
  if [[ $createDate -lt $olderThan ]]; then
    fileName=$(echo $line | awk {'print $4'})
    aws s3 rm "s3://pasaj-backups/mongodb/$fileName"
  fi
done
```

### Scaling Strategy

**Horizontal Scaling**
- API servers: Scale based on CPU usage (target: 70%)
- Worker processes: Scale based on queue length
- Database: MongoDB replica set with read replicas

**Vertical Scaling**
- Start with 4GB RAM, 2 CPU cores
- Monitor and upgrade as needed
- Database server: 8GB RAM minimum

**Load Balancing**
```nginx
# nginx.conf
upstream api_backend {
    least_conn;
    server api1:3000;
    server api2:3000;
    server api3:3000;
}

upstream frontend_backend {
    server frontend1:3000;
    server frontend2:3000;
}

server {
    listen 443 ssl http2;
    server_name pasaj.ir;

    ssl_certificate /etc/ssl/certs/pasaj.crt;
    ssl_certificate_key /etc/ssl/private/pasaj.key;

    location /api {
        proxy_pass http://api_backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        proxy_pass http://frontend_backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

## Testing Strategy

### Testing Pyramid

```
        /\
       /  \
      / E2E \
     /--------\
    /          \
   / Integration \
  /--------------\
 /                \
/   Unit + PBT     \
--------------------
```

**Unit Tests (60%)**
- Test individual functions and methods
- Mock external dependencies
- Fast execution (<1s per test)
- Target: 80% code coverage

**Property-Based Tests (20%)**
- Test universal properties across many inputs
- Minimum 100 iterations per property
- Focus on business logic and data transformations
- Catch edge cases automatically

**Integration Tests (15%)**
- Test API endpoints
- Test database operations
- Test external service integrations
- Use test database

**E2E Tests (5%)**
- Test critical user flows
- Upload → Process → Display
- Registration → Verification → Import
- Use Playwright or Cypress

### Property-Based Testing

We will use property-based testing to verify correctness properties. Each property will be tested with a minimum of 100 randomly generated inputs to ensure comprehensive coverage.

**Testing Library Selection**
- **TypeScript/JavaScript**: fast-check
- Minimum 100 iterations per property test
- Each test tagged with feature name and property number

**Example Property Test Structure**
```typescript
import fc from 'fast-check';

describe('Feature: pasaj-platform, Property 1: Upload preserves content', () => {
  it('should preserve content metadata after upload', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          title: fc.string({ minLength: 1, maxLength: 200 }),
          description: fc.string({ maxLength: 2000 }),
          tags: fc.array(fc.string(), { maxLength: 10 }),
        }),
        async (metadata) => {
          const uploaded = await uploadContent(metadata);
          expect(uploaded.title).toBe(metadata.title);
          expect(uploaded.description).toBe(metadata.description);
          expect(uploaded.tags).toEqual(metadata.tags);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

Now I need to read the requirements document to perform the prework analysis for correctness properties. Since the requirements file appears empty, I'll ask the user about this.


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Upload Completion Resilience

*For any* valid file and upload session, if the upload is interrupted at any chunk, resuming the upload should result in the same final content as a non-interrupted upload.

**Validates: Requirements 1.1, 1.2, 1.3**

### Property 2: Compression Quality Preservation

*For any* video file, client-side compression should produce a file that is smaller than the original while maintaining a minimum quality threshold (PSNR > 30dB for medium quality).

**Validates: Requirements 1.4**

### Property 3: Processing Pipeline Completeness

*For any* uploaded video content, the processing pipeline should produce all required artifacts (compressed video, thumbnail, metadata) or fail with a clear error state—never leaving content in a partial state.

**Validates: Requirements 2.1, 2.2, 2.3**

### Property 4: Storage Quota Enforcement

*For any* user and subscription tier, attempting to upload content that would exceed the tier's storage limit should be rejected before the upload completes, and the user's storage usage should never exceed their quota.

**Validates: Requirements 3.1, 3.2**

### Property 5: Verification Code Validation

*For any* verification code and Instagram username, the system should accept the code if and only if it appears in the user's recent story, post, or bio within the verification time window.

**Validates: Requirements 4.2**

### Property 6: Product CRUD Round-Trip

*For any* valid product data, creating a product and then retrieving it should return data equivalent to what was created (excluding system-generated fields like timestamps and IDs).

**Validates: Requirements 5.1**

### Property 7: Content-Product Bidirectional Linking

*For any* content and product, linking a product to content should make the product appear in the content's product list AND make the content appear in the product's linked content list.

**Validates: Requirements 5.2**

### Property 8: Search Result Relevance

*For any* search query containing valid terms, all returned results should contain at least one of the query terms in their searchable fields (name, description, tags).

**Validates: Requirements 5.3**

### Property 9: QR Code Round-Trip

*For any* storefront URL, generating a QR code and then decoding it should produce the original URL.

**Validates: Requirements 6.3**

### Property 10: Short Link Redirection

*For any* storefront URL, creating a short link should produce a URL that redirects to the original storefront URL.

**Validates: Requirements 6.4**

### Property 11: View Count Monotonicity

*For any* content, the view count should be monotonically increasing—each tracked view should increment the count by exactly 1, and the count should never decrease.

**Validates: Requirements 7.1, 7.2**

### Property 12: Feature Access Control

*For any* feature and user, the user should have access to the feature if and only if their current subscription tier includes that feature.

**Validates: Requirements 8.1**

### Property 13: Usage Calculation Accuracy

*For any* user, the calculated storage usage should equal the sum of all their content file sizes, and bandwidth usage should equal the sum of all content delivery sizes.

**Validates: Requirements 8.2**

### Property 14: Cross-Server Data Consistency

*For any* content uploaded to one server, after synchronization completes, querying either server should return equivalent content data (excluding server-specific URLs).

**Validates: Requirements 9.1, 9.2**

### Property 15: Persian Locale Formatting

*For any* date, time, or number, formatting with Persian locale should produce output using Persian calendar (for dates) and Persian digits (۰-۹) for all numbers.

**Validates: Requirements 10.1, 10.2**

### Property 16: Bulk Import Completeness

*For any* Instagram import job, the final status should account for all requested items—each item should be either successfully imported, failed with an error, or explicitly skipped.

**Validates: Requirements 11.1**

### Property 17: Inventory Consistency

*For any* product with inventory tracking enabled, the inventory quantity should never become negative, and the sum of all inventory changes should equal the current quantity minus the initial quantity.

**Validates: Requirements 12.1**

### Property 18: Low Stock Alert Triggering

*For any* product with inventory tracking and a low stock threshold, when inventory falls below the threshold, an alert should be generated exactly once until inventory is replenished above the threshold.

**Validates: Requirements 12.2**

### Property 19: Product Timestamp Accuracy

*For any* video content with linked products, requesting products at a specific timestamp should return only products whose timestamp ranges include that timestamp.

**Validates: Requirements 13.1, 13.2**

### Property 20: Token Refresh Validity

*For any* valid refresh token, using it to obtain a new access token should produce a valid access token that grants the same permissions as the original, and the refresh token should remain valid for its full lifetime unless explicitly revoked.

**Validates: Requirements 14.1**

### Property 21: Password Hashing Irreversibility

*For any* password, the stored hash should never equal the plain text password, and hashing the same password multiple times should produce different hashes (due to salt), but verification should succeed for all of them.

**Validates: Requirements 14.2**

### Property 22: File Upload Validation

*For any* file, the upload should be accepted if and only if the file type is in the allowed list AND the file size is within the user's subscription tier limit.

**Validates: Requirements 15.1**

### Property 23: Rate Limit Enforcement

*For any* API endpoint with rate limiting, making more requests than the limit within the time window should result in rejection of excess requests with a 429 status code, and requests should be accepted again after the window resets.

**Validates: Requirements 15.2**


## Testing Strategy

### Overview

The Pasaj platform will employ a comprehensive testing strategy combining unit tests, property-based tests, integration tests, and end-to-end tests. This multi-layered approach ensures both specific functionality and general correctness across all inputs.

### Testing Approach

**Dual Testing Philosophy**
- **Unit Tests**: Verify specific examples, edge cases, and error conditions
- **Property-Based Tests**: Verify universal properties across randomized inputs
- Both approaches are complementary and necessary for comprehensive coverage
- Unit tests catch known issues; property tests discover unknown edge cases

### Property-Based Testing Implementation

**Library Selection**
- **Language**: TypeScript/JavaScript
- **Library**: fast-check
- **Minimum Iterations**: 100 runs per property test
- **Tagging**: Each test tagged with feature name and property number

**Property Test Structure**
```typescript
import fc from 'fast-check';
import { describe, it, expect } from 'vitest';

describe('Feature: pasaj-platform, Property 1: Upload Completion Resilience', () => {
  it('should produce identical content regardless of interruptions', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          fileName: fc.string({ minLength: 1, maxLength: 100 }),
          fileSize: fc.integer({ min: 1024, max: 100 * 1024 * 1024 }),
          chunkSize: fc.integer({ min: 1024, max: 5 * 1024 * 1024 }),
          interruptAt: fc.option(fc.integer({ min: 0, max: 100 }), { nil: null }),
        }),
        async ({ fileName, fileSize, chunkSize, interruptAt }) => {
          // Generate mock file
          const file = generateMockFile(fileName, fileSize);
          
          // Upload without interruption
          const normalUpload = await uploadFile(file, chunkSize);
          
          // Upload with interruption and resume
          const interruptedUpload = await uploadFileWithInterruption(
            file,
            chunkSize,
            interruptAt
          );
          
          // Both should produce identical content
          expect(interruptedUpload.hash).toBe(normalUpload.hash);
          expect(interruptedUpload.size).toBe(normalUpload.size);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

**Generator Strategies**

```typescript
// Custom generators for domain objects
const contentGenerator = fc.record({
  title: fc.string({ minLength: 1, maxLength: 200 }),
  description: fc.string({ maxLength: 2000 }),
  type: fc.constantFrom('video', 'image'),
  tags: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 10 }),
  visibility: fc.constantFrom('public', 'private', 'unlisted'),
});

const productGenerator = fc.record({
  name: fc.string({ minLength: 1, maxLength: 200 }),
  description: fc.string({ maxLength: 2000 }),
  price: fc.integer({ min: 0, max: 1000000000 }),
  currency: fc.constantFrom('IRR', 'USD'),
  inventory: fc.record({
    tracked: fc.boolean(),
    quantity: fc.option(fc.integer({ min: 0, max: 10000 })),
    lowStockThreshold: fc.option(fc.integer({ min: 1, max: 100 })),
  }),
  tags: fc.array(fc.string(), { maxLength: 10 }),
  status: fc.constantFrom('active', 'draft', 'archived'),
});

const userGenerator = fc.record({
  email: fc.emailAddress(),
  phone: fc.string({ minLength: 10, maxLength: 15 }).map(s => s.replace(/\D/g, '')),
  displayName: fc.string({ minLength: 1, maxLength: 100 }),
  username: fc.string({ minLength: 3, maxLength: 30 })
    .filter(s => /^[a-z0-9_]+$/.test(s)),
  plan: fc.constantFrom('free', 'pro', 'enterprise'),
});
```

### Unit Testing Strategy

**Focus Areas**
- Specific business logic examples
- Edge cases (empty inputs, boundary values)
- Error conditions and exception handling
- Integration points between modules

**Example Unit Tests**
```typescript
describe('Storage Quota Service', () => {
  it('should reject upload when quota exceeded', async () => {
    const user = await createUser({ plan: 'free' });
    await useStorage(user.id, 4.9 * 1024 * 1024 * 1024); // Use 4.9GB of 5GB
    
    const file = { size: 200 * 1024 * 1024 }; // 200MB file
    
    await expect(uploadFile(user.id, file)).rejects.toThrow('Storage limit exceeded');
  });
  
  it('should allow upload when within quota', async () => {
    const user = await createUser({ plan: 'free' });
    await useStorage(user.id, 4 * 1024 * 1024 * 1024); // Use 4GB of 5GB
    
    const file = { size: 500 * 1024 * 1024 }; // 500MB file
    
    await expect(uploadFile(user.id, file)).resolves.toBeDefined();
  });
  
  it('should handle exactly at quota boundary', async () => {
    const user = await createUser({ plan: 'free' });
    await useStorage(user.id, 5 * 1024 * 1024 * 1024); // Use exactly 5GB
    
    const file = { size: 1024 }; // 1KB file
    
    await expect(uploadFile(user.id, file)).rejects.toThrow('Storage limit exceeded');
  });
});
```

### Integration Testing

**Scope**
- API endpoint testing
- Database operations
- External service integrations
- Queue processing

**Test Environment**
- Separate test database (MongoDB)
- Test Redis instance
- Mock external services (Instagram API, payment gateways)
- Test CDN (local storage)

**Example Integration Test**
```typescript
describe('Content Upload API', () => {
  let app: INestApplication;
  let authToken: string;
  
  beforeAll(async () => {
    app = await createTestApp();
    authToken = await getTestAuthToken();
  });
  
  it('should handle complete upload flow', async () => {
    // Initiate upload
    const initResponse = await request(app.getHttpServer())
      .post('/api/upload/initiate')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        fileName: 'test-video.mp4',
        fileSize: 10 * 1024 * 1024,
        mimeType: 'video/mp4',
      })
      .expect(200);
    
    const { sessionId, chunkUrls } = initResponse.body;
    
    // Upload chunks
    const chunks = createMockChunks(10 * 1024 * 1024, 5 * 1024 * 1024);
    for (let i = 0; i < chunks.length; i++) {
      await request(app.getHttpServer())
        .post(`/api/upload/${sessionId}/chunk`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ chunkIndex: i, data: chunks[i] })
        .expect(200);
    }
    
    // Complete upload
    const completeResponse = await request(app.getHttpServer())
      .post(`/api/upload/${sessionId}/complete`)
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200);
    
    const { contentId } = completeResponse.body;
    
    // Verify content created
    const content = await request(app.getHttpServer())
      .get(`/api/content/${contentId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200);
    
    expect(content.body.status).toBe('processing');
  });
});
```

### End-to-End Testing

**Critical User Flows**
1. **Registration → Verification → First Upload**
2. **Bulk Import → Content Review → Product Linking**
3. **Storefront Customization → Public Access → Analytics**
4. **Subscription Upgrade → Feature Access → Usage Tracking**

**E2E Test Example (Playwright)**
```typescript
import { test, expect } from '@playwright/test';

test('complete onboarding flow', async ({ page }) => {
  // Register
  await page.goto('/register');
  await page.fill('[name="email"]', 'test@example.com');
  await page.fill('[name="password"]', 'SecurePass123');
  await page.fill('[name="phone"]', '09123456789');
  await page.click('button[type="submit"]');
  
  // Verify Instagram
  await expect(page).toHaveURL('/verify-instagram');
  await page.fill('[name="username"]', 'test_user');
  await page.click('button:has-text("ارسال کد")');
  
  const verificationCode = await page.textContent('.verification-code');
  
  // Simulate Instagram verification (mock)
  await mockInstagramVerification('test_user', verificationCode);
  
  await page.click('button:has-text("تایید")');
  
  // Upload first content
  await expect(page).toHaveURL('/dashboard');
  await page.setInputFiles('input[type="file"]', 'test-video.mp4');
  
  await expect(page.locator('.upload-progress')).toBeVisible();
  await expect(page.locator('.upload-complete')).toBeVisible({ timeout: 30000 });
  
  // Verify content appears
  await expect(page.locator('.content-item')).toHaveCount(1);
});
```

### Test Coverage Goals

**Coverage Targets**
- Unit tests: 80% code coverage
- Property tests: 100% of correctness properties
- Integration tests: All API endpoints
- E2E tests: All critical user flows

**Coverage Monitoring**
```json
{
  "jest": {
    "coverageThreshold": {
      "global": {
        "branches": 75,
        "functions": 80,
        "lines": 80,
        "statements": 80
      }
    }
  }
}
```

### Continuous Testing

**CI Pipeline**
```yaml
# .github/workflows/test.yml
name: Test

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    
    services:
      mongodb:
        image: mongo:7
        ports:
          - 27017:27017
      redis:
        image: redis:7
        ports:
          - 6379:6379
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '20'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run unit tests
        run: npm run test:unit
      
      - name: Run property tests
        run: npm run test:property
      
      - name: Run integration tests
        run: npm run test:integration
        env:
          MONGODB_URI: mongodb://localhost:27017/pasaj-test
          REDIS_URL: redis://localhost:6379
      
      - name: Run E2E tests
        run: npm run test:e2e
      
      - name: Upload coverage
        uses: codecov/codecov-action@v3
```

### Performance Testing

**Load Testing**
- Tool: k6 or Artillery
- Scenarios:
  - Concurrent uploads: 100 users
  - API requests: 1000 req/s
  - Storefront views: 10,000 concurrent users

**Example Load Test**
```javascript
// k6 script
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '2m', target: 100 }, // Ramp up
    { duration: '5m', target: 100 }, // Stay at 100 users
    { duration: '2m', target: 0 },   // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'], // 95% of requests under 2s
    http_req_failed: ['rate<0.01'],    // Less than 1% errors
  },
};

export default function () {
  const res = http.get('https://pasaj.ir/api/content');
  check(res, {
    'status is 200': (r) => r.status === 200,
    'response time < 2s': (r) => r.timings.duration < 2000,
  });
  sleep(1);
}
```

### Test Data Management

**Test Data Strategy**
- Use factories for generating test data
- Seed database with realistic data for E2E tests
- Clean up test data after each test
- Use transactions for test isolation

**Example Factory**
```typescript
import { faker } from '@faker-js/faker';

export class UserFactory {
  static create(overrides?: Partial<User>): User {
    return {
      email: faker.internet.email(),
      phone: faker.phone.number('09#########'),
      displayName: faker.person.fullName(),
      username: faker.internet.userName().toLowerCase(),
      plan: 'free',
      ...overrides,
    };
  }
  
  static createMany(count: number, overrides?: Partial<User>): User[] {
    return Array.from({ length: count }, () => this.create(overrides));
  }
}
```

---

## Summary

This design document provides a comprehensive technical blueprint for the Pasaj platform, covering:

- **Hybrid architecture** optimized for Iranian internet conditions
- **Auto-upload system** with chunked uploads, resume capability, and background sync
- **Content processing pipeline** with FFmpeg-based video compression
- **Product catalog** with shoppable content linking
- **Public storefronts** with SSR, custom domains, and PWA support
- **Search functionality** with Typesense for Persian text
- **Analytics system** with real-time tracking
- **Subscription management** with tiered feature access
- **Security measures** including JWT auth, rate limiting, and input validation
- **Performance optimizations** including multi-layer caching and CDN delivery
- **Deployment architecture** with Docker and CI/CD
- **Comprehensive testing strategy** with property-based testing for correctness

The design addresses all key requirements while maintaining scalability, security, and performance for the Iranian market.
