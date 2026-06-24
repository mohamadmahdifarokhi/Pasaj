import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bull';
import { Queue } from 'bull';
import { ContentIndexingService, ContentIndexDocument } from './content-indexing.service';
import { TypesenseService } from './typesense.service';

describe('ContentIndexingService', () => {
  let service: ContentIndexingService;
  let typesenseService: jest.Mocked<TypesenseService>;
  let indexingQueue: jest.Mocked<Queue>;

  const mockContent: ContentIndexDocument = {
    id: 'content-123',
    userId: 'user-456',
    title: 'عنوان محتوا',
    description: 'توضیحات محتوا',
    type: 'video',
    tags: ['تگ۱', 'تگ۲'],
    category: 'دسته‌بندی',
    createdAt: new Date('2024-01-01'),
    viewCount: 100,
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

    service = module.get<ContentIndexingService>(ContentIndexingService);
    typesenseService = module.get(TypesenseService);
    indexingQueue = module.get(getQueueToken('content-indexing'));
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─── scheduleIndex ──────────────────────────────────────────────────────────

  describe('scheduleIndex', () => {
    it('should enqueue an upsert job with the content document', async () => {
      await service.scheduleIndex(mockContent);

      expect(indexingQueue.add).toHaveBeenCalledWith(
        'upsert',
        { content: mockContent },
        expect.objectContaining({
          attempts: 3,
          removeOnComplete: true,
        }),
      );
    });

    it('should enqueue with exponential backoff retry config', async () => {
      await service.scheduleIndex(mockContent);

      expect(indexingQueue.add).toHaveBeenCalledWith(
        'upsert',
        expect.any(Object),
        expect.objectContaining({
          backoff: { type: 'exponential', delay: 2000 },
        }),
      );
    });

    it('should support content with Persian title and tags', async () => {
      const persianContent: ContentIndexDocument = {
        id: 'content-fa-1',
        userId: 'user-1',
        title: 'ویدیوی آموزشی فارسی',
        description: 'این یک ویدیوی آموزشی است',
        type: 'video',
        tags: ['آموزش', 'فارسی', 'برنامه‌نویسی'],
        category: 'آموزش',
        createdAt: new Date(),
        viewCount: 0,
      };

      await service.scheduleIndex(persianContent);

      expect(indexingQueue.add).toHaveBeenCalledWith(
        'upsert',
        { content: persianContent },
        expect.any(Object),
      );
    });

    it('should support content without optional fields', async () => {
      const minimalContent: ContentIndexDocument = {
        id: 'content-min',
        userId: 'user-1',
        title: 'Minimal Content',
        type: 'image',
        createdAt: new Date(),
        viewCount: 0,
      };

      await service.scheduleIndex(minimalContent);

      expect(indexingQueue.add).toHaveBeenCalledWith(
        'upsert',
        { content: minimalContent },
        expect.any(Object),
      );
    });
  });

  // ─── scheduleDelete ─────────────────────────────────────────────────────────

  describe('scheduleDelete', () => {
    it('should enqueue a delete job with the content ID', async () => {
      await service.scheduleDelete('content-123');

      expect(indexingQueue.add).toHaveBeenCalledWith(
        'delete',
        { contentId: 'content-123' },
        expect.objectContaining({
          attempts: 3,
          removeOnComplete: true,
        }),
      );
    });

    it('should enqueue with exponential backoff retry config', async () => {
      await service.scheduleDelete('content-456');

      expect(indexingQueue.add).toHaveBeenCalledWith(
        'delete',
        expect.any(Object),
        expect.objectContaining({
          backoff: { type: 'exponential', delay: 2000 },
        }),
      );
    });
  });

  // ─── indexNow ───────────────────────────────────────────────────────────────

  describe('indexNow', () => {
    it('should call TypesenseService.indexContent with the content document', async () => {
      await service.indexNow(mockContent);

      expect(typesenseService.indexContent).toHaveBeenCalledWith({
        id: mockContent.id,
        userId: mockContent.userId,
        title: mockContent.title,
        description: mockContent.description,
        type: mockContent.type,
        tags: mockContent.tags,
        category: mockContent.category,
        createdAt: mockContent.createdAt,
        viewCount: mockContent.viewCount,
      });
    });

    it('should propagate errors from TypesenseService', async () => {
      typesenseService.indexContent.mockRejectedValueOnce(new Error('Typesense unavailable'));

      await expect(service.indexNow(mockContent)).rejects.toThrow('Typesense unavailable');
    });

    it('should index content with Persian text fields', async () => {
      const persianContent: ContentIndexDocument = {
        id: 'content-fa-2',
        userId: 'user-2',
        title: 'محصول جدید',
        description: 'توضیحات محصول به فارسی',
        type: 'image',
        tags: ['محصول', 'جدید'],
        createdAt: new Date(),
        viewCount: 50,
      };

      await service.indexNow(persianContent);

      expect(typesenseService.indexContent).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'content-fa-2',
          title: 'محصول جدید',
          description: 'توضیحات محصول به فارسی',
          tags: ['محصول', 'جدید'],
        }),
      );
    });
  });

  // ─── deleteNow ──────────────────────────────────────────────────────────────

  describe('deleteNow', () => {
    it('should call TypesenseService.deleteContent with the content ID', async () => {
      await service.deleteNow('content-123');

      expect(typesenseService.deleteContent).toHaveBeenCalledWith('content-123');
    });

    it('should propagate errors from TypesenseService', async () => {
      typesenseService.deleteContent.mockRejectedValueOnce(new Error('Delete failed'));

      await expect(service.deleteNow('content-123')).rejects.toThrow('Delete failed');
    });
  });
});
