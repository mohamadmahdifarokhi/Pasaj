import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { FileFormatValidatorService } from './file-format-validator.service';

describe('FileFormatValidatorService', () => {
  let service: FileFormatValidatorService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [FileFormatValidatorService],
    }).compile();

    service = module.get<FileFormatValidatorService>(FileFormatValidatorService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('validateFileFormat - MIME Type Validation', () => {
    it('should accept valid JPEG MIME type', () => {
      const result = service.validateFileFormat('photo.jpg', 'image/jpeg');
      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should accept valid PNG MIME type', () => {
      const result = service.validateFileFormat('image.png', 'image/png');
      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should accept valid MP4 MIME type', () => {
      const result = service.validateFileFormat('video.mp4', 'video/mp4');
      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should accept valid MOV MIME type', () => {
      const result = service.validateFileFormat('video.mov', 'video/quicktime');
      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should accept valid HEVC MIME type', () => {
      const result = service.validateFileFormat('video.hevc', 'video/hevc');
      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should reject invalid MIME type', () => {
      const result = service.validateFileFormat('document.pdf', 'application/pdf');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('Invalid MIME type');
    });

    it('should reject unsupported video format', () => {
      const result = service.validateFileFormat('video.avi', 'video/x-msvideo');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('Invalid MIME type');
    });
  });

  describe('validateFileFormat - Extension Validation', () => {
    it('should accept .jpg extension for image/jpeg', () => {
      const result = service.validateFileFormat('photo.jpg', 'image/jpeg');
      expect(result.valid).toBe(true);
    });

    it('should accept .jpeg extension for image/jpeg', () => {
      const result = service.validateFileFormat('photo.jpeg', 'image/jpeg');
      expect(result.valid).toBe(true);
    });

    it('should reject .png extension for image/jpeg', () => {
      const result = service.validateFileFormat('photo.png', 'image/jpeg');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('does not match MIME type');
    });

    it('should reject .mp4 extension for image/png', () => {
      const result = service.validateFileFormat('file.mp4', 'image/png');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('does not match MIME type');
    });

    it('should be case-insensitive for extensions', () => {
      const result1 = service.validateFileFormat('photo.JPG', 'image/jpeg');
      const result2 = service.validateFileFormat('photo.Jpg', 'image/jpeg');
      expect(result1.valid).toBe(true);
      expect(result2.valid).toBe(true);
    });

    it('should reject file without extension', () => {
      const result = service.validateFileFormat('photo', 'image/jpeg');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('does not match MIME type');
    });
  });

  describe('validateFileFormat - File Header Validation', () => {
    it('should accept valid JPEG file header', () => {
      const jpegHeader = Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10]);
      const result = service.validateFileFormat('photo.jpg', 'image/jpeg', jpegHeader);
      expect(result.valid).toBe(true);
    });

    it('should accept valid PNG file header', () => {
      const pngHeader = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
      const result = service.validateFileFormat('image.png', 'image/png', pngHeader);
      expect(result.valid).toBe(true);
    });

    it('should reject invalid JPEG file header', () => {
      const invalidHeader = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
      const result = service.validateFileFormat('photo.jpg', 'image/jpeg', invalidHeader);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('File header does not match');
    });

    it('should reject invalid PNG file header', () => {
      const invalidHeader = Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10]); // JPEG header
      const result = service.validateFileFormat('image.png', 'image/png', invalidHeader);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('File header does not match');
    });

    it('should accept valid MP4 file header', () => {
      const mp4Header = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6D, 0x70, 0x34, 0x32]);
      const result = service.validateFileFormat('video.mp4', 'video/mp4', mp4Header);
      expect(result.valid).toBe(true);
    });

    it('should handle short file headers gracefully', () => {
      const shortHeader = Buffer.from([0xFF, 0xD8]); // Too short for full JPEG header
      const result = service.validateFileFormat('photo.jpg', 'image/jpeg', shortHeader);
      // Should still pass because it matches the start of the magic number
      expect(result.valid).toBe(false);
    });
  });

  describe('validateOrThrow', () => {
    it('should not throw for valid file', () => {
      expect(() => {
        service.validateOrThrow('photo.jpg', 'image/jpeg');
      }).not.toThrow();
    });

    it('should throw BadRequestException for invalid MIME type', () => {
      expect(() => {
        service.validateOrThrow('document.pdf', 'application/pdf');
      }).toThrow(BadRequestException);
    });

    it('should throw BadRequestException for mismatched extension', () => {
      expect(() => {
        service.validateOrThrow('photo.png', 'image/jpeg');
      }).toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid file header', () => {
      const invalidHeader = Buffer.from([0x00, 0x00, 0x00, 0x00]);
      expect(() => {
        service.validateOrThrow('photo.jpg', 'image/jpeg', invalidHeader);
      }).toThrow(BadRequestException);
    });
  });

  describe('getAllowedMimeTypes', () => {
    it('should return array of allowed MIME types', () => {
      const mimeTypes = service.getAllowedMimeTypes();
      expect(Array.isArray(mimeTypes)).toBe(true);
      expect(mimeTypes).toContain('image/jpeg');
      expect(mimeTypes).toContain('image/png');
      expect(mimeTypes).toContain('video/mp4');
      expect(mimeTypes).toContain('video/quicktime');
      expect(mimeTypes).toContain('video/hevc');
    });
  });

  describe('getAllowedExtensions', () => {
    it('should return allowed extensions for image/jpeg', () => {
      const extensions = service.getAllowedExtensions('image/jpeg');
      expect(extensions).toContain('.jpg');
      expect(extensions).toContain('.jpeg');
    });

    it('should return allowed extensions for image/png', () => {
      const extensions = service.getAllowedExtensions('image/png');
      expect(extensions).toContain('.png');
    });

    it('should return allowed extensions for video/mp4', () => {
      const extensions = service.getAllowedExtensions('video/mp4');
      expect(extensions).toContain('.mp4');
    });

    it('should return empty array for unknown MIME type', () => {
      const extensions = service.getAllowedExtensions('application/pdf');
      expect(extensions).toEqual([]);
    });
  });

  describe('Edge Cases', () => {
    it('should handle filename with multiple dots', () => {
      const result = service.validateFileFormat('my.photo.final.jpg', 'image/jpeg');
      expect(result.valid).toBe(true);
    });

    it('should handle filename with path', () => {
      const result = service.validateFileFormat('/path/to/photo.jpg', 'image/jpeg');
      expect(result.valid).toBe(true);
    });

    it('should handle filename with spaces', () => {
      const result = service.validateFileFormat('my photo.jpg', 'image/jpeg');
      expect(result.valid).toBe(true);
    });

    it('should handle filename with special characters', () => {
      const result = service.validateFileFormat('photo_2024-05-14.jpg', 'image/jpeg');
      expect(result.valid).toBe(true);
    });
  });
});
