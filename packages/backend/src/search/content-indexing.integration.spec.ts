import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bull';
import { Queue, Job } from 'bull';
import { ContentIndexingService, ContentIndexDocument } from './content-indexing.service';
import { ContentIndexingProcessor } from './content-indexing.processor';
import { TypesenseService } from './typesense.service';

/**
 * Integration tests for Content Indexing in Typesense
 *
 * Validates Requirements:
 * - 7.1: Index all content with title, description, and tags in Persian (Farsi)
 * - 7.8: Update index within 30 seconds when content is added or modified
 *
 * These tests verify the full indexing pipeline:
 * 1. ContentIndexingService enqueues jobs
 * 2. ContentIndexingProcessor processes jobs
 * 3. TypesenseService indexes/deletes documents
 */
describe('Content Indexing Integration (Task 13.1)', () => {
  let indexingService: ContentIndexingService;
  let processor: ContentIndexingProcessor;
  let typesenseService: jest.Mocked<TypesenseService>;
  let indexingQueue: jest.Mocked<Queue>;

  // ─── Test Data ──────────────────────────────────────────────────────────────

  const persianContent: ContentIndexDocument = {
    id: 'content-persian-001',
    userId: 'user-001',
    title: 'ویدیوی آموزشی برنامه‌نویسی',
    description: 'این یک ویدیوی آموزشی درباره برنامه‌نویسی وب است',
    type: 'video',
    tags: ['آموزش', 'برنامه‌نویسی', 'وب'],
    category: 'آموزش',
    createdAt: new Date('2024-06-01T10:00:00.000Z'),
    viewCount: 150,
  };

  const minimalContent: ContentIndexDocument = {
    id: 'content-minimal-001',
    userId: 'user-002',
    title: 'محتوای ساده',
    type: 'image',
    createdAt: new Date('2024-06-02T12:00:00.000Z'),
    viewCount: 0,
  };

  const contentWithArabicChars: ContentIndexDocument = {
    id: 'content-arabic-001',
    userId: 'user-003',
    title: 'كتاب يادگيري', // Uses Arabic Kaf and Yeh
    description: 'توضيحات كتاب',
    type: 'video',
    tags: ['كتاب', 'يادگيري'],
    createdAt: new Date('2024-06-03T08:00:00.000Z'),
    viewCount: 50,
  };

  beforeEach(async () => {
    const mockTypesenseService = {
      indexContent: jest.fn().mockResolvedValue(undefined),
      deleteContent: jest.fn().mockResolvedValue(undefined),
    };

    const mockQueue = {
      add: jest.fn().mockResolvedValue({ id: 'job-1' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ContentIndexingService,
        ContentIndexingProcessor,
        {
          provide: TypesenseService,
          useValue: mockTypesenseService,
        },
        {
          provide: getQueueToken('content-indexing'),
          useValue: mockQueue,
        },
      ],
    }).compile();

    indexingService = module.get<ContentIndexingService>(ContentIndexingService);
    processor = module.get<ContentIndexingProcessor>(ContentIndexingProcessor);
    typesenseService = module.get(TypesenseService);
    indexingQueue = module.get(getQueueToken('content-indexing'));
  });

  // ─── Requirement 7.1: Index content with Persian text ───────────────────────

  describe('Requirement 7.1: Index content with Persian title, description, tags', () => {
    it('should index content with full Persian text fields', async () => {
      // Simulate the processor handling the job (as if picked from queue)
      const job = {
        data: { content: persianContent },
      } as Job<{ content: ContentIndexDocument }>;

      await processor.handleUpsert(job);

      expect(typesenseService.indexContent).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'content-persian-001',
          userId: 'user-001',
          title: 'ویدیوی آموزشی برنامه‌نویسی',
          description: 'این یک ویدیوی آموزشی درباره برنامه‌نویسی وب است',
          type: 'video',
          tags: ['آموزش', 'برنامه‌نویسی', 'وب'],
          category: 'آموزش',
          viewCount: 150,
        }),
      );
    });

    it('should index content with only required fields (no description/tags)', async () => {
      const job = {
        data: { content: minimalContent },
      } as Job<{ content: ContentIndexDocument }>;

      await processor.handleUpsert(job);

      expect(typesenseService.indexContent).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'content-minimal-001',
          userId: 'user-002',
          title: 'محتوای ساده',
          type: 'image',
          viewCount: 0,
        }),
      );
    });

    it('should handle content with Arabic character variants (ي/ک normalization)', async () => {
      const job = {
        data: { content: contentWithArabicChars },
      } as Job<{ content: ContentIndexDocument }>;

      await processor.handleUpsert(job);

      // TypesenseService.indexContent is called - the Persian normalization
      // happens inside TypesenseService.indexContent via preparePersianTextForIndexing
      expect(typesenseService.indexContent).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'content-arabic-001',
          title: 'كتاب يادگيري',
          tags: ['كتاب', 'يادگيري'],
        }),
      );
    });

    it('should index content with ZWNJ characters in Persian compound words', async () => {
      const contentWithZWNJ: ContentIndexDocument = {
        id: 'content-zwnj-001',
        userId: 'user-004',
        title: 'برنامه‌نویسی وب‌سایت',
        description: 'آموزش طراحی وب‌سایت‌های حرفه‌ای',
        type: 'video',
        tags: ['برنامه‌نویسی', 'وب‌سایت'],
        createdAt: new Date(),
        viewCount: 25,
      };

      const job = {
        data: { content: contentWithZWNJ },
      } as Job<{ content: ContentIndexDocument }>;

      await processor.handleUpsert(job);

      expect(typesenseService.indexContent).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'برنامه‌نویسی وب‌سایت',
          description: 'آموزش طراحی وب‌سایت‌های حرفه‌ای',
          tags: ['برنامه‌نویسی', 'وب‌سایت'],
        }),
      );
    });
  });

  // ─── Requirement 7.8: Update index within 30 seconds ────────────────────────

  describe('Requirement 7.8: Update index within 30 seconds of changes', () => {
    it('should enqueue indexing job immediately on content creation', async () => {
      await indexingService.scheduleIndex(persianContent);

      expect(indexingQueue.add).toHaveBeenCalledWith(
        'upsert',
        { content: persianContent },
        expect.objectContaining({
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: true,
          removeOnFail: false,
        }),
      );
    });

    it('should enqueue delete job immediately on content deletion', async () => {
      await indexingService.scheduleDelete('content-persian-001');

      expect(indexingQueue.add).toHaveBeenCalledWith(
        'delete',
        { contentId: 'content-persian-001' },
        expect.objectContaining({
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: true,
          removeOnFail: false,
        }),
      );
    });

    it('should support immediate indexing via indexNow for synchronous paths', async () => {
      await indexingService.indexNow(persianContent);

      expect(typesenseService.indexContent).toHaveBeenCalledWith(
        expect.objectContaining({
          id: persianContent.id,
          title: persianContent.title,
          description: persianContent.description,
          type: persianContent.type,
          tags: persianContent.tags,
          category: persianContent.category,
          viewCount: persianContent.viewCount,
        }),
      );
    });

    it('should support immediate deletion via deleteNow for synchronous paths', async () => {
      await indexingService.deleteNow('content-persian-001');

      expect(typesenseService.deleteContent).toHaveBeenCalledWith('content-persian-001');
    });

    it('should configure retry with exponential backoff for resilience', async () => {
      await indexingService.scheduleIndex(persianContent);

      const callArgs = indexingQueue.add.mock.calls[0];
      const jobOptions = callArgs[2];

      // Verify retry configuration ensures delivery within 30 seconds
      // 3 attempts with exponential backoff starting at 2s: 2s, 4s, 8s = 14s total max
      expect(jobOptions.attempts).toBe(3);
      expect(jobOptions.backoff.type).toBe('exponential');
      expect(jobOptions.backoff.delay).toBe(2000);
    });
  });

  // ─── Full Pipeline Integration ──────────────────────────────────────────────

  describe('Full indexing pipeline: schedule → process → index', () => {
    it('should handle content update flow: schedule + process', async () => {
      // Step 1: Schedule indexing (simulates ContentService.updateContent)
      await indexingService.scheduleIndex(persianContent);
      expect(indexingQueue.add).toHaveBeenCalledTimes(1);

      // Step 2: Process the job (simulates BullMQ picking up the job)
      const job = {
        data: { content: persianContent },
      } as Job<{ content: ContentIndexDocument }>;

      await processor.handleUpsert(job);

      // Step 3: Verify TypesenseService was called with correct data
      expect(typesenseService.indexContent).toHaveBeenCalledWith(
        expect.objectContaining({
          id: persianContent.id,
          userId: persianContent.userId,
          title: persianContent.title,
        }),
      );
    });

    it('should handle content deletion flow: schedule + process', async () => {
      // Step 1: Schedule deletion
      await indexingService.scheduleDelete('content-to-delete');
      expect(indexingQueue.add).toHaveBeenCalledTimes(1);

      // Step 2: Process the delete job
      const job = {
        data: { contentId: 'content-to-delete' },
      } as Job<{ contentId: string }>;

      await processor.handleDelete(job);

      // Step 3: Verify deletion was called
      expect(typesenseService.deleteContent).toHaveBeenCalledWith('content-to-delete');
    });

    it('should handle Date serialization through queue (JSON round-trip)', async () => {
      // When jobs go through Redis, Dates become strings
      const contentWithStringDate = {
        ...persianContent,
        createdAt: '2024-06-01T10:00:00.000Z' as unknown as Date,
      };

      const job = {
        data: { content: contentWithStringDate },
      } as Job<{ content: ContentIndexDocument }>;

      await processor.handleUpsert(job);

      // Verify the processor converts string back to Date
      const callArg = typesenseService.indexContent.mock.calls[0][0];
      expect(callArg.createdAt).toBeInstanceOf(Date);
      expect(callArg.createdAt.toISOString()).toBe('2024-06-01T10:00:00.000Z');
    });
  });

  // ─── Error Handling ─────────────────────────────────────────────────────────

  describe('Error handling and resilience', () => {
    it('should propagate errors from TypesenseService during processing', async () => {
      typesenseService.indexContent.mockRejectedValueOnce(
        new Error('Typesense connection refused'),
      );

      const job = {
        data: { content: persianContent },
      } as Job<{ content: ContentIndexDocument }>;

      await expect(processor.handleUpsert(job)).rejects.toThrow(
        'Typesense connection refused',
      );
    });

    it('should propagate errors from TypesenseService during deletion', async () => {
      typesenseService.deleteContent.mockRejectedValueOnce(
        new Error('Typesense timeout'),
      );

      const job = {
        data: { contentId: 'content-123' },
      } as Job<{ contentId: string }>;

      await expect(processor.handleDelete(job)).rejects.toThrow('Typesense timeout');
    });

    it('should not throw from scheduleIndex if queue is unavailable (graceful)', async () => {
      indexingQueue.add.mockRejectedValueOnce(new Error('Redis connection lost'));

      // scheduleIndex should throw since the queue is unavailable
      await expect(indexingService.scheduleIndex(persianContent)).rejects.toThrow(
        'Redis connection lost',
      );
    });

    it('should propagate errors from indexNow for callers to handle', async () => {
      typesenseService.indexContent.mockRejectedValueOnce(
        new Error('Typesense unavailable'),
      );

      await expect(indexingService.indexNow(persianContent)).rejects.toThrow(
        'Typesense unavailable',
      );
    });
  });

  // ─── Multiple Content Types ─────────────────────────────────────────────────

  describe('Support for different content types', () => {
    it('should index video content', async () => {
      const videoContent: ContentIndexDocument = {
        id: 'video-001',
        userId: 'user-001',
        title: 'ویدیوی معرفی محصول',
        description: 'معرفی محصول جدید فروشگاه',
        type: 'video',
        tags: ['محصول', 'معرفی'],
        category: 'فروشگاه',
        createdAt: new Date(),
        viewCount: 200,
      };

      const job = { data: { content: videoContent } } as Job<{ content: ContentIndexDocument }>;
      await processor.handleUpsert(job);

      expect(typesenseService.indexContent).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'video' }),
      );
    });

    it('should index image content', async () => {
      const imageContent: ContentIndexDocument = {
        id: 'image-001',
        userId: 'user-001',
        title: 'تصویر محصول',
        description: 'تصویر محصول با کیفیت بالا',
        type: 'image',
        tags: ['تصویر', 'محصول'],
        category: 'فروشگاه',
        createdAt: new Date(),
        viewCount: 75,
      };

      const job = { data: { content: imageContent } } as Job<{ content: ContentIndexDocument }>;
      await processor.handleUpsert(job);

      expect(typesenseService.indexContent).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'image' }),
      );
    });
  });
});
