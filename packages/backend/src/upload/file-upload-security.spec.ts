import { Test, TestingModule } from '@nestjs/testing';
import { FileUploadSecurityService } from './file-upload-security.service';
import { FileQuarantineService } from './file-quarantine.service';
import { MalwareScanService } from './malware-scan.service';
import { ExifStripService } from './exif-strip.service';

/**
 * Tests for Task 21.2: Add file upload security
 *
 * Covers:
 * - Server-side MIME type validation
 * - File header (magic bytes) scanning to prevent disguised malicious files
 * - File size limits per subscription tier
 * - Quarantine of suspicious uploads
 * - EXIF data stripping from images
 *
 * Requirements: 3.2, 22.1
 */
describe('FileUploadSecurityService - Task 21.2', () => {
  let service: FileUploadSecurityService;
  let quarantineService: FileQuarantineService;
  let malwareScanService: MalwareScanService;
  let exifStripService: ExifStripService;

  // Real JPEG magic bytes (FF D8 FF)
  const jpegMagicBytes = Buffer.from([
    0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01,
    // Padding to make it a realistic size
    ...Array(100).fill(0x00),
  ]);

  // Real PNG magic bytes
  const pngMagicBytes = Buffer.from([
    0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
    ...Array(100).fill(0x00),
  ]);

  // Fake JPEG (wrong magic bytes - looks like a text file)
  const fakeJpegBuffer = Buffer.from('This is not a JPEG file, it is plain text disguised as JPEG');

  // Fake PNG (JPEG magic bytes but declared as PNG)
  const jpegAsPngBuffer = Buffer.from([
    0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, // JPEG magic bytes
    ...Array(100).fill(0x00),
  ]);

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FileUploadSecurityService,
        FileQuarantineService,
        MalwareScanService,
        ExifStripService,
      ],
    }).compile();

    service = module.get<FileUploadSecurityService>(FileUploadSecurityService);
    quarantineService = module.get<FileQuarantineService>(FileQuarantineService);
    malwareScanService = module.get<MalwareScanService>(MalwareScanService);
    exifStripService = module.get<ExifStripService>(ExifStripService);
  });

  describe('MIME type validation (server-side)', () => {
    it('should accept valid JPEG MIME type', async () => {
      const result = await service.validateMagicBytes(jpegMagicBytes, 'image/jpeg');
      expect(result.valid).toBe(true);
    });

    it('should accept valid PNG MIME type', async () => {
      const result = await service.validateMagicBytes(pngMagicBytes, 'image/png');
      expect(result.valid).toBe(true);
    });

    it('should reject disallowed MIME types', async () => {
      const result = await service.validateMagicBytes(
        Buffer.from('some content'),
        'application/pdf',
      );
      expect(result.valid).toBe(false);
      expect(result.error).toContain('not allowed');
    });

    it('should reject executable files disguised as images', async () => {
      // ELF binary magic bytes (Linux executable)
      const elfBuffer = Buffer.from([0x7F, 0x45, 0x4C, 0x46, ...Array(100).fill(0x00)]);
      const result = await service.validateMagicBytes(elfBuffer, 'image/jpeg');
      expect(result.valid).toBe(false);
    });
  });

  describe('File header scanning (magic bytes)', () => {
    it('should detect MIME type mismatch - JPEG content declared as PNG', async () => {
      const result = await service.validateMagicBytes(jpegAsPngBuffer, 'image/png');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('does not match declared MIME type');
    });

    it('should detect text file disguised as JPEG', async () => {
      const result = await service.validateMagicBytes(fakeJpegBuffer, 'image/jpeg');
      expect(result.valid).toBe(false);
    });

    it('should detect actual file type from magic bytes', async () => {
      const result = await service.validateMagicBytes(jpegMagicBytes, 'image/jpeg');
      expect(result.detectedMimeType).toBe('image/jpeg');
    });
  });

  describe('File size limits per subscription tier', () => {
    it('should accept file within free tier limit (500MB)', () => {
      const result = service.validateFileSize(100 * 1024 * 1024, 'free'); // 100MB
      expect(result.valid).toBe(true);
    });

    it('should reject file exceeding free tier limit', () => {
      const result = service.validateFileSize(600 * 1024 * 1024, 'free'); // 600MB
      expect(result.valid).toBe(false);
      expect(result.error).toContain('exceeds the maximum allowed size');
    });

    it('should accept file within starter tier limit (2GB)', () => {
      const result = service.validateFileSize(1 * 1024 * 1024 * 1024, 'starter'); // 1GB
      expect(result.valid).toBe(true);
    });

    it('should reject file exceeding starter tier limit', () => {
      const result = service.validateFileSize(3 * 1024 * 1024 * 1024, 'starter'); // 3GB
      expect(result.valid).toBe(false);
    });

    it('should accept file within enterprise tier limit (5GB)', () => {
      const result = service.validateFileSize(4 * 1024 * 1024 * 1024, 'enterprise'); // 4GB
      expect(result.valid).toBe(true);
    });

    it('should reject file exceeding enterprise tier limit', () => {
      const result = service.validateFileSize(6 * 1024 * 1024 * 1024, 'enterprise'); // 6GB
      expect(result.valid).toBe(false);
    });

    it('should use free tier limits for unknown plans', () => {
      const result = service.validateFileSize(600 * 1024 * 1024, 'unknown_plan'); // 600MB
      expect(result.valid).toBe(false); // Exceeds free tier 500MB limit
    });
  });

  describe('Quarantine of suspicious uploads', () => {
    it('should quarantine files with MIME type mismatch', async () => {
      const quarantineSpy = jest.spyOn(quarantineService, 'quarantineBuffer');

      const result = await service.performFullSecurityScan(
        fakeJpegBuffer,
        'photo.jpg',
        'image/jpeg',
        fakeJpegBuffer.length,
        'free',
        'user123',
      );

      expect(result.valid).toBe(false);
      expect(quarantineSpy).toHaveBeenCalledWith(
        fakeJpegBuffer,
        expect.stringContaining('MIME type mismatch'),
        'user123',
        'photo.jpg',
      );
    });

    it('should quarantine files detected as malware', async () => {
      // Mock malware scan to return infected result
      jest.spyOn(malwareScanService, 'scanBuffer').mockResolvedValue({
        isClean: false,
        threatName: 'Eicar-Test-Signature',
        message: 'Malware detected: Eicar-Test-Signature',
        scanPerformed: true,
      });

      const quarantineSpy = jest.spyOn(quarantineService, 'quarantineBuffer');

      const result = await service.performFullSecurityScan(
        jpegMagicBytes,
        'photo.jpg',
        'image/jpeg',
        jpegMagicBytes.length,
        'free',
        'user123',
      );

      expect(result.valid).toBe(false);
      expect(result.error).toContain('Malware detected');
      expect(quarantineSpy).toHaveBeenCalledWith(
        jpegMagicBytes,
        expect.stringContaining('Malware detected'),
        'user123',
        'photo.jpg',
      );
    });

    it('should not quarantine clean files', async () => {
      jest.spyOn(malwareScanService, 'scanBuffer').mockResolvedValue({
        isClean: true,
        message: 'File is clean',
        scanPerformed: true,
      });

      const quarantineSpy = jest.spyOn(quarantineService, 'quarantineBuffer');

      const result = await service.performFullSecurityScan(
        jpegMagicBytes,
        'photo.jpg',
        'image/jpeg',
        jpegMagicBytes.length,
        'free',
        'user123',
      );

      expect(result.valid).toBe(true);
      expect(quarantineSpy).not.toHaveBeenCalled();
    });

    it('should track quarantined file hashes to prevent re-upload', async () => {
      // Quarantine a file
      await quarantineService.quarantineBuffer(
        fakeJpegBuffer,
        'Test quarantine',
        'user123',
        'malicious.jpg',
      );

      // Check if the hash is quarantined
      const isQuarantined = service.isFileHashQuarantined(fakeJpegBuffer);
      expect(isQuarantined).toBe(true);
    });
  });

  describe('Full security scan pipeline', () => {
    beforeEach(() => {
      // Mock malware scan as clean by default
      jest.spyOn(malwareScanService, 'scanBuffer').mockResolvedValue({
        isClean: true,
        message: 'File is clean',
        scanPerformed: true,
      });
    });

    it('should pass clean JPEG through full security pipeline', async () => {
      const result = await service.performFullSecurityScan(
        jpegMagicBytes,
        'photo.jpg',
        'image/jpeg',
        jpegMagicBytes.length,
        'free',
        'user123',
      );

      expect(result.valid).toBe(true);
      expect(result.malwareScanPerformed).toBe(true);
      expect(result.sanitizedFilename).toBeDefined();
      expect(result.storageFilename).toBeDefined();
      // Storage filename should be UUID-based
      expect(result.storageFilename).toMatch(/^[0-9a-f-]{36}\.jpg$/);
    });

    it('should reject file exceeding size limit before scanning', async () => {
      const malwareScanSpy = jest.spyOn(malwareScanService, 'scanBuffer');

      const result = await service.performFullSecurityScan(
        jpegMagicBytes,
        'photo.jpg',
        'image/jpeg',
        600 * 1024 * 1024, // 600MB - exceeds free tier
        'free',
        'user123',
      );

      expect(result.valid).toBe(false);
      expect(result.error).toContain('exceeds the maximum allowed size');
      // Malware scan should not be performed if size check fails
      expect(malwareScanSpy).not.toHaveBeenCalled();
    });

    it('should include malware scan status in result', async () => {
      const result = await service.performFullSecurityScan(
        jpegMagicBytes,
        'photo.jpg',
        'image/jpeg',
        jpegMagicBytes.length,
        'free',
        'user123',
      );

      expect(result.malwareScanPerformed).toBeDefined();
    });

    it('should sanitize filename in security scan result', async () => {
      const result = await service.performFullSecurityScan(
        jpegMagicBytes,
        '../../../etc/passwd.jpg',
        'image/jpeg',
        jpegMagicBytes.length,
        'free',
        'user123',
      );

      expect(result.valid).toBe(true);
      // Sanitized filename should not contain path traversal
      expect(result.sanitizedFilename).not.toContain('..');
      expect(result.sanitizedFilename).not.toContain('/');
    });
  });
});

describe('FileQuarantineService', () => {
  let service: FileQuarantineService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [FileQuarantineService],
    }).compile();

    service = module.get<FileQuarantineService>(FileQuarantineService);
  });

  it('should quarantine a buffer and return a record', async () => {
    const buffer = Buffer.from('suspicious content');
    const record = await service.quarantineBuffer(buffer, 'Test reason', 'user1', 'test.jpg');

    expect(record).toBeDefined();
    expect(record.reason).toBe('Test reason');
    expect(record.userId).toBe('user1');
    expect(record.originalFilename).toBe('test.jpg');
    expect(record.fileHash).toBeDefined();
    expect(record.quarantinedAt).toBeInstanceOf(Date);
  });

  it('should track quarantine log', async () => {
    const buffer = Buffer.from('suspicious content 2');
    await service.quarantineBuffer(buffer, 'Test reason', 'user1', 'test2.jpg');

    const log = service.getQuarantineLog();
    expect(log.length).toBeGreaterThan(0);
    expect(log.some((r) => r.originalFilename === 'test2.jpg')).toBe(true);
  });

  it('should detect previously quarantined file hashes', async () => {
    const buffer = Buffer.from('known malicious content');
    await service.quarantineBuffer(buffer, 'Malware', 'user1', 'malware.jpg');

    const hash = service.calculateHash(buffer);
    expect(service.isHashQuarantined(hash)).toBe(true);
  });

  it('should return false for non-quarantined hashes', () => {
    const buffer = Buffer.from('clean content that was never quarantined');
    const hash = service.calculateHash(buffer);
    expect(service.isHashQuarantined(hash)).toBe(false);
  });

  it('should filter quarantine log by user', async () => {
    const buffer1 = Buffer.from('user1 suspicious file');
    const buffer2 = Buffer.from('user2 suspicious file');

    await service.quarantineBuffer(buffer1, 'Reason 1', 'user-alpha', 'file1.jpg');
    await service.quarantineBuffer(buffer2, 'Reason 2', 'user-beta', 'file2.jpg');

    const user1Log = service.getQuarantineLogForUser('user-alpha');
    expect(user1Log.every((r) => r.userId === 'user-alpha')).toBe(true);
  });
});

describe('ExifStripService', () => {
  let service: ExifStripService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ExifStripService],
    }).compile();

    service = module.get<ExifStripService>(ExifStripService);
  });

  it('should identify EXIF-capable MIME types', () => {
    expect(service.supportsExif('image/jpeg')).toBe(true);
    expect(service.supportsExif('image/png')).toBe(true);
    expect(service.supportsExif('video/mp4')).toBe(false);
    expect(service.supportsExif('video/quicktime')).toBe(false);
  });

  it('should return original buffer for non-image types', async () => {
    const buffer = Buffer.from('video content');
    const result = await service.stripExif(buffer, 'video/mp4');

    expect(result.stripped).toBe(false);
    expect(result.buffer).toBe(buffer); // Same reference
    expect(result.message).toContain('not applicable');
  });

  it('should handle invalid image data gracefully', async () => {
    const invalidBuffer = Buffer.from('not a real image');
    const result = await service.stripExif(invalidBuffer, 'image/jpeg');

    // Should not throw, should return original buffer on failure
    expect(result.buffer).toBeDefined();
    expect(result.originalSize).toBe(invalidBuffer.length);
  });
});

describe('MalwareScanService', () => {
  let service: MalwareScanService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [MalwareScanService],
    }).compile();

    service = module.get<MalwareScanService>(MalwareScanService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return a scan result for any buffer', async () => {
    const buffer = Buffer.from('test content');
    const result = await service.scanBuffer(buffer, 'test.jpg');

    expect(result).toBeDefined();
    expect(typeof result.isClean).toBe('boolean');
    expect(typeof result.message).toBe('string');
    expect(typeof result.scanPerformed).toBe('boolean');
  });

  it('should indicate whether scan was performed', async () => {
    const buffer = Buffer.from('test content');
    const result = await service.scanBuffer(buffer, 'test.jpg');

    // scanPerformed tells us if ClamAV was actually used
    expect(result.scanPerformed).toBeDefined();
  });

  it('should report availability status', () => {
    // isAvailable() returns whether ClamAV initialized successfully
    const available = service.isAvailable();
    expect(typeof available).toBe('boolean');
  });
});
