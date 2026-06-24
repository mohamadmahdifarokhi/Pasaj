# Image Optimization Module

This module provides comprehensive image optimization capabilities for the Pasaj platform, including WebP conversion, responsive image generation, and JPEG/PNG compression optimization.

## Features

### 1. WebP Conversion (Requirement 16.4)
- Converts images to modern WebP format for better compression
- Configurable quality levels (0-100)
- Maintains image dimensions and aspect ratio
- Typically achieves 25-35% smaller file sizes compared to JPEG

### 2. Responsive Image Sizes (Requirement 16.4)
- Generates multiple image sizes for responsive design
- Default sizes:
  - **Thumbnail**: 150px width
  - **Small**: 480px width
  - **Medium**: 768px width
  - **Large**: 1200px width
- Only generates sizes smaller than or equal to original
- Maintains aspect ratio for all variants
- Supports both WebP and original format output

### 3. JPEG/PNG Optimization (Requirement 16.4)
- Optimizes JPEG compression with configurable quality
- Optimizes PNG compression with maximum compression level
- Reduces file sizes while maintaining visual quality
- Preserves image dimensions and metadata

## Usage

### Basic Usage

```typescript
import { ImageOptimizationService } from './image-optimization';

// Inject the service
constructor(
  private readonly imageOptimizationService: ImageOptimizationService,
) {}

// Optimize an image with all features
const result = await this.imageOptimizationService.optimizeImage(
  '/path/to/image.jpg',
  {
    convertToWebP: true,
    generateResponsiveSizes: true,
    optimizeJpegPng: true,
    quality: 85,
  },
);

if (result.success) {
  console.log('WebP path:', result.webpPath);
  console.log('Responsive sizes:', result.responsiveSizes);
  console.log('Optimized path:', result.optimizedPath);
  console.log('Reduction:', result.metadata?.reductionPercent, '%');
}
```

### WebP Conversion Only

```typescript
const outputPath = '/path/to/output.webp';
await imageOptimizationService.convertToWebP(
  '/path/to/input.jpg',
  outputPath,
  85, // quality
);
```

### Generate Responsive Sizes

```typescript
const sizes = await imageOptimizationService.generateResponsiveSizes(
  '/path/to/input.jpg',
  '/output/directory',
  85, // quality
  true, // use WebP format
);

// sizes = [
//   { name: 'thumbnail', width: 150, outputPath: '...', size: 1234, format: 'webp' },
//   { name: 'small', width: 480, outputPath: '...', size: 5678, format: 'webp' },
//   { name: 'medium', width: 768, outputPath: '...', size: 12345, format: 'webp' },
//   { name: 'large', width: 1200, outputPath: '...', size: 23456, format: 'webp' },
// ]
```

### JPEG Optimization

```typescript
await imageOptimizationService.optimizeJpeg(
  '/path/to/input.jpg',
  '/path/to/output.jpg',
  85, // quality (0-100)
);
```

### PNG Optimization

```typescript
await imageOptimizationService.optimizePng(
  '/path/to/input.png',
  '/path/to/output.png',
);
```

## Integration with Processing Pipeline

The image optimization service integrates seamlessly with the existing content processing pipeline:

```typescript
import { ImageOptimizationService } from '../image-optimization';
import { WatermarkService } from '../watermark';
import { CDNService } from '../cdn';

// 1. Optimize image
const optimizationResult = await imageOptimizationService.optimizeImage(
  inputPath,
  {
    convertToWebP: true,
    generateResponsiveSizes: true,
    optimizeJpegPng: true,
    quality: 85,
  },
);

// 2. Apply watermark for Free tier users
const shouldWatermark = await watermarkService.shouldApplyWatermark(userId);

if (shouldWatermark && optimizationResult.webpPath) {
  const watermarkedPath = '/path/to/watermarked.webp';
  await watermarkService.applyWatermarkToImage(
    optimizationResult.webpPath,
    watermarkedPath,
    { position: 'bottom-right', padding: 20, opacity: 0.7 },
  );
}

// 3. Upload to CDN
if (optimizationResult.webpPath) {
  const buffer = await fs.readFile(optimizationResult.webpPath);
  const uploadResult = await cdnService.uploadFile(buffer, {
    fileName: `images/${userId}/${contentId}/optimized.webp`,
    contentType: 'image/webp',
    isPublic: true,
  });
}

// 4. Upload responsive sizes
if (optimizationResult.responsiveSizes) {
  for (const size of optimizationResult.responsiveSizes) {
    const buffer = await fs.readFile(size.outputPath);
    await cdnService.uploadFile(buffer, {
      fileName: `images/${userId}/${contentId}/${size.name}.${size.format}`,
      contentType: `image/${size.format}`,
      isPublic: true,
    });
  }
}

// 5. Clean up temporary files
const tempDir = path.dirname(optimizationResult.webpPath);
await imageOptimizationService.cleanupTempFiles(tempDir);
```

## API Reference

### `optimizeImage(inputPath: string, options?: ImageOptimizationOptions): Promise<ImageOptimizationResult>`

Performs comprehensive image optimization with all available features.

**Parameters:**
- `inputPath`: Path to the input image file
- `options`: Optimization options
  - `convertToWebP` (default: `true`): Convert to WebP format
  - `generateResponsiveSizes` (default: `true`): Generate responsive sizes
  - `optimizeJpegPng` (default: `true`): Optimize JPEG/PNG compression
  - `quality` (default: `85`): Quality level (0-100)

**Returns:** `ImageOptimizationResult`
- `success`: Whether optimization succeeded
- `originalPath`: Path to original image
- `webpPath`: Path to WebP version (if converted)
- `responsiveSizes`: Array of responsive image sizes (if generated)
- `optimizedPath`: Path to optimized JPEG/PNG (if optimized)
- `metadata`: Optimization metadata including file sizes and reduction percentage
- `error`: Error message (if failed)

### `convertToWebP(inputPath: string, outputPath: string, quality?: number): Promise<void>`

Converts an image to WebP format.

**Parameters:**
- `inputPath`: Path to input image
- `outputPath`: Path to output WebP image
- `quality` (default: `85`): Quality level (0-100)

### `generateResponsiveSizes(inputPath: string, outputDir: string, quality?: number, useWebP?: boolean): Promise<ResponsiveImageSize[]>`

Generates multiple responsive image sizes.

**Parameters:**
- `inputPath`: Path to input image
- `outputDir`: Directory for output files
- `quality` (default: `85`): Quality level (0-100)
- `useWebP` (default: `true`): Whether to generate WebP format

**Returns:** Array of `ResponsiveImageSize` objects
- `name`: Size name (thumbnail, small, medium, large)
- `width`: Image width in pixels
- `outputPath`: Path to generated file
- `size`: File size in bytes
- `format`: Image format (webp, jpg, png)

### `optimizeJpeg(inputPath: string, outputPath: string, quality?: number): Promise<void>`

Optimizes JPEG compression.

**Parameters:**
- `inputPath`: Path to input JPEG
- `outputPath`: Path to output optimized JPEG
- `quality` (default: `85`): Quality level (0-100)

### `optimizePng(inputPath: string, outputPath: string): Promise<void>`

Optimizes PNG compression.

**Parameters:**
- `inputPath`: Path to input PNG
- `outputPath`: Path to output optimized PNG

### `extractImageMetadata(imagePath: string): Promise<ImageMetadata>`

Extracts image metadata using FFprobe.

**Returns:** `ImageMetadata`
- `resolution`: Image dimensions (width, height)
- `format`: Image format
- `size`: File size in bytes

### `cleanupTempFiles(dirPath: string): Promise<void>`

Cleans up temporary files and directories.

**Parameters:**
- `dirPath`: Directory path to clean up

## Technical Details

### FFmpeg Commands

The service uses FFmpeg for all image processing operations:

**WebP Conversion:**
```bash
ffmpeg -i input.jpg -c:v libwebp -q:v 85 -y output.webp
```

**Responsive Size Generation:**
```bash
ffmpeg -i input.jpg -vf scale=480:-2 -c:v libwebp -q:v 85 -y small.webp
```

**JPEG Optimization:**
```bash
ffmpeg -i input.jpg -q:v 5 -y output.jpg
```

**PNG Optimization:**
```bash
ffmpeg -i input.png -compression_level 9 -y output.png
```

### Quality Settings

- **Quality 0-100**: User-friendly scale
- **FFmpeg JPEG quality**: Converted to 2-31 scale (lower is better)
- **FFmpeg WebP quality**: Direct 0-100 scale (higher is better)
- **PNG compression**: Fixed at level 9 (maximum compression)

### Performance Considerations

- All operations are performed asynchronously
- Temporary files are created in system temp directory
- Automatic cleanup of temporary files after processing
- Supports concurrent processing of multiple images
- Memory-efficient streaming for large files

## Testing

The module includes comprehensive unit and integration tests:

```bash
# Run unit tests
npm test -- image-optimization.service.spec.ts

# Run integration tests
npm test -- image-optimization.integration.spec.ts

# Run all tests with coverage
npm test -- image-optimization --coverage
```

## Requirements Mapping

This module implements the following requirements:

- **Requirement 16.4**: CDN Integration
  - Convert images to WebP format ✓
  - Generate responsive image sizes ✓
  - Optimize JPEG/PNG compression ✓

## Dependencies

- **FFmpeg**: Required for all image processing operations
- **FFprobe**: Required for metadata extraction
- **Node.js fs/promises**: File system operations
- **child_process**: Execute FFmpeg commands

## Error Handling

The service includes robust error handling:

- Validates input files exist before processing
- Catches and logs FFmpeg errors
- Returns detailed error messages in results
- Automatically cleans up temporary files on errors
- Graceful degradation for non-critical failures

## Future Enhancements

Potential improvements for future versions:

1. **AVIF Support**: Add support for AVIF format (better compression than WebP)
2. **Smart Cropping**: Intelligent cropping based on content detection
3. **Lazy Loading**: Generate blur placeholders for lazy loading
4. **Batch Processing**: Optimize multiple images in parallel
5. **Progress Tracking**: Real-time progress updates for long operations
6. **Custom Sizes**: Allow custom responsive size configurations
7. **Format Detection**: Automatic format selection based on browser support
