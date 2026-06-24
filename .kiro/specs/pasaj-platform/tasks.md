# Implementation Plan: Pasaj Platform

## Overview

This implementation plan breaks down the Pasaj platform into discrete, actionable coding tasks organized by feature area. The plan follows a phased approach prioritizing the MVP foundation (auto-upload system, authentication, content processing) before moving to growth features (bulk import, advanced search, analytics) and scale features (AI, white-label, mobile).

The implementation uses TypeScript with Next.js 15 for the frontend and NestJS for the backend, MongoDB for data storage, Redis for caching and queues, and Typesense for search. All tasks build incrementally, with each step validating functionality through code before proceeding.

## Tasks

## Phase 1: MVP Foundation (Months 1-3)

### 1. Project Setup and Infrastructure

- [x] 1.1 Initialize monorepo structure with pnpm workspaces
  - Create root package.json with workspace configuration
  - Set up packages: frontend (Next.js 15), backend (NestJS), shared (types/utils)
  - Configure TypeScript with strict mode and path aliases
  - Set up ESLint and Prettier with Persian/RTL-aware rules
  - _Requirements: All features depend on this foundation_

- [x] 1.2 Configure Docker development environment
  - Create docker-compose.yml with MongoDB, Redis, Typesense services
  - Set up development Dockerfiles for frontend and backend
  - Configure volume mounts for hot reload
  - Add health checks for all services
  - _Requirements: 11.1, 11.2 (Hybrid architecture foundation)_

- [x] 1.3 Set up database schemas and indexes
  - Define MongoDB collections: users, content, products, storefronts, analytics_events
  - Create indexes for users (email, username, instagram.username)
  - Create indexes for content (userId, status, createdAt, tags)
  - Create indexes for products (userId, status, category)
  - Write migration scripts for schema initialization
  - _Requirements: 1.1, 1.2, 1.3 (Data persistence)_


- [x] 1.4 Configure Redis for caching and queues
  - Set up Redis connection with retry logic
  - Configure BullMQ for job processing
  - Create queue definitions: upload-processing, video-compression, content-replication
  - Set up Redis key patterns for sessions, cache, rate limiting
  - _Requirements: 3.5, 12.5 (Background processing)_

- [x] 1.5 Initialize Typesense search engine
  - Create Typesense client configuration
  - Define content collection schema with Persian text support
  - Define products collection schema with faceted search
  - Configure Persian text normalization and tokenization
  - _Requirements: 7.1, 7.2, 7.3 (Search functionality)_

- [x] 1.6 Set up CDN integration (ArvanCloud for Iran)
  - Configure ArvanCloud SDK for file uploads
  - Implement signed URL generation for private content
  - Set up CDN purge functionality
  - Configure cache headers and TTL policies
  - _Requirements: 16.1, 16.2, 16.4 (Content delivery)_

### 2. Authentication and User Management

- [x] 2.1 Implement user registration system
  - Create User model with validation
  - Build registration API endpoint accepting email, password, phone, Instagram handle
  - Implement bcrypt password hashing (cost factor 12)
  - Add email uniqueness validation
  - Send confirmation email using Persian template
  - _Requirements: 1.1, 1.2, 1.4, 19.2, 19.3_

- [x] 2.2 Write property test for user registration
  - **Property 6: Product CRUD Round-Trip** (adapted for users)
  - **Validates: Requirements 1.1, 1.2**
  - Test that creating a user and retrieving it returns equivalent data
  - Use fast-check with 100 iterations

- [x] 2.3 Implement JWT authentication
  - Create JWT service with access token (15min) and refresh token (7 days)
  - Implement login endpoint with rate limiting (5 attempts per 15 minutes)
  - Store tokens in httpOnly cookies
  - Add CSRF protection with double-submit cookie pattern
  - _Requirements: 19.1, 19.3, 19.7, 19.8_

- [x] 2.4 Write property test for token refresh
  - **Property 20: Token Refresh Validity**
  - **Validates: Requirements 19.7**
  - Test that refresh tokens produce valid access tokens with same permissions
  - Use fast-check with 100 iterations

- [x] 2.5 Build password reset functionality
  - Create password reset request endpoint
  - Generate secure reset tokens with 1-hour expiration
  - Send reset email with Persian template
  - Implement reset confirmation endpoint
  - _Requirements: 19.5, 19.6_

- [x] 2.6 Write property test for password hashing
  - **Property 21: Password Hashing Irreversibility**
  - **Validates: Requirements 19.3**
  - Test that hashes never equal plaintext and verification works for all hashes
  - Use fast-check with 100 iterations

- [x] 2.7 Implement session management
  - Create session storage in Redis with 7-day TTL
  - Build session middleware for request authentication
  - Add session refresh on activity
  - Implement logout with session cleanup
  - _Requirements: 19.7_


### 3. Instagram Verification System

- [x] 3.1 Create verification request system
  - Build VerificationRequest model with status tracking
  - Implement verification code generation (8-character alphanumeric)
  - Create API endpoint to initiate verification
  - Store verification attempts with timestamps
  - _Requirements: 2.1, 2.4_

- [x] 3.2 Implement OAuth verification method
  - Integrate Instagram OAuth provider
  - Build OAuth callback handler
  - Verify Instagram username matches claimed account
  - Mark account as verified on success
  - _Requirements: 2.2, 2.3_

- [x] 3.3 Build verification code validation
  - Create scraper to check Instagram stories for verification code
  - Implement post caption checking for verification code
  - Add bio link verification
  - Complete verification within 120 seconds
  - _Requirements: 2.5, 2.6, 2.7_

- [x] 3.4 Write property test for verification code validation
  - **Property 5: Verification Code Validation**
  - **Validates: Requirements 2.5**
  - Test that codes are accepted if and only if they appear in the correct location
  - Use fast-check with 100 iterations

- [x] 3.5 Implement screenshot upload verification
  - Create file upload endpoint for verification screenshots
  - Store screenshots in CDN
  - Queue for manual review with 24-hour SLA
  - Build admin review interface
  - _Requirements: 2.8_

- [x] 3.6 Add verification uniqueness constraint
  - Implement check for existing verified accounts per Instagram handle
  - Reject verification if handle already verified
  - Add database unique index on verified Instagram usernames
  - _Requirements: 2.10_

### 4. Auto-Upload System (HIGHEST PRIORITY)

- [x] 4.1 Build chunked upload initialization
  - Create UploadSession model with progress tracking
  - Implement upload initiation endpoint
  - Generate chunk upload URLs
  - Store session in Redis with 24-hour TTL
  - _Requirements: 3.1, 3.2_

- [x] 4.2 Implement chunk upload handler
  - Create chunk upload endpoint accepting binary data
  - Validate chunk size and sequence
  - Store chunks in temporary storage
  - Update upload progress in real-time
  - _Requirements: 3.4_

- [x] 4.3 Write property test for upload completion resilience
  - **Property 1: Upload Completion Resilience**
  - **Validates: Requirements 3.1, 3.2, 3.3**
  - Test that interrupted uploads produce same result as non-interrupted
  - Use fast-check with 100 iterations

- [x] 4.4 Build upload completion handler
  - Implement upload completion endpoint
  - Merge chunks into final file
  - Calculate file hash for integrity verification
  - Create Content record in database
  - Queue for processing
  - _Requirements: 3.5_

- [x] 4.5 Add upload resume functionality
  - Implement resume endpoint to retrieve upload session
  - Return list of completed chunks
  - Allow client to resume from last successful chunk
  - _Requirements: 3.9_

- [x] 4.6 Implement storage quota validation
  - Create storage calculation service
  - Check quota before accepting uploads
  - Reject uploads exceeding quota with clear error message
  - _Requirements: 3.6, 13.2, 13.9_

- [x] 4.7 Write property test for storage quota enforcement
  - **Property 4: Storage Quota Enforcement**
  - **Validates: Requirements 3.6, 13.2**
  - Test that uploads are rejected before completion when exceeding quota
  - Use fast-check with 100 iterations


- [x] 4.8 Build batch upload support
  - Extend upload API to accept multiple files
  - Create parallel upload sessions (max 50 files)
  - Track batch progress across all files
  - Return batch completion status
  - _Requirements: 3.8_

- [x] 4.9 Implement file format validation
  - Validate MIME types: JPEG, PNG, MP4, MOV, HEVC
  - Check file extensions match MIME types
  - Validate file headers for security
  - _Requirements: 3.2, 22.1_

- [x] 4.10 Write property test for file upload validation
  - **Property 22: File Upload Validation**
  - **Validates: Requirements 3.2, 22.1**
  - Test that uploads are accepted if and only if type and size are valid
  - Use fast-check with 100 iterations

- [x] 4.11 Add Persian caption support
  - Implement UTF-8 encoding for captions
  - Validate Persian text without encoding errors
  - Store captions with RTL markers
  - _Requirements: 3.10_

- [x] 4.12 Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

### 5. Content Processing Pipeline

- [x] 5.1 Set up FFmpeg video compression service
  - Install FFmpeg in Docker container
  - Create video compression worker
  - Configure H.264 codec with AAC audio
  - Implement quality presets: low (CRF 28), medium (CRF 25), high (CRF 22)
  - _Requirements: 3.3, 12.1, 12.2, 12.3_

- [x] 5.2 Write property test for compression quality preservation
  - **Property 2: Compression Quality Preservation**
  - **Validates: Requirements 3.3**
  - Test that compressed files are smaller while maintaining quality threshold
  - Use fast-check with 100 iterations

- [x] 5.3 Implement multi-resolution video generation
  - Generate 1080p, 720p, and 480p variants
  - Maintain aspect ratio during scaling
  - Store all variants in CDN
  - _Requirements: 12.4_

- [x] 5.4 Build thumbnail generation
  - Extract frame at 1 second mark
  - Generate 360p thumbnail image
  - Store thumbnail in CDN
  - _Requirements: 12.10_

- [x] 5.5 Create metadata extraction service
  - Extract video duration, resolution, codec
  - Calculate file size and format
  - Store metadata in Content model
  - _Requirements: 3.5_

- [x] 5.6 Implement processing queue with BullMQ
  - Create video-processing queue
  - Add job retry logic with exponential backoff
  - Track processing status in database
  - Send completion notifications
  - _Requirements: 12.8_

- [x] 5.7 Write property test for processing pipeline completeness
  - **Property 3: Processing Pipeline Completeness**
  - **Validates: Requirements 12.1, 12.2, 12.3**
  - Test that processing produces all artifacts or fails cleanly
  - Use fast-check with 100 iterations

- [x] 5.8 Add watermark for Free tier
  - Detect user subscription tier
  - Apply watermark overlay to videos and images
  - Position watermark in bottom-right corner
  - _Requirements: 3.7, 13.5, 13.6_

- [x] 5.9 Build image optimization
  - Convert images to WebP format
  - Generate responsive image sizes
  - Optimize JPEG/PNG compression
  - _Requirements: 16.4_

- [x] 5.10 Implement processing error handling
  - Catch FFmpeg errors and log details
  - Retain original file on processing failure
  - Update Content status to 'failed' with error message
  - _Requirements: 12.7_


### 6. Basic Product Catalog

- [x] 6.1 Create Product model and validation
  - Define Product schema with name, description, price, images
  - Add inventory tracking fields
  - Implement validation rules (price >= 0, name length 1-200)
  - Support Persian text in all fields
  - _Requirements: 5.1, 5.8_

- [x] 6.2 Build product CRUD API endpoints
  - Implement POST /api/products (create)
  - Implement GET /api/products (list with pagination)
  - Implement GET /api/products/:id (retrieve)
  - Implement PUT /api/products/:id (update)
  - Implement DELETE /api/products/:id (delete)
  - _Requirements: 5.1_

- [x] 6.3 Write property test for product CRUD round-trip
  - **Property 6: Product CRUD Round-Trip**
  - **Validates: Requirements 5.1**
  - Test that creating and retrieving a product returns equivalent data
  - Use fast-check with 100 iterations

- [x] 6.4 Implement product-content linking
  - Create ProductLink model with timestamp and position
  - Build API to associate products with content
  - Support up to 20 products per content item
  - Store bidirectional references
  - _Requirements: 5.2, 5.3, 5.5_

- [x] 6.5 Write property test for content-product bidirectional linking
  - **Property 7: Content-Product Bidirectional Linking**
  - **Validates: Requirements 5.2**
  - Test that linking creates references in both directions
  - Use fast-check with 100 iterations

- [x] 6.6 Add product image management
  - Support multiple product images (array)
  - Upload images to CDN
  - Generate thumbnails for product images
  - _Requirements: 5.1_

- [x] 6.7 Implement product variants
  - Create ProductVariant model with options (size, color, etc.)
  - Support variant-specific pricing and inventory
  - Link variants to parent product
  - _Requirements: 5.1_

- [x] 6.8 Build product deletion with link cleanup
  - Remove all ProductLinks when product deleted
  - Update linked content to remove product references
  - _Requirements: 5.6_

- [x] 6.9 Add product reordering on content
  - Implement API to reorder products on a content item
  - Update position/sequence in ProductLink
  - _Requirements: 5.7_

### 7. Public Storefront Pages

- [x] 7.1 Create Storefront model and settings
  - Define Storefront schema with theme, branding, SEO fields
  - Initialize default storefront on user registration
  - Store theme colors, layout preferences
  - _Requirements: 6.1, 6.8_

- [x] 7.2 Build Next.js dynamic storefront routes
  - Create /[username] dynamic route
  - Implement SSR for SEO optimization
  - Add ISR with 60-second revalidation
  - _Requirements: 6.1, 6.5_

- [x] 7.3 Implement storefront content display
  - Fetch user's content in reverse chronological order
  - Implement infinite scroll with 20 items per page
  - Display content with thumbnails and metadata
  - _Requirements: 6.2, 6.6_

- [x] 7.4 Add product tags on content
  - Display clickable product tags on content items
  - Position tags at specified timestamps (videos) or coordinates (images)
  - Link tags to product detail view
  - _Requirements: 6.4_

- [x] 7.5 Build responsive mobile layout
  - Implement mobile-first responsive design
  - Test on various screen sizes
  - Optimize touch interactions
  - _Requirements: 6.3_

- [x] 7.6 Implement Persian/RTL layout
  - Apply RTL direction to all text
  - Mirror layout for RTL (navigation, buttons)
  - Use Persian fonts (Vazir, IRANSans)
  - _Requirements: 6.10, 18.1, 18.2_


- [x] 7.7 Add storefront header with branding
  - Display store name, logo, and description
  - Show contact information and social links
  - _Requirements: 6.8, 6.9_

- [x] 7.8 Implement SEO metadata generation
  - Generate Open Graph tags for social sharing
  - Create Twitter Card metadata
  - Add structured data (JSON-LD) for products
  - _Requirements: 6.1_

- [x] 7.9 Optimize storefront performance
  - Implement edge caching at CDN level
  - Lazy load images below fold
  - Preload critical assets
  - Target <2s load time on 3G
  - _Requirements: 6.5_

- [x] 7.10 Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

### 8. Subscription Management

- [x] 8.1 Create Subscription model
  - Define subscription tiers: Free, Starter, Growth, Enterprise
  - Store plan, status, period dates
  - Track feature access flags
  - _Requirements: 13.1, 13.2_

- [x] 8.2 Implement subscription tier enforcement
  - Create middleware to check feature access
  - Enforce storage quotas: 10GB (Free), 50GB (Starter), 150GB (Growth), Unlimited (Enterprise)
  - Block operations exceeding tier limits
  - _Requirements: 13.2, 13.3, 13.4_

- [x] 8.3 Write property test for feature access control
  - **Property 12: Feature Access Control**
  - **Validates: Requirements 13.2**
  - Test that users have access if and only if their tier includes the feature
  - Use fast-check with 100 iterations

- [x] 8.4 Build storage usage calculation
  - Sum all content file sizes per user
  - Calculate percentage of quota used
  - Update usage in real-time on uploads
  - _Requirements: 13.9_

- [x] 8.5 Write property test for usage calculation accuracy
  - **Property 13: Usage Calculation Accuracy**
  - **Validates: Requirements 13.9**
  - Test that calculated usage equals sum of all content sizes
  - Use fast-check with 100 iterations

- [x] 8.6 Implement subscription upgrade/downgrade
  - Create API endpoints for plan changes
  - Apply new features and quotas immediately on upgrade
  - Maintain existing content on downgrade but block new uploads
  - _Requirements: 13.3, 13.4_

- [x] 8.7 Add storage quota warnings
  - Send notification at 80% usage
  - Display quota usage in dashboard
  - _Requirements: 13.10_

- [x] 8.8 Build storage overage billing
  - Calculate overage in GB when quota exceeded
  - Charge 60,000 IRR per GB per month
  - Display overage charges before billing
  - _Requirements: 14.1, 14.2, 14.3_

- [x] 8.9 Implement watermark removal on upgrade
  - Remove watermarks from existing content when upgrading from Free
  - Reprocess content without watermark
  - _Requirements: 13.5, 13.6_

### 9. PWA Implementation

- [x] 9.1 Create service worker with caching
  - Implement service worker registration
  - Cache static assets (CSS, JS, fonts)
  - Use cache-first strategy for assets
  - Use network-first strategy for API calls
  - _Requirements: 10.2, 10.7_

- [x] 9.2 Add offline content display
  - Cache storefront content for offline viewing
  - Display cached content when offline
  - Show offline indicator in UI
  - _Requirements: 10.3, 10.6_

- [x] 9.3 Implement background sync for uploads
  - Queue uploads in IndexedDB when offline
  - Register background sync event
  - Automatically upload when connection restores
  - _Requirements: 10.4, 10.5_


- [x] 9.4 Create app manifest for installation
  - Define manifest.json with Persian name and description
  - Add app icons in multiple sizes
  - Configure display mode and theme colors
  - _Requirements: 10.1, 10.8_

- [x] 9.5 Implement push notifications
  - Set up push notification service
  - Request notification permissions
  - Handle push events in service worker
  - _Requirements: 10.9_

- [x] 9.6 Optimize PWA storage usage
  - Limit cached storage to 50MB
  - Implement cache eviction strategy
  - Clean up old cached content
  - _Requirements: 10.10_

### 10. Landing Page with Scroll Animation

- [x] 10.1 Copy animation frames to project assets
  - Copy 224 frame images from /home/mti/Downloads/ezgif-212e4c39a85e8b8a-jpg to project assets directory
  - Organize frames in public/assets/landing-animation/ directory
  - Verify all frames (ezgif-frame-001.jpg through ezgif-frame-224.jpg) are present
  - Optimize image sizes for web delivery if needed
  - _Requirements: Landing page animation assets_

- [x] 10.2 Create landing page component with scroll listener
  - Create Next.js landing page component at app/page.tsx (or appropriate route)
  - Implement scroll event listener to track scroll position
  - Set up state management for current frame index
  - Create responsive container for animation display
  - Add Persian/RTL layout support
  - _Requirements: Landing page structure and scroll detection_

- [x] 10.3 Implement frame-by-scroll animation logic
  - Map scroll position to frame index (0-223)
  - Preload all frames for smooth animation
  - Implement efficient frame switching based on scroll
  - Calculate scroll-to-frame ratio for optimal animation speed
  - Handle edge cases (top/bottom of scroll range)
  - _Requirements: Scroll-based frame animation_

- [x] 10.4 Add smooth scroll behavior and performance optimization
  - Implement requestAnimationFrame for smooth rendering
  - Add debouncing/throttling for scroll events
  - Optimize image loading with lazy loading for non-visible frames
  - Use CSS transforms for hardware acceleration
  - Minimize repaints and reflows
  - Test performance on various devices
  - _Requirements: Performance optimization_

- [x] 10.5 Make landing page responsive for mobile and desktop
  - Implement responsive design for all screen sizes
  - Adjust animation container size for different viewports
  - Test on mobile devices (iOS and Android)
  - Ensure touch scrolling works smoothly
  - Optimize frame sizes for mobile bandwidth
  - _Requirements: Responsive design_

- [x] 10.6 Add Persian/RTL support and landing page content
  - Apply RTL layout where appropriate
  - Add Persian text content (headline, description, CTA)
  - Use Persian fonts (Vazir, IRANSans)
  - Add call-to-action button linking to registration/login
  - Ensure animation works correctly in RTL context
  - _Requirements: Persian/RTL support, landing page content_

- [x] 10.7 Checkpoint - Ensure landing page works correctly
  - Test scroll animation smoothness
  - Verify all frames load correctly
  - Test on multiple browsers and devices
  - Ensure performance meets targets (<2s initial load)
  - Ask the user if questions arise.

## Phase 2: Growth Features (Months 4-6)

### 11. Bulk Import/Scraping System

- [x] 11.1 Create ImportJob model and tracking
  - Define ImportJob schema with progress tracking
  - Store source, options, status, items
  - Track completed, failed, and pending items
  - _Requirements: 4.1, 4.8_

- [x] 11.2 Build Instagram scraper service
  - Create scraper using Instagram API or web scraping
  - Fetch posts, reels, and stories
  - Extract media URLs and metadata
  - Handle pagination for large accounts
  - _Requirements: 4.2, 4.3_

- [x] 11.3 Implement rate limiting and retry logic
  - Respect Instagram API rate limits
  - Pause and resume on rate limit errors
  - Implement exponential backoff for retries (max 3 attempts)
  - _Requirements: 4.7, 4.9_

- [x] 11.4 Build media download and storage
  - Download media files from Instagram
  - Store in CDN (Bunny.net for foreign server)
  - Create Content records with source metadata
  - _Requirements: 4.4_

- [x] 11.5 Add import progress tracking
  - Update progress percentage in real-time
  - Send WebSocket updates to client
  - Display current item being processed
  - _Requirements: 4.8_

- [x] 11.6 Implement import completion notification
  - Send email notification on completion
  - Include summary of imported items
  - Notify within 5 minutes of completion
  - _Requirements: 4.6_

- [x] 11.7 Write property test for bulk import completeness
  - **Property 16: Bulk Import Completeness**
  - **Validates: Requirements 4.1**
  - Test that all items are accounted for (success, failed, or skipped)
  - Use fast-check with 100 iterations

- [x] 11.8 Build import billing calculation
  - Track imported data volume in GB
  - Calculate charges: 650,000-850,000 IRR per GB
  - Display estimated cost before import
  - Generate invoice after completion
  - _Requirements: 15.2, 15.3, 15.6, 15.8_

- [x] 11.9 Add tier-based import access control
  - Restrict bulk import to Growth and Enterprise tiers
  - Display upgrade prompt for Free/Starter users
  - _Requirements: 4.1, 13.7_

- [x] 11.10 Implement import cancellation
  - Allow users to cancel in-progress imports
  - Calculate prorated refund for cancelled imports
  - Clean up partial imports
  - _Requirements: 15.9_

### 12. Content Replication System (Hybrid Architecture)

- [x] 12.1 Set up foreign server scraper service
  - Deploy scraper service on foreign server (Germany/Netherlands)
  - Configure communication with Iran server
  - Set up Bunny.net CDN integration
  - _Requirements: 11.1, 11.2_

- [x] 12.2 Implement content replication queue
  - Create replication job queue
  - Prioritize new content over historical
  - Track replication status per content item
  - _Requirements: 11.2, 11.3, 11.6, 11.7_


- [x] 12.3 Build bidirectional sync mechanism
  - Sync content from Iran to foreign server within 5 minutes
  - Sync content from foreign to Iran server within 5 minutes
  - Implement retry with exponential backoff (up to 24 hours)
  - _Requirements: 11.2, 11.3, 11.4_

- [x] 12.4 Write property test for cross-server data consistency
  - **Property 14: Cross-Server Data Consistency**
  - **Validates: Requirements 11.1, 11.2**
  - Test that content is equivalent on both servers after sync
  - Use fast-check with 100 iterations

- [x] 12.5 Implement data integrity verification
  - Calculate SHA-256 checksums for all files
  - Verify checksums after replication
  - Re-replicate on checksum mismatch
  - _Requirements: 11.5_

- [x] 12.6 Add replication monitoring and alerts
  - Track replication queue length
  - Alert when queue exceeds 1000 items
  - Maintain replication logs for audit
  - _Requirements: 11.8, 11.9, 11.10_

- [x] 12.7 Implement data compression during transfer
  - Compress files before transfer
  - Decompress on destination server
  - Minimize bandwidth usage
  - _Requirements: 11.9_

- [x] 12.8 Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

### 13. Advanced Search with Typesense

- [x] 13.1 Index content in Typesense
  - Create indexing service for content
  - Index title, description, tags in Persian
  - Update index within 30 seconds of changes
  - _Requirements: 7.1, 7.8_

- [x] 13.2 Index products in Typesense
  - Create indexing service for products
  - Index name, description, tags, category in Persian
  - Support price range faceting
  - _Requirements: 7.1_

- [x] 13.3 Implement search API endpoint
  - Create POST /api/search endpoint
  - Support query, filters, pagination
  - Return results within 200ms
  - _Requirements: 7.2_

- [x] 13.4 Add Persian fuzzy matching
  - Configure Typesense for Persian text
  - Support up to 2 character differences
  - Normalize Persian/Arabic characters (ی/ي, ک/ك)
  - _Requirements: 7.3, 7.10_

- [x] 13.5 Write property test for search result relevance
  - **Property 8: Search Result Relevance**
  - **Validates: Requirements 7.2**
  - Test that all results contain at least one query term
  - Use fast-check with 100 iterations

- [x] 13.6 Build faceted filtering
  - Implement price range filters
  - Add category and tag filters
  - Support date range filtering
  - _Requirements: 7.6_

- [x] 13.7 Add search suggestions
  - Implement autocomplete/suggestions
  - Suggest similar terms when no results found
  - _Requirements: 7.7_

- [x] 13.8 Implement cross-store search
  - Enable search across all stores on platform homepage
  - Rank results by relevance and popularity
  - _Requirements: 7.9_

- [x] 13.9 Build search analytics
  - Track search queries and result clicks
  - Identify popular search terms
  - Monitor zero-result queries
  - _Requirements: 7.2_

### 14. Analytics Dashboard

- [x] 14.1 Create analytics event tracking
  - Build event tracking service
  - Track view, click, share, save events
  - Store events in MongoDB with TTL (90 days)
  - Buffer events in Redis for batch processing
  - _Requirements: 9.3_


- [x] 14.2 Implement view tracking with metadata
  - Capture IP address, user agent, referrer
  - Extract device type, browser, OS
  - Determine geographic location (country, city)
  - _Requirements: 9.3, 9.7_

- [x] 14.3 Write property test for view count monotonicity
  - **Property 11: View Count Monotonicity**
  - **Validates: Requirements 9.3**
  - Test that view counts only increase and never decrease
  - Use fast-check with 100 iterations

- [x] 14.4 Build analytics aggregation pipeline
  - Create daily aggregation jobs
  - Pre-compute metrics: views, unique views, engagement
  - Store aggregated data in daily_analytics collection
  - _Requirements: 9.1, 9.2_

- [x] 14.5 Create analytics dashboard UI
  - Display total views, unique visitors, engagement rate
  - Show metrics for 7 days, 30 days, all time
  - Render charts with Persian labels
  - _Requirements: 9.1, 9.2, 9.10_

- [x] 14.6 Implement content performance metrics
  - Display top performing content by views
  - Show product click-through rates per content
  - Calculate average watch time and completion rate
  - _Requirements: 9.4, 9.5_

- [x] 14.7 Add traffic source analysis
  - Track and display traffic sources (direct, social, search)
  - Show referrer breakdown
  - _Requirements: 9.6_

- [x] 14.8 Build geographic analytics
  - Display visitor distribution by country and city
  - Focus on Iranian cities
  - _Requirements: 9.7_

- [x] 13.9 Implement real-time analytics
  - Create WebSocket service for real-time updates
  - Update dashboard with max 5-minute delay
  - Show current online users
  - _Requirements: 9.8_

- [x] 13.10 Add analytics export functionality
  - Implement CSV export for all metrics
  - Include date range selection
  - _Requirements: 9.9_

### 14. QR Codes and Short Links

- [x] 14.1 Build QR code generation service
  - Integrate QR code library (qrcode or similar)
  - Generate QR codes for storefront and product URLs
  - Produce PNG format at 300x300 minimum resolution
  - Generate within 3 seconds
  - _Requirements: 8.1, 8.2, 8.3_

- [x] 14.2 Write property test for QR code round-trip
  - **Property 9: QR Code Round-Trip**
  - **Validates: Requirements 8.1**
  - Test that generating and decoding QR codes produces original URL
  - Use fast-check with 100 iterations

- [x] 14.3 Add custom branding to QR codes
  - Embed store logo in center of QR code
  - Maintain QR code scannability
  - _Requirements: 8.9_

- [x] 14.4 Implement SVG QR code export
  - Generate vector QR codes for print materials
  - Support high-resolution output
  - _Requirements: 8.10_

- [x] 14.5 Create short link service
  - Generate 5-character alphanumeric short links
  - Ensure uniqueness across platform
  - Format: pasaj.ir/xxxxx
  - _Requirements: 8.4, 8.5_

- [x] 14.6 Write property test for short link redirection
  - **Property 10: Short Link Redirection**
  - **Validates: Requirements 8.4**
  - Test that short links redirect to original URLs
  - Use fast-check with 100 iterations

- [x] 14.7 Build short link redirect handler
  - Create redirect endpoint
  - Redirect within 100ms
  - Track click counts
  - _Requirements: 8.6, 8.8_

- [x] 14.8 Add custom short link aliases
  - Allow users to customize short link slugs
  - Validate uniqueness and format
  - _Requirements: 8.7_


### 15. Custom Domain Support

- [x] 15.1 Create custom domain configuration
  - Add customDomain field to Storefront model
  - Build API to add/update custom domain
  - Provide DNS configuration instructions
  - _Requirements: 17.1, 17.2_

- [x] 15.2 Implement DNS verification
  - Check CNAME record points to platform
  - Verify both apex and www subdomain
  - Mark domain as verified on success
  - _Requirements: 17.3, 17.7_

- [x] 15.3 Provision SSL certificates
  - Integrate Let's Encrypt for SSL certificates
  - Provision certificate within 10 minutes of verification
  - Auto-renew 30 days before expiration
  - _Requirements: 17.4, 17.8_

- [x] 15.4 Configure custom domain routing
  - Route requests to correct storefront based on domain
  - Serve content on custom domain with HTTPS
  - Redirect HTTP to HTTPS
  - _Requirements: 17.5, 17.6_

- [x] 15.5 Add domain validation monitoring
  - Periodically check DNS configuration
  - Send notification if configuration becomes invalid
  - _Requirements: 17.10_

- [x] 15.6 Enforce tier-based domain access
  - Restrict custom domains to Growth and Enterprise tiers
  - Allow only one domain per account
  - _Requirements: 17.1, 17.9_

### 16. Email Notification System

- [x] 16.1 Set up email service integration
  - Integrate email provider (SendGrid, Mailgun, or Iranian service)
  - Configure SMTP settings
  - Set up email templates
  - _Requirements: 24.1-24.8_

- [x] 16.2 Create Persian email templates
  - Design RTL email templates
  - Use Persian fonts and formatting
  - Create templates for all notification types
  - _Requirements: 24.10_

- [x] 16.3 Implement notification triggers
  - Send email on account creation
  - Send email on verification completion
  - Send email on bulk import completion
  - Send email on storage quota warnings (80%, 100%)
  - Send email on subscription renewal
  - Send email on content moderation
  - _Requirements: 24.1-24.8_

- [x] 16.4 Build notification preferences
  - Create user notification settings
  - Allow users to enable/disable notification types
  - Store preferences in User model
  - _Requirements: 24.9_

- [x] 16.5 Add email delivery tracking
  - Track email delivery status
  - Log failed deliveries
  - Retry failed emails
  - _Requirements: 24.1_

- [x] 16.6 Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Phase 3: Scale Features (Months 7-12)

### 17. Advanced Product Features

- [x] 17.1 Implement inventory tracking
  - Add inventory quantity field to products
  - Track inventory changes on sales
  - Prevent negative inventory
  - _Requirements: 5.1_

- [x] 17.2 Write property test for inventory consistency
  - **Property 17: Inventory Consistency**
  - **Validates: Requirements 5.1**
  - Test that inventory never goes negative and changes sum correctly
  - Use fast-check with 100 iterations

- [x] 17.3 Build low stock alerts
  - Set low stock thresholds per product
  - Trigger alert when inventory falls below threshold
  - Send alert only once until replenished
  - _Requirements: 5.1_

- [x] 17.4 Write property test for low stock alert triggering
  - **Property 18: Low Stock Alert Triggering**
  - **Validates: Requirements 5.1**
  - Test that alerts trigger exactly once at threshold
  - Use fast-check with 100 iterations


- [x] 17.5 Implement product timestamp linking for videos
  - Store timestamp ranges for products in videos
  - Query products by timestamp
  - Display products at correct video times
  - _Requirements: 5.2_

- [x] 17.6 Write property test for product timestamp accuracy
  - **Property 19: Product Timestamp Accuracy**
  - **Validates: Requirements 5.2**
  - Test that products are returned only for timestamps in their range
  - Use fast-check with 100 iterations

- [x] 17.7 Add product position hotspots for images
  - Store x,y coordinates for product placement on images
  - Display clickable hotspots on images
  - _Requirements: 5.2_

- [x] 17.8 Build product external links
  - Add external link fields (website, Instagram, Telegram, WhatsApp)
  - Display external links on product pages
  - _Requirements: 5.1_

- [x] 17.9 Implement product SEO optimization
  - Add SEO title, description, keywords per product
  - Generate product-specific meta tags
  - _Requirements: 5.1_

### 18. API Access for Enterprise

- [x] 18.1 Create API key management
  - Generate unique API keys per account
  - Store hashed API keys in database
  - Build API key generation endpoint
  - _Requirements: 20.2, 20.3_

- [x] 18.2 Implement API authentication
  - Create Bearer token authentication middleware
  - Validate API keys on requests
  - _Requirements: 20.2_

- [x] 18.3 Add API rate limiting
  - Implement 1000 requests per hour per API key
  - Return 429 status on rate limit exceeded
  - Track rate limits in Redis
  - _Requirements: 20.4, 20.5_

- [x] 18.4 Write property test for rate limit enforcement
  - **Property 23: Rate Limit Enforcement**
  - **Validates: Requirements 20.4**
  - Test that excess requests are rejected and reset after window
  - Use fast-check with 100 iterations

- [x] 18.5 Build API endpoints for content management
  - POST /api/v1/content (upload)
  - GET /api/v1/content (list)
  - PUT /api/v1/content/:id (update)
  - DELETE /api/v1/content/:id (delete)
  - _Requirements: 20.6_

- [x] 18.6 Build API endpoints for product management
  - POST /api/v1/products (create)
  - GET /api/v1/products (list)
  - PUT /api/v1/products/:id (update)
  - DELETE /api/v1/products/:id (delete)
  - POST /api/v1/products/:id/link (link to content)
  - _Requirements: 20.7_

- [x] 18.7 Build API endpoints for analytics
  - GET /api/v1/analytics/overview
  - GET /api/v1/analytics/content/:id
  - GET /api/v1/analytics/product/:id
  - _Requirements: 20.8_

- [x] 18.8 Create API documentation
  - Document all endpoints with request/response examples
  - Provide Persian documentation
  - Include authentication guide
  - _Requirements: 20.9_

- [x] 18.9 Implement API versioning
  - Use /v1/ prefix for all endpoints
  - Support backward compatibility
  - _Requirements: 20.10_

- [x] 18.10 Restrict API access to Enterprise tier
  - Check subscription tier before API access
  - Return 403 for non-Enterprise users
  - _Requirements: 20.1_

### 19. Content Moderation

- [x] 19.1 Build admin moderation interface
  - Create admin panel for reviewing flagged content
  - Display content with moderation actions
  - _Requirements: 21.1_

- [x] 19.2 Implement content removal
  - Allow admins to remove violating content
  - Send notification to store owner within 1 hour
  - Maintain audit log of removals
  - _Requirements: 21.2, 21.3, 21.4_

- [x] 19.3 Add content flagging system
  - Create public reporting mechanism
  - Auto-hide content after 3 flags
  - Queue for review within 24 hours
  - _Requirements: 21.6, 21.7, 21.8_


- [x] 19.4 Build appeal system
  - Allow store owners to appeal removals
  - Track appeal status
  - _Requirements: 21.5_

- [x] 19.5 Implement automated content filtering
  - Create keyword filter for prohibited terms
  - Auto-flag content matching filters
  - _Requirements: 21.9_

- [x] 19.6 Add compliance monitoring
  - Ensure compliance with Iranian regulations
  - Track moderation metrics
  - _Requirements: 21.10_

### 20. White-Label Support

- [x] 20.1 Create branding configuration
  - Add branding fields to Storefront model
  - Store custom logo, colors, favicon
  - _Requirements: 25.1, 25.2, 25.3_

- [x] 20.2 Implement custom branding UI
  - Build branding customization interface
  - Preview branding changes before applying
  - _Requirements: 25.9_

- [x] 20.3 Apply branding to storefront
  - Replace platform logo with custom logo
  - Apply custom colors to theme
  - Hide "Powered by Pasaj" footer
  - _Requirements: 25.2, 25.3, 25.4_

- [x] 20.4 Customize email templates with branding
  - Apply custom logo and colors to emails
  - Use store name in email sender
  - _Requirements: 25.5_

- [x] 20.5 Apply branding to dashboard
  - Customize store owner dashboard with branding
  - _Requirements: 25.6_

- [x] 20.6 Generate branded QR codes
  - Embed custom logo in QR codes
  - _Requirements: 25.7_

- [x] 20.7 Add custom favicon support
  - Allow uploading custom favicon
  - Apply to storefront pages
  - _Requirements: 25.8_

- [x] 20.8 Restrict white-label to Enterprise tier
  - Check tier before allowing branding customization
  - _Requirements: 25.1_

### 21. Security Hardening

- [x] 21.1 Implement input sanitization
  - Sanitize all user inputs
  - Prevent XSS attacks
  - Use DOMPurify for HTML content
  - _Requirements: 19.1_

- [x] 21.2 Add file upload security
  - Validate file types and sizes
  - Scan uploads for malware (integrate ClamAV)
  - Strip EXIF data from images (optional)
  - _Requirements: 22.1_

- [-] 21.3 Implement Content Security Policy
  - Add CSP headers to prevent XSS
  - Configure trusted sources
  - _Requirements: 19.1_

- [-] 21.4 Add SQL/NoSQL injection prevention
  - Use parameterized queries
  - Validate and sanitize database inputs
  - _Requirements: 19.1_

- [~] 21.5 Implement account lockout
  - Lock account after 5 failed login attempts
  - Lock for 15 minutes
  - _Requirements: 19.4_

- [~] 21.6 Add two-factor authentication
  - Implement SMS-based 2FA for Enterprise tier
  - _Requirements: 19.9_

- [~] 21.7 Encrypt sensitive data at rest
  - Encrypt payment info and API keys
  - Use AES-256-GCM encryption
  - _Requirements: 19.10_

- [~] 21.8 Enforce TLS 1.3
  - Configure servers to use TLS 1.3 only
  - _Requirements: 19.10_


### 22. Backup and Disaster Recovery

- [x] 22.1 Implement automated database backups
  - Create full backup script running daily at 2 AM Iran time
  - Create incremental backups every 6 hours
  - Compress backups with tar.gz
  - _Requirements: 22.1, 22.6_

- [-] 22.2 Set up backup storage
  - Store backups on separate server
  - Upload backups to S3-compatible cloud storage
  - _Requirements: 22.3_

- [~] 22.3 Implement backup encryption
  - Encrypt backups with AES-256
  - Store encryption keys securely
  - _Requirements: 22.4_

- [~] 22.4 Add backup verification
  - Verify backup integrity after creation
  - Test restoration quarterly
  - _Requirements: 22.5, 22.9_

- [~] 22.5 Implement backup retention policy
  - Retain daily backups for 30 days
  - Delete old backups automatically
  - _Requirements: 22.2_

- [~] 22.6 Create backup monitoring
  - Alert on backup failures within 5 minutes
  - Track backup success rate
  - _Requirements: 22.7_

- [~] 22.7 Document recovery procedures
  - Write step-by-step recovery guide
  - Test recovery process
  - _Requirements: 22.8_

- [~] 22.8 Implement CDN content backup
  - Backup CDN content separately from database
  - _Requirements: 22.10_

### 23. Performance Monitoring

- [x] 23.1 Set up application monitoring
  - Integrate monitoring service (Prometheus, Grafana, or similar)
  - Track API response times with 1-minute granularity
  - Monitor database query performance
  - _Requirements: 23.1, 23.2_

- [-] 23.2 Implement CDN monitoring
  - Track CDN cache hit rates
  - Monitor bandwidth usage
  - _Requirements: 23.3_

- [~] 23.3 Add server resource monitoring
  - Monitor CPU, memory, disk usage
  - Alert on high resource usage
  - _Requirements: 23.4, 23.6_

- [~] 23.4 Create performance alerts
  - Alert when API response time exceeds 2 seconds
  - Alert when CPU usage exceeds 80% for 5 minutes
  - _Requirements: 23.5, 23.6_

- [~] 23.5 Build performance dashboard
  - Display key metrics in real-time
  - Show historical trends
  - _Requirements: 23.8_

- [~] 23.6 Implement uptime monitoring
  - Track uptime percentage
  - Target 99.5% for Iran server, 99.9% for foreign server
  - _Requirements: 23.9, 23.10_

- [~] 23.7 Add slow query logging
  - Log queries exceeding 1 second
  - Analyze and optimize slow queries
  - _Requirements: 23.2_

- [~] 23.8 Implement error tracking
  - Integrate error tracking service (Sentry or similar)
  - Track error rates and types
  - _Requirements: 23.1_

- [~] 23.9 Set up log aggregation
  - Aggregate logs from all services
  - Use structured logging (JSON format)
  - _Requirements: 23.7_

### 24. Persian Localization

- [x] 24.1 Implement Persian date formatting
  - Use Jalali calendar for all date displays
  - Format dates in Persian
  - _Requirements: 18.3_

- [~] 24.2 Write property test for Persian locale formatting
  - **Property 15: Persian Locale Formatting**
  - **Validates: Requirements 18.3, 18.4**
  - Test that dates use Jalali calendar and numbers use Persian digits
  - Use fast-check with 100 iterations


- [-] 24.3 Implement Persian number formatting
  - Convert all numbers to Persian digits (۰-۹)
  - Use Persian thousand separators
  - _Requirements: 18.4_

- [~] 24.4 Format currency in Iranian Rial
  - Display prices with Persian separators
  - Use تومان or ریال suffix
  - _Requirements: 18.5_

- [~] 24.5 Implement Persian text validation
  - Validate Persian text input without encoding errors
  - Support Persian characters in all fields
  - _Requirements: 18.6_

- [~] 24.6 Add Persian text sorting
  - Sort Persian text using Persian collation rules
  - Implement alphabetical sorting for Persian
  - _Requirements: 18.7_

- [~] 24.7 Create Persian error messages
  - Translate all error messages to Persian
  - Use clear, user-friendly language
  - _Requirements: 18.8_

- [~] 24.8 Ensure Persian database support
  - Configure MongoDB for UTF-8 encoding
  - Test Persian text storage and retrieval
  - _Requirements: 18.9_

- [~] 24.9 Add Persian PDF generation
  - Render Persian text correctly in PDFs
  - Use Persian fonts
  - _Requirements: 18.10_

### 25. Testing and Quality Assurance

- [x] 25.1 Set up testing infrastructure
  - Configure Vitest for unit and property tests
  - Set up test database and Redis instances
  - Create test data factories
  - _Requirements: All features_

- [ ] 25.2 Write unit tests for core modules
  - Test authentication module (80% coverage)
  - Test upload module (80% coverage)
  - Test product module (80% coverage)
  - Test subscription module (80% coverage)
  - _Requirements: All features_

- [~] 25.3 Implement integration tests
  - Test all API endpoints
  - Test database operations
  - Test queue processing
  - _Requirements: All features_

- [~] 25.4 Set up E2E testing with Playwright
  - Test registration → verification → upload flow
  - Test bulk import → product linking flow
  - Test storefront customization flow
  - Test subscription upgrade flow
  - _Requirements: All features_

- [~] 25.5 Configure CI/CD pipeline
  - Set up GitHub Actions for automated testing
  - Run tests on every push and PR
  - Deploy on successful tests
  - _Requirements: All features_

- [~] 25.6 Implement load testing
  - Test concurrent uploads (100 users)
  - Test API load (1000 req/s)
  - Test storefront load (10,000 concurrent users)
  - _Requirements: 23.1_

- [~] 25.7 Set up code coverage tracking
  - Configure coverage reporting
  - Target 80% code coverage
  - Track coverage trends
  - _Requirements: All features_

### 26. Deployment and DevOps

- [~] 26.1 Create production Docker images
  - Build optimized Docker images for frontend and backend
  - Configure multi-stage builds
  - Minimize image sizes
  - _Requirements: All features_

- [~] 26.2 Set up Docker Compose for production
  - Create production docker-compose.yml
  - Configure resource limits
  - Set up health checks
  - _Requirements: All features_

- [~] 26.3 Configure Nginx load balancer
  - Set up Nginx for load balancing
  - Configure SSL/TLS
  - Set up reverse proxy
  - _Requirements: All features_

- [~] 26.4 Deploy to Iran server
  - Deploy to Iranian data center (Liara, Arvan, or similar)
  - Configure environment variables
  - Set up monitoring
  - _Requirements: 11.1_

- [~] 26.5 Deploy to foreign server
  - Deploy scraper service to foreign server
  - Configure communication with Iran server
  - _Requirements: 11.1_


- [~] 26.6 Set up CI/CD deployment pipeline
  - Automate deployment on successful tests
  - Deploy to Iran and foreign servers
  - Run database migrations
  - _Requirements: All features_

- [~] 26.7 Configure domain and SSL
  - Set up pasaj.ir domain
  - Configure SSL certificates
  - Set up CDN domains
  - _Requirements: 17.4_

- [~] 26.8 Implement zero-downtime deployment
  - Use rolling updates
  - Test deployment process
  - _Requirements: All features_

- [~] 26.9 Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Task Dependency Graph

```json
{
  "waves": [
    {
      "id": 0,
      "tasks": ["10.1"]
    },
    {
      "id": 1,
      "tasks": ["10.2"]
    },
    {
      "id": 2,
      "tasks": ["10.3"]
    },
    {
      "id": 3,
      "tasks": ["10.4", "10.5"]
    },
    {
      "id": 4,
      "tasks": ["10.6"]
    },
    {
      "id": 5,
      "tasks": ["11.1", "12.1", "13.1", "13.2", "14.1", "15.1", "16.1", "17.1", "18.1", "19.1", "20.1", "21.1", "21.2", "22.1", "23.1", "24.1", "25.1"]
    },
    {
      "id": 6,
      "tasks": ["11.2", "12.2", "13.3", "14.5", "15.2", "16.2", "17.3", "18.2", "19.2", "20.2", "21.3", "21.4", "22.2", "23.2", "24.3", "25.2"]
    },
    {
      "id": 7,
      "tasks": ["11.3", "11.4", "12.3", "13.4", "14.3", "14.7", "15.3", "16.3", "17.5", "18.3", "19.3", "20.3", "21.5", "22.3", "23.3", "24.4", "25.3"]
    },
    {
      "id": 8,
      "tasks": ["11.5", "11.7", "11.8", "12.4", "12.5", "13.5", "13.6", "14.2", "14.4", "14.6", "14.8", "15.4", "16.4", "17.2", "17.4", "17.6", "17.7", "18.4", "18.5", "19.4", "20.4", "21.6", "22.4", "23.4", "24.2", "24.5", "25.4"]
    },
    {
      "id": 9,
      "tasks": ["11.6", "11.9", "11.10", "12.6", "12.7", "13.7", "13.8", "13.9", "15.5", "15.6", "16.5", "17.8", "17.9", "18.6", "18.7", "19.5", "20.5", "21.7", "21.8", "22.5", "23.5", "24.6", "24.7", "25.5"]
    },
    {
      "id": 10,
      "tasks": ["18.8", "18.9", "18.10", "19.6", "20.6", "20.7", "20.8", "22.6", "22.7", "22.8", "23.6", "23.7", "23.8", "23.9", "24.8", "24.9", "25.6", "25.7"]
    },
    {
      "id": 11,
      "tasks": ["26.1", "26.2", "26.3"]
    },
    {
      "id": 12,
      "tasks": ["26.4", "26.5"]
    },
    {
      "id": 13,
      "tasks": ["26.6", "26.7"]
    },
    {
      "id": 14,
      "tasks": ["26.8"]
    }
  ]
}
```

## Notes

### Implementation Priorities

The tasks are organized by priority following the phased approach:

**Phase 1 (Months 1-3)**: MVP Foundation
- Focus on auto-upload system (75% of success)
- Authentication and verification
- Content processing
- Basic product catalog
- Public storefronts
- PWA functionality

**Phase 2 (Months 4-6)**: Growth Features
- Bulk import/scraping
- Advanced search
- Analytics dashboard
- QR codes and short links
- Custom domains
- Email notifications

**Phase 3 (Months 7-12)**: Scale Features
- Advanced product features
- API access
- Content moderation
- White-label support
- Security hardening
- Backup and monitoring

### Testing Strategy

- **Property-Based Tests**: 23 properties covering all correctness requirements
- **Unit Tests**: 80% code coverage target
- **Integration Tests**: All API endpoints
- **E2E Tests**: Critical user flows
- All tests use fast-check with minimum 100 iterations

### Technology Stack

- **Frontend**: Next.js 15 with App Router, TypeScript, Tailwind CSS
- **Backend**: NestJS with TypeScript
- **Database**: MongoDB with indexes
- **Cache/Queue**: Redis with BullMQ
- **Search**: Typesense
- **CDN**: ArvanCloud (Iran), Bunny.net (International)
- **Processing**: FFmpeg for video compression
- **Testing**: Vitest, fast-check, Playwright

### Persian/RTL Requirements

All UI components must:
- Use RTL layout
- Display Persian text with proper encoding
- Use Persian fonts (Vazir, IRANSans)
- Format dates with Jalali calendar
- Format numbers with Persian digits
- Support Persian text input and validation

### Hybrid Architecture

The platform uses a hybrid architecture with:
- **Iran Server**: Primary server handling all user requests
- **Foreign Server**: Secondary server for Instagram scraping
- **Bidirectional Sync**: Content replication between servers
- **Failover**: Automatic retry and queue management

### Optional Tasks

Tasks marked with `*` are optional property-based tests. These can be skipped for faster MVP delivery but are recommended for comprehensive correctness validation.

### Checkpoints

Checkpoints are included at strategic points to:
- Validate all tests pass
- Allow user to ask questions
- Ensure quality before proceeding

### Requirements Traceability

Each task references specific requirements it implements, ensuring complete coverage of all 25 requirements and 23 correctness properties.

