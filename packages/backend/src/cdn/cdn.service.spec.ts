import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { CDNService } from './cdn.service';

describe('CDNService', () => {
  let service: CDNService;
  let configService: ConfigService;

  const mockConfig = {
    arvancloud: {
      apiKey: 'test-api-key',
      endpoint: 'https://napi.arvancloud.ir/ecc/v1',
      bucketName: 'test-bucket',
      region: 'ir-thr-at1',
      publicUrl: 'https://cdn.example.com',
      signedUrlExpiry: 3600,
      cacheTTL: 604800, // 7 days
      maxFileSize: 524288000, // 500MB
    },
    defaultProvider: 'arvancloud',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CDNService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'cdn.arvancloud') return mockConfig.arvancloud;
              if (key === 'cdn.defaultProvider') return mockConfig.defaultProvider;
              return null;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<CDNService>(CDNService);
    configService = module.get<ConfigService>(ConfigService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getCacheHeaders', () => {
    it('should return public cache headers with 7-day TTL', () => {
      const headers = service.getCacheHeaders(true);

      expect(headers['Cache-Control']).toContain('public');
      expect(headers['Cache-Control']).toContain('max-age=604800');
      expect(headers['Cache-Control']).toContain('s-maxage=604800');
      expect(headers['Expires']).toBeDefined();
      expect(headers['X-CDN-Cache']).toBe('HIT');
    });

    it('should return private cache headers', () => {
      const headers = service.getCacheHeaders(false);

      expect(headers['Cache-Control']).toContain('private');
      expect(headers['Cache-Control']).toContain('max-age=604800');
      expect(headers['Cache-Control']).not.toContain('public');
    });

    it('should use custom max-age', () => {
      const headers = service.getCacheHeaders(true, 3600);

      expect(headers['Cache-Control']).toContain('max-age=3600');
      expect(headers['Cache-Control']).toContain('s-maxage=3600');
    });

    it('should set correct Expires header based on max-age', () => {
      const beforeTime = Date.now();
      const headers = service.getCacheHeaders(true, 3600);
      const afterTime = Date.now();

      const expiresDate = new Date(headers['Expires']).getTime();
      // Allow 2 second tolerance for timing precision loss in UTC string conversion
      const expectedMin = beforeTime + 3600 * 1000 - 2000;
      const expectedMax = afterTime + 3600 * 1000 + 2000;

      expect(expiresDate).toBeGreaterThanOrEqual(expectedMin);
      expect(expiresDate).toBeLessThanOrEqual(expectedMax);
    });
  });

  describe('generateSignedUrl', () => {
    it('should generate signed URL with default expiry', () => {
      const key = 'uploads/test-file.jpg';
      const signedUrl = service['generateArvanCloudSignedUrl'](key, {});

      expect(signedUrl).toContain(mockConfig.arvancloud.publicUrl);
      expect(signedUrl).toContain(key);
      expect(signedUrl).toContain('expires=');
      expect(signedUrl).toContain('signature=');
    });

    it('should generate signed URL with custom expiry', () => {
      const key = 'uploads/test-file.jpg';
      const signedUrl = service['generateArvanCloudSignedUrl'](key, {
        expiresIn: 7200,
      });

      expect(signedUrl).toContain('expires=');
      const expiresMatch = signedUrl.match(/expires=(\d+)/);
      expect(expiresMatch).toBeTruthy();
      const expires = parseInt(expiresMatch![1], 10);
      const expectedExpiry = Math.floor(Date.now() / 1000) + 7200;
      expect(Math.abs(expires - expectedExpiry)).toBeLessThan(5);
    });

    it('should include content-type in signed URL', () => {
      const key = 'uploads/test-file.jpg';
      const signedUrl = service['generateArvanCloudSignedUrl'](key, {
        contentType: 'image/jpeg',
      });

      expect(signedUrl).toContain('response-content-type=image%2Fjpeg');
    });

    it('should include content-disposition in signed URL', () => {
      const key = 'uploads/test-file.jpg';
      const signedUrl = service['generateArvanCloudSignedUrl'](key, {
        contentDisposition: 'attachment; filename="test.jpg"',
      });

      expect(signedUrl).toContain('response-content-disposition=');
    });

    it('should generate unique signatures for different keys', () => {
      const key1 = 'uploads/file1.jpg';
      const key2 = 'uploads/file2.jpg';

      const signedUrl1 = service['generateArvanCloudSignedUrl'](key1, {});
      const signedUrl2 = service['generateArvanCloudSignedUrl'](key2, {});

      const sig1Match = signedUrl1.match(/signature=([^&]+)/);
      const sig2Match = signedUrl2.match(/signature=([^&]+)/);

      expect(sig1Match![1]).not.toBe(sig2Match![1]);
    });
  });

  describe('generateFileKey', () => {
    it('should generate unique file key', () => {
      const fileName = 'test-image.jpg';
      const key1 = service['generateFileKey'](fileName);
      const key2 = service['generateFileKey'](fileName);

      expect(key1).not.toEqual(key2);
      expect(key1).toContain('uploads/');
      expect(key1).toContain('.jpg');
    });

    it('should sanitize file name', () => {
      const fileName = 'test image with spaces!@#.jpg';
      const key = service['generateFileKey'](fileName);

      expect(key).toContain('test-image-with-spaces');
      expect(key).not.toContain(' ');
      expect(key).not.toContain('!');
      expect(key).not.toContain('@');
      expect(key).not.toContain('#');
    });

    it('should preserve file extension', () => {
      expect(service['generateFileKey']('video.mp4')).toContain('.mp4');
      expect(service['generateFileKey']('image.png')).toContain('.png');
      expect(service['generateFileKey']('doc.pdf')).toContain('.pdf');
    });

    it('should include timestamp for chronological ordering', () => {
      const beforeTime = Date.now();
      const key = service['generateFileKey']('test.jpg');
      const afterTime = Date.now();

      const timestampMatch = key.match(/uploads\/(\d+)-/);
      expect(timestampMatch).toBeTruthy();
      const timestamp = parseInt(timestampMatch![1], 10);

      expect(timestamp).toBeGreaterThanOrEqual(beforeTime);
      expect(timestamp).toBeLessThanOrEqual(afterTime);
    });
  });

  describe('formatMetadataHeaders', () => {
    it('should format metadata as headers', () => {
      const metadata = {
        userId: '123',
        contentType: 'video',
        originalName: 'test.mp4',
      };

      const headers = service['formatMetadataHeaders'](metadata);

      expect(headers['x-amz-meta-userId']).toBe('123');
      expect(headers['x-amz-meta-contentType']).toBe('video');
      expect(headers['x-amz-meta-originalName']).toBe('test.mp4');
    });

    it('should handle empty metadata', () => {
      const headers = service['formatMetadataHeaders']({});
      expect(Object.keys(headers)).toHaveLength(0);
    });
  });

  describe('getOptimizedImageUrl', () => {
    it('should return base URL without options', () => {
      const key = 'uploads/test.jpg';
      const url = service.getOptimizedImageUrl(key);

      expect(url).toBe(`${mockConfig.arvancloud.publicUrl}/${key}`);
    });

    it('should include width parameter', () => {
      const url = service.getOptimizedImageUrl('test.jpg', { width: 800 });
      expect(url).toContain('w=800');
    });

    it('should include height parameter', () => {
      const url = service.getOptimizedImageUrl('test.jpg', { height: 600 });
      expect(url).toContain('h=600');
    });

    it('should include quality parameter', () => {
      const url = service.getOptimizedImageUrl('test.jpg', { quality: 85 });
      expect(url).toContain('q=85');
    });

    it('should include format parameter for webp', () => {
      const url = service.getOptimizedImageUrl('test.jpg', { format: 'webp' });
      expect(url).toContain('f=webp');
    });

    it('should include format parameter for avif', () => {
      const url = service.getOptimizedImageUrl('test.jpg', { format: 'avif' });
      expect(url).toContain('f=avif');
    });

    it('should not include format parameter for original', () => {
      const url = service.getOptimizedImageUrl('test.jpg', { format: 'original' });
      expect(url).not.toContain('f=');
    });

    it('should include fit parameter', () => {
      const url = service.getOptimizedImageUrl('test.jpg', { fit: 'cover' });
      expect(url).toContain('fit=cover');
    });

    it('should combine multiple parameters', () => {
      const url = service.getOptimizedImageUrl('test.jpg', {
        width: 800,
        height: 600,
        quality: 90,
        format: 'webp',
        fit: 'contain',
      });

      expect(url).toContain('w=800');
      expect(url).toContain('h=600');
      expect(url).toContain('q=90');
      expect(url).toContain('f=webp');
      expect(url).toContain('fit=contain');
    });
  });

  describe('getStreamingUrl', () => {
    it('should return HLS master playlist for auto quality', () => {
      const key = 'videos/test-video';
      const url = service.getStreamingUrl(key, 'auto');

      expect(url).toBe(`${mockConfig.arvancloud.publicUrl}/${key}/master.m3u8`);
    });

    it('should return 1080p variant URL', () => {
      const url = service.getStreamingUrl('test-video', '1080p');
      expect(url).toContain('/1080p.m3u8');
    });

    it('should return 720p variant URL', () => {
      const url = service.getStreamingUrl('test-video', '720p');
      expect(url).toContain('/720p.m3u8');
    });

    it('should return 480p variant URL', () => {
      const url = service.getStreamingUrl('test-video', '480p');
      expect(url).toContain('/480p.m3u8');
    });
  });

  describe('generateCacheTags', () => {
    it('should generate user tag', () => {
      const tags = service.generateCacheTags({ userId: 'user123' });
      expect(tags).toContain('user:user123');
    });

    it('should generate content tag', () => {
      const tags = service.generateCacheTags({ contentId: 'content456' });
      expect(tags).toContain('content:content456');
    });

    it('should generate content type tag', () => {
      const tags = service.generateCacheTags({ contentType: 'video' });
      expect(tags).toContain('type:video');
    });

    it('should generate custom tags', () => {
      const tags = service.generateCacheTags({ tags: ['fashion', 'sale'] });
      expect(tags).toContain('tag:fashion');
      expect(tags).toContain('tag:sale');
    });

    it('should combine multiple tags', () => {
      const tags = service.generateCacheTags({
        userId: 'user123',
        contentId: 'content456',
        contentType: 'image',
        tags: ['featured'],
      });

      expect(tags).toHaveLength(4);
      expect(tags).toContain('user:user123');
      expect(tags).toContain('content:content456');
      expect(tags).toContain('type:image');
      expect(tags).toContain('tag:featured');
    });

    it('should return empty array for no options', () => {
      const tags = service.generateCacheTags({});
      expect(tags).toHaveLength(0);
    });
  });

  describe('isFileSizeAllowed', () => {
    it('should allow files under the limit', () => {
      expect(service.isFileSizeAllowed(1000)).toBe(true);
      expect(service.isFileSizeAllowed(524288000)).toBe(true);
    });

    it('should reject files over the limit', () => {
      expect(service.isFileSizeAllowed(524288001)).toBe(false);
      expect(service.isFileSizeAllowed(1000000000)).toBe(false);
    });

    it('should allow exactly max size', () => {
      expect(service.isFileSizeAllowed(mockConfig.arvancloud.maxFileSize)).toBe(true);
    });
  });

  describe('getDefaultCacheTTL', () => {
    it('should return 7 days in seconds', () => {
      const ttl = service.getDefaultCacheTTL();
      expect(ttl).toBe(604800); // 7 * 24 * 60 * 60
    });
  });

  describe('provider selection', () => {
    it('should throw error for unimplemented provider in uploadFile', async () => {
      await expect(
        service.uploadFile(Buffer.from('test'), { fileName: 'test.txt', contentType: 'text/plain' }, 'bunnynet' as any),
      ).rejects.toThrow('Provider bunnynet not implemented');
    });

    it('should throw error for unimplemented provider in generateSignedUrl', async () => {
      await expect(
        service.generateSignedUrl('test-key', {}, 'bunnynet' as any),
      ).rejects.toThrow('Provider bunnynet not implemented');
    });

    it('should throw error for unimplemented provider in purgeCache', async () => {
      await expect(
        service.purgeCache({ urls: ['https://example.com/test'] }, 'bunnynet' as any),
      ).rejects.toThrow('Provider bunnynet not implemented');
    });

    it('should throw error for unimplemented provider in deleteFile', async () => {
      await expect(
        service.deleteFile('test-key', 'bunnynet' as any),
      ).rejects.toThrow('Provider bunnynet not implemented');
    });
  });

  describe('purgeContentItem', () => {
    it('should construct full URL for purging', async () => {
      const key = 'uploads/test-content.jpg';

      const purgeSpy = jest.spyOn(service as any, 'purgeArvanCloudCache').mockResolvedValue({
        success: true,
        purgedCount: 1,
      });

      const result = await service.purgeContentItem(key);

      expect(purgeSpy).toHaveBeenCalledWith({
        urls: [`${mockConfig.arvancloud.publicUrl}/${key}`],
      });
      expect(result.success).toBe(true);
    });
  });

  describe('purgeContentItems', () => {
    it('should purge multiple items', async () => {
      const keys = ['uploads/file1.jpg', 'uploads/file2.jpg', 'uploads/file3.jpg'];

      const purgeSpy = jest.spyOn(service as any, 'purgeArvanCloudCache').mockResolvedValue({
        success: true,
        purgedCount: 3,
      });

      const result = await service.purgeContentItems(keys);

      expect(purgeSpy).toHaveBeenCalledWith({
        urls: keys.map((k) => `${mockConfig.arvancloud.publicUrl}/${k}`),
      });
      expect(result.purgedCount).toBe(3);
    });
  });

  describe('purgeUserContent', () => {
    it('should purge by user tag', async () => {
      const userId = 'user123';

      const purgeSpy = jest.spyOn(service as any, 'purgeArvanCloudCache').mockResolvedValue({
        success: true,
        purgedCount: 10,
      });

      const result = await service.purgeUserContent(userId);

      expect(purgeSpy).toHaveBeenCalledWith({
        tags: [`user:${userId}`],
      });
      expect(result.success).toBe(true);
    });
  });

  describe('getCDNStats', () => {
    it('should return stats object', async () => {
      const stats = await service.getCDNStats();

      expect(stats).toHaveProperty('cacheHitRate');
      expect(stats).toHaveProperty('bandwidthBytes');
      expect(stats).toHaveProperty('requestsTotal');
      expect(stats).toHaveProperty('requestsHit');
      expect(stats).toHaveProperty('requestsMiss');
    });
  });
});
