# Metadata Extraction Service - Usage Examples

## Overview
The MetadataExtractionService provides comprehensive metadata extraction for video and image files using FFprobe.

## Basic Usage

### 1. Import the Service

```typescript
import { MetadataExtractionService } from './metadata/metadata-extraction.service';
```

### 2. Inject in Your Service/Controller

```typescript
@Injectable()
export class UploadService {
  constructor(
    private readonly metadataService: MetadataExtractionService,
  ) {}
}
```

### 3. Extract Video Metadata

```typescript
async processVideo(filePath: string) {
  // Extract comprehensive video metadata
  const metadata = await this.metadataService.extractVideoMetadata(filePath);
  
  console.log('Video Metadata:');
  console.log(`  Duration: ${metadata.duration} seconds`);
  console.log(`  Resolution: ${metadata.resolution.width}x${metadata.resolution.height}`);
  console.log(`  Codec: ${metadata.codec}`);
  console.log(`  Format: ${metadata.format}`);
  console.log(`  Size: ${metadata.size} bytes`);
  console.log(`  Bitrate: ${metadata.bitrate} bps`);
  console.log(`  Frame Rate: ${metadata.frameRate} fps`);
  console.log(`  Audio Codec: ${metadata.audioCodec}`);
  
  return metadata;
}
```

**Example Output**:
```
Video Metadata:
  Duration: 5.02 seconds
  Resolution: 1920x1080
  Codec: h264
  Format: mov,mp4,m4a,3gp,3g2,mj2
  Size: 1234567 bytes
  Bitrate: 2000000 bps
  Frame Rate: 30 fps
  Audio Codec: aac
```

### 4. Extract Image Metadata

```typescript
async processImage(filePath: string) {
  // Extract image metadata
  const metadata = await this.metadataService.extractImageMetadata(filePath);
  
  console.log('Image Metadata:');
  console.log(`  Resolution: ${metadata.resolution.width}x${metadata.resolution.height}`);
  console.log(`  Format: ${metadata.format}`);
  console.log(`  Size: ${metadata.size} bytes`);
  console.log(`  Color Space: ${metadata.colorSpace}`);
  console.log(`  Has Alpha: ${metadata.hasAlpha}`);
  
  return metadata;
}
```

**Example Output**:
```
Image Metadata:
  Resolution: 1920x1080
  Format: jpeg
  Size: 234567 bytes
  Color Space: yuvj420p
  Has Alpha: false
```

### 5. Auto-Detect File Type

```typescript
async processMedia(filePath: string) {
  // Automatically detect if file is video or image
  const metadata = await this.metadataService.extractMetadata(filePath);
  
  // Check if it's a video (has duration property)
  if ('duration' in metadata) {
    console.log('This is a video file');
    console.log(`Duration: ${metadata.duration} seconds`);
  } else {
    console.log('This is an image file');
  }
  
  console.log(`Resolution: ${metadata.resolution.width}x${metadata.resolution.height}`);
  console.log(`Size: ${metadata.size} bytes`);
  
  return metadata;
}
```

### 6. With Type Hint

```typescript
async processMediaWithHint(filePath: string, type: 'video' | 'image') {
  // Provide type hint to skip auto-detection
  const metadata = await this.metadataService.extractMetadata(filePath, type);
  
  return metadata;
}
```

## Integration with Content Model

### Store Metadata in Content Document

```typescript
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Content, ContentDocument } from '../schemas/content.schema';

@Injectable()
export class ContentService {
  constructor(
    private readonly metadataService: MetadataExtractionService,
    @InjectModel(Content.name)
    private readonly contentModel: Model<ContentDocument>,
  ) {}

  async createContentFromUpload(
    userId: string,
    filePath: string,
    type: 'video' | 'image',
  ) {
    // Extract metadata
    const metadata = await this.metadataService.extractMetadata(filePath, type);
    
    // Create Content document
    const content = await this.contentModel.create({
      userId,
      type,
      title: 'Uploaded Content',
      source: 'upload',
      media: {
        original: {
          url: 'https://cdn.pasaj.ir/...',
          cdnUrl: 'https://cdn.pasaj.ir/...',
          size: metadata.size,
        },
        processed: [],
        thumbnail: 'https://cdn.pasaj.ir/.../thumbnail.jpg',
      },
      metadata: {
        duration: 'duration' in metadata ? metadata.duration : undefined,
        resolution: metadata.resolution,
        size: metadata.size,
        format: metadata.format,
        codec: 'codec' in metadata ? metadata.codec : undefined,
      },
      products: [],
      tags: [],
      status: 'ready',
      visibility: 'public',
      analytics: {
        views: 0,
        uniqueViews: 0,
      },
    });
    
    return content;
  }
}
```

## Error Handling

### Handle Extraction Errors

```typescript
async safeExtractMetadata(filePath: string) {
  try {
    const metadata = await this.metadataService.extractVideoMetadata(filePath);
    return { success: true, metadata };
  } catch (error) {
    console.error('Metadata extraction failed:', error.message);
    return { success: false, error: error.message };
  }
}
```

### Validate File Before Extraction

```typescript
import * as fs from 'fs/promises';

async extractWithValidation(filePath: string) {
  // Check if file exists
  try {
    await fs.access(filePath);
  } catch {
    throw new Error(`File not found: ${filePath}`);
  }
  
  // Check file size
  const stats = await fs.stat(filePath);
  if (stats.size === 0) {
    throw new Error('File is empty');
  }
  
  // Extract metadata
  const metadata = await this.metadataService.extractMetadata(filePath);
  
  return metadata;
}
```

## Advanced Usage

### Batch Processing

```typescript
async processBatch(filePaths: string[]) {
  const results = await Promise.all(
    filePaths.map(async (filePath) => {
      try {
        const metadata = await this.metadataService.extractMetadata(filePath);
        return { filePath, success: true, metadata };
      } catch (error) {
        return { filePath, success: false, error: error.message };
      }
    })
  );
  
  return results;
}
```

### Conditional Processing Based on Metadata

```typescript
async processBasedOnResolution(filePath: string) {
  const metadata = await this.metadataService.extractVideoMetadata(filePath);
  
  // Determine processing strategy based on resolution
  if (metadata.resolution.height >= 2160) {
    console.log('4K video detected - using high-quality compression');
    return this.compressVideo(filePath, 'high');
  } else if (metadata.resolution.height >= 1080) {
    console.log('1080p video detected - using medium-quality compression');
    return this.compressVideo(filePath, 'medium');
  } else {
    console.log('Lower resolution video - using low-quality compression');
    return this.compressVideo(filePath, 'low');
  }
}
```

### Calculate Storage Requirements

```typescript
async calculateStorageNeeds(filePaths: string[]) {
  let totalSize = 0;
  let totalDuration = 0;
  
  for (const filePath of filePaths) {
    const metadata = await this.metadataService.extractMetadata(filePath);
    totalSize += metadata.size;
    
    if ('duration' in metadata) {
      totalDuration += metadata.duration;
    }
  }
  
  return {
    totalFiles: filePaths.length,
    totalSize,
    totalSizeMB: (totalSize / 1024 / 1024).toFixed(2),
    totalDuration,
    totalDurationMinutes: (totalDuration / 60).toFixed(2),
  };
}
```

## Performance Considerations

### Check FFprobe Availability

```typescript
async checkDependencies() {
  const isAvailable = await this.metadataService.isFFprobeAvailable();
  
  if (!isAvailable) {
    throw new Error('FFprobe is not available. Please install FFmpeg.');
  }
  
  console.log('FFprobe is available and ready to use');
}
```

### Optimize for Large Files

```typescript
async extractMetadataOptimized(filePath: string) {
  // For very large files, consider extracting only essential metadata
  // The service already optimizes by using FFprobe which is very fast
  
  const startTime = Date.now();
  const metadata = await this.metadataService.extractMetadata(filePath);
  const endTime = Date.now();
  
  console.log(`Metadata extraction took ${endTime - startTime}ms`);
  
  return metadata;
}
```

## Testing

### Mock the Service in Tests

```typescript
import { Test, TestingModule } from '@nestjs/testing';

describe('ContentService', () => {
  let service: ContentService;
  let metadataService: MetadataExtractionService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ContentService,
        {
          provide: MetadataExtractionService,
          useValue: {
            extractMetadata: jest.fn().mockResolvedValue({
              resolution: { width: 1920, height: 1080 },
              size: 1000000,
              format: 'mp4',
              duration: 10,
              codec: 'h264',
            }),
          },
        },
      ],
    }).compile();

    service = module.get<ContentService>(ContentService);
    metadataService = module.get<MetadataExtractionService>(MetadataExtractionService);
  });

  it('should extract metadata', async () => {
    const result = await service.processVideo('/path/to/video.mp4');
    expect(metadataService.extractMetadata).toHaveBeenCalled();
    expect(result.resolution.width).toBe(1920);
  });
});
```

## Common Patterns

### Upload Pipeline Integration

```typescript
@Injectable()
export class UploadPipelineService {
  constructor(
    private readonly metadataService: MetadataExtractionService,
    private readonly cdnService: CDNService,
    @InjectModel(Content.name)
    private readonly contentModel: Model<ContentDocument>,
  ) {}

  async processUpload(file: Express.Multer.File, userId: string) {
    // 1. Save file temporarily
    const tempPath = `/tmp/${file.filename}`;
    
    // 2. Extract metadata
    const metadata = await this.metadataService.extractMetadata(tempPath);
    
    // 3. Upload to CDN
    const cdnUrl = await this.cdnService.uploadFile(file.buffer, {
      fileName: `uploads/${userId}/${file.filename}`,
      contentType: file.mimetype,
      isPublic: true,
    });
    
    // 4. Create Content document
    const content = await this.contentModel.create({
      userId,
      type: file.mimetype.startsWith('video') ? 'video' : 'image',
      title: file.originalname,
      source: 'upload',
      media: {
        original: {
          url: cdnUrl.url,
          cdnUrl: cdnUrl.cdnUrl,
          size: metadata.size,
        },
        processed: [],
        thumbnail: '', // Will be generated later
      },
      metadata: {
        duration: 'duration' in metadata ? metadata.duration : undefined,
        resolution: metadata.resolution,
        size: metadata.size,
        format: metadata.format,
        codec: 'codec' in metadata ? metadata.codec : undefined,
      },
      products: [],
      tags: [],
      status: 'processing',
      visibility: 'public',
      analytics: { views: 0, uniqueViews: 0 },
    });
    
    // 5. Queue for processing (compression, thumbnails, etc.)
    await this.queueProcessing(content._id);
    
    return content;
  }
}
```

## Troubleshooting

### FFprobe Not Found

```typescript
// Check if FFprobe is installed
const isAvailable = await this.metadataService.isFFprobeAvailable();
if (!isAvailable) {
  console.error('FFprobe is not available. Install FFmpeg:');
  console.error('  Ubuntu/Debian: sudo apt-get install ffmpeg');
  console.error('  macOS: brew install ffmpeg');
  console.error('  Docker: Use mwader/static-ffmpeg image');
}
```

### Invalid File Format

```typescript
try {
  const metadata = await this.metadataService.extractMetadata(filePath);
} catch (error) {
  if (error.message.includes('Unsupported file type')) {
    console.error('File format not supported');
    console.error('Supported video formats: mp4, mov, avi, mkv, webm, flv, wmv, m4v');
    console.error('Supported image formats: jpg, jpeg, png, gif, webp, bmp, tiff, tif');
  }
}
```

## Best Practices

1. **Always handle errors**: Metadata extraction can fail for corrupted files
2. **Validate file existence**: Check if file exists before extraction
3. **Use type hints when known**: Skip auto-detection for better performance
4. **Clean up temporary files**: Remove temp files after extraction
5. **Log extraction time**: Monitor performance for large files
6. **Cache metadata**: Store extracted metadata to avoid re-extraction
7. **Validate metadata**: Check if extracted values are reasonable
8. **Use batch processing**: Process multiple files in parallel when possible

## Related Documentation

- [Metadata Extraction Service Implementation](./metadata-extraction.service.ts)
- [Content Model Schema](../schemas/content.schema.ts)
- [Video Compression Integration](../video-compression/video-compression.processor.ts)
- [Task 5.5 Implementation Summary](/TASK_5.5_IMPLEMENTATION_SUMMARY.md)
