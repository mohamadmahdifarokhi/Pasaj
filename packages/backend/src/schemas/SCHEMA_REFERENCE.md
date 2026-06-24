# MongoDB Schema Reference

This document provides a quick reference for all MongoDB schemas in the Pasaj platform.

## Collections Overview

| Collection | Purpose | Key Indexes |
|------------|---------|-------------|
| users | Store user accounts and profiles | email, username, instagram.username |
| content | Store uploaded/imported media content | userId, status, createdAt, tags |
| products | Store product catalog | userId, status, category, tags |
| storefronts | Store storefront configurations | userId, slug, customDomain |
| analytics_events | Store user interaction events | userId, contentId, timestamp (TTL: 90 days) |

## Schema Details

### Users Schema

**Collection:** `users`

**Purpose:** Store user accounts, authentication, and profile information

**Key Fields:**
- `email` (string, unique, required) - User email address
- `username` (string, unique, required) - Unique username for storefront URL
- `phone` (string, required) - Phone number
- `passwordHash` (string, required) - Bcrypt hashed password
- `profile` (object) - Display name, avatar, bio, website
- `instagram` (object) - Instagram username, verification status
- `subscription` (object) - Plan (free/pro/enterprise), status, period end
- `settings` (object) - Language, timezone, notification preferences

**Indexes:**
- `email` (unique) - Fast login lookup
- `username` (unique) - Fast storefront URL resolution
- `instagram.username` (sparse) - Instagram account lookup

**Timestamps:** `createdAt`, `updatedAt` (automatic)

---

### Content Schema

**Collection:** `content`

**Purpose:** Store all uploaded and imported media content (videos and images)

**Key Fields:**
- `userId` (ObjectId, required) - Owner reference
- `type` (enum: 'video' | 'image', required) - Content type
- `title` (string, required) - Content title
- `description` (string) - Optional description
- `source` (enum: 'upload' | 'instagram' | 'scrape', required) - Content origin
- `sourceMetadata` (object) - Instagram URL, ID, original caption, date
- `media` (object) - Original and processed file URLs, thumbnail
- `metadata` (object) - Duration, resolution, size, format, codec
- `products` (array) - Linked products with timestamps/positions
- `tags` (array of strings) - Content tags
- `category` (string) - Content category
- `status` (enum: 'processing' | 'ready' | 'failed', required) - Processing status
- `visibility` (enum: 'public' | 'private' | 'unlisted', required) - Visibility setting
- `analytics` (object) - Views, unique views, watch time, completion rate

**Indexes:**
- `userId` - Find all content for a user
- `status` - Filter by processing status
- `createdAt` (descending) - Chronological ordering
- `tags` - Tag-based filtering
- `userId + status` (compound) - User's content by status
- `userId + createdAt` (compound, descending) - User's content chronologically

**Timestamps:** `createdAt`, `updatedAt`, `publishedAt`

---

### Products Schema

**Collection:** `products`

**Purpose:** Store product catalog with variants, inventory, and pricing

**Key Fields:**
- `userId` (ObjectId, required) - Owner reference
- `name` (string, required) - Product name
- `description` (string, required) - Product description
- `price` (number, required, min: 0) - Base price
- `currency` (enum: 'IRR' | 'USD', required) - Currency
- `compareAtPrice` (number) - Original price for discounts
- `images` (array of strings) - Product image URLs
- `variants` (array) - Product variants with options, pricing, inventory
- `inventory` (object) - Tracking, quantity, low stock threshold, backorder
- `category` (string, required) - Product category
- `tags` (array of strings) - Product tags
- `sku` (string) - Stock keeping unit
- `barcode` (string) - Product barcode
- `weight` (number) - Product weight
- `dimensions` (object) - Length, width, height, unit
- `linkedContent` (array of ObjectIds) - Associated content
- `externalLinks` (array) - Website, Instagram, Telegram, WhatsApp links
- `status` (enum: 'active' | 'draft' | 'archived', required) - Product status
- `seo` (object) - SEO title, description, keywords
- `analytics` (object) - Views, clicks, conversion rate

**Indexes:**
- `userId` - Find all products for a user
- `status` - Filter by product status
- `category` - Category-based filtering
- `userId + status` (compound) - User's products by status
- `tags` - Tag-based filtering

**Timestamps:** `createdAt`, `updatedAt`

---

### Storefronts Schema

**Collection:** `storefronts`

**Purpose:** Store storefront configuration, theme, and branding

**Key Fields:**
- `userId` (ObjectId, unique, required) - Owner reference (one storefront per user)
- `slug` (string, unique, required) - URL slug (same as username)
- `customDomain` (object) - Custom domain, verification, SSL status
- `theme` (object) - Colors, font, layout, grid columns
- `branding` (object) - Logo, cover image, favicon, powered-by visibility
- `seo` (object) - Title, description, keywords, OG image
- `socialLinks` (object) - Instagram, Telegram, WhatsApp, website
- `settings` (object) - Display preferences, search, filters, contact info
- `analytics` (object) - Total views, unique visitors, session duration

**Indexes:**
- `userId` (unique) - One storefront per user
- `slug` (unique) - Fast storefront URL resolution
- `customDomain.domain` (unique, sparse) - Custom domain lookup

**Timestamps:** `createdAt`, `updatedAt`

---

### Analytics Events Schema

**Collection:** `analytics_events`

**Purpose:** Store user interaction events for analytics (auto-deleted after 90 days)

**Key Fields:**
- `type` (enum: 'view' | 'click' | 'share' | 'save' | 'product_click', required) - Event type
- `userId` (ObjectId, required) - Content/product owner
- `contentId` (ObjectId) - Associated content
- `productId` (ObjectId) - Associated product
- `metadata` (object, required) - IP, user agent, referrer, location, device, browser, OS
- `sessionId` (string, required) - Session identifier
- `timestamp` (Date, required) - Event timestamp

**Indexes:**
- `userId` - Find all events for a user
- `contentId` - Find all events for content
- `productId` - Find all events for product
- `timestamp` (descending) - Chronological ordering
- `sessionId` - Session-based analytics
- `userId + timestamp` (compound, descending) - User events chronologically
- `contentId + timestamp` (compound, descending) - Content events chronologically
- `timestamp` (TTL: 90 days) - Auto-delete old events

**Timestamps:** `createdAt`, `updatedAt` (automatic)

**TTL:** Events are automatically deleted after 90 days (7,776,000 seconds)

---

## Index Strategy

### Performance Optimization

1. **Single-field indexes** for common queries (userId, status, etc.)
2. **Compound indexes** for frequently combined filters (userId + status)
3. **Sparse indexes** for optional fields (instagram.username, customDomain)
4. **TTL indexes** for automatic data cleanup (analytics_events)

### Query Patterns

**Find user's content chronologically:**
```javascript
db.content.find({ userId: ObjectId("...") }).sort({ createdAt: -1 })
// Uses: userId + createdAt compound index
```

**Find active products by category:**
```javascript
db.products.find({ userId: ObjectId("..."), status: "active", category: "electronics" })
// Uses: userId + status compound index, then filters by category
```

**Find storefront by custom domain:**
```javascript
db.storefronts.findOne({ "customDomain.domain": "example.com" })
// Uses: customDomain.domain sparse unique index
```

**Get recent analytics events:**
```javascript
db.analytics_events.find({ contentId: ObjectId("...") }).sort({ timestamp: -1 }).limit(100)
// Uses: contentId + timestamp compound index
```

## Data Relationships

```
User (1) ──────────── (many) Content
  │                      │
  │                      └─── (many) Products (via products array)
  │
  ├─────────────── (many) Products
  │                      │
  │                      └─── (many) Content (via linkedContent array)
  │
  ├─────────────── (1) Storefront
  │
  └─────────────── (many) AnalyticsEvents
                         │
                         ├─── (1) Content
                         └─── (1) Product
```

## Migration Commands

```bash
# Initialize all schemas and indexes
pnpm --filter @pasaj/backend migrate:init

# Verify schemas and indexes
pnpm --filter @pasaj/backend migrate:verify
```

## Notes

- All schemas use automatic timestamps (`createdAt`, `updatedAt`)
- ObjectId references use MongoDB's native ObjectId type
- Enums are enforced at the schema level
- Unique indexes prevent duplicate entries
- Sparse indexes only index documents where the field exists
- TTL indexes automatically delete old documents
