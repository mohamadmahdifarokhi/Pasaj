# Redis Configuration and Queue Management

This module provides Redis connection management and BullMQ queue configuration for the Pasaj platform.

## Features

- **Redis Connection**: Robust connection with automatic retry logic
- **BullMQ Queues**: Three pre-configured queues for background processing
- **Key Patterns**: Standardized Redis key naming conventions
- **TTL Management**: Predefined TTL values for different data types

## Queue Definitions

### 1. Upload Processing Queue (`upload-processing`)
Handles post-upload processing tasks including file validation, metadata extraction, and initial storage.

**Job Data:**
```typescript
{
  uploadSessionId: string;
  userId: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  contentType: 'video' | 'image';
}
```

### 2. Video Compression Queue (`video-compression`)
Processes video files using FFmpeg to generate multiple quality variants and thumbnails.

**Job Data:**
```typescript
{
  contentId: string;
  userId: string;
  videoUrl: string;
  quality: 'low' | 'medium' | 'high';
  targetResolutions: ('480p' | '720p' | '1080p')[];
  generateThumbnail: boolean;
}
```

### 3. Content Replication Queue (`content-replication`)
Synchronizes content between Iranian and foreign servers for the hybrid architecture.

**Job Data:**
```typescript
{
  contentId: string;
  userId: string;
  sourceUrl: string;
  sourceServer: 'iran' | 'foreign';
  targetServer: 'iran' | 'foreign';
  priority: 'high' | 'normal' | 'low';
}
```

## Redis Key Patterns

All Redis keys follow standardized patterns for consistency:

- **Sessions**: `session:{sessionId}` (TTL: 7 days)
- **Cache**: `cache:{resource}:{id}` (TTL: varies)
- **Rate Limiting**: `ratelimit:{userId}:{endpoint}` (TTL: 15 minutes)
- **Upload Sessions**: `upload:{sessionId}` (TTL: 24 hours)
- **Storage Usage**: `storage:{userId}` (TTL: 1 hour)
- **Processing Status**: `processing:{contentId}` (TTL: 1 hour)
- **Analytics Buffer**: `analytics:buffer:{date}` (TTL: 10 minutes)

## Usage Examples

### Using RedisService

```typescript
import { Injectable } from '@nestjs/common';
import { RedisService, REDIS_KEY_PATTERNS, REDIS_TTL } from './redis';

@Injectable()
export class SessionService {
  constructor(private readonly redisService: RedisService) {}

  async createSession(sessionId: string, userData: any): Promise<void> {
    const key = REDIS_KEY_PATTERNS.SESSION(sessionId);
    await this.redisService.setJson(key, userData, REDIS_TTL.SESSION);
  }

  async getSession(sessionId: string): Promise<any> {
    const key = REDIS_KEY_PATTERNS.SESSION(sessionId);
    return await this.redisService.getJson(key);
  }

  async deleteSession(sessionId: string): Promise<void> {
    const key = REDIS_KEY_PATTERNS.SESSION(sessionId);
    await this.redisService.del(key);
  }
}
```

### Adding Jobs to Queues

```typescript
import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { QUEUE_NAMES } from './redis';
import { VideoCompressionJobData } from './redis/types/queue.types';

@Injectable()
export class ContentService {
  constructor(
    @InjectQueue(QUEUE_NAMES.VIDEO_COMPRESSION)
    private readonly videoQueue: Queue<VideoCompressionJobData>,
  ) {}

  async queueVideoCompression(contentId: string, videoUrl: string): Promise<void> {
    await this.videoQueue.add({
      contentId,
      userId: 'user-123',
      videoUrl,
      quality: 'medium',
      targetResolutions: ['480p', '720p', '1080p'],
      generateThumbnail: true,
    }, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
    });
  }
}
```

### Processing Queue Jobs

```typescript
import { Processor, Process } from '@nestjs/bull';
import { Job } from 'bull';
import { QUEUE_NAMES } from './redis';
import { VideoCompressionJobData, VideoCompressionJobResult } from './redis/types/queue.types';

@Processor(QUEUE_NAMES.VIDEO_COMPRESSION)
export class VideoCompressionProcessor {
  @Process()
  async handleVideoCompression(
    job: Job<VideoCompressionJobData>,
  ): Promise<VideoCompressionJobResult> {
    const { contentId, videoUrl, quality, targetResolutions } = job.data;
    
    // Process video compression logic here
    
    return {
      contentId,
      status: 'success',
      variants: [
        { quality: '720p', url: 'https://...', size: 1024000, resolution: '1280x720' },
      ],
      thumbnailUrl: 'https://...',
    };
  }
}
```

## Configuration

Redis configuration is managed through environment variables:

```env
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0
```

## Retry Strategy

The Redis client implements an exponential backoff retry strategy:
- Initial delay: 50ms
- Maximum delay: 2000ms
- Maximum retries per request: 3
- Connection timeout: 10 seconds

## Queue Configuration

All queues use the following default job options:
- **Attempts**: 3 retries
- **Backoff**: Exponential with 2-second initial delay
- **Cleanup**: Keep last 100 completed jobs, last 500 failed jobs

## Health Checks

Redis connection status is exposed via the `/health` endpoint:

```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "service": "pasaj-backend",
  "redis": "connected"
}
```

## Requirements Satisfied

- **Requirement 3.5**: Background processing for upload completion
- **Requirement 12.5**: Video compression and processing pipeline
