import { Test, TestingModule } from '@nestjs/testing';
import { Job } from 'bull';
import { ContentIndexingProcessor } from './content-indexing.processor';
import { TypesenseService } from './typesense.service';
import { ContentIndexDocument } from './content-indexing.service';

describe('ContentIndexingProcessor', () => {
  let processor: ContentIndexingProcessor;
  let typesenseService: jest.Mocked<TypesenseService>;

  const mockContent: ContentIndexDocument = {
    id: 'content-123',
    userId: 'user-456',
    title: 'عنوان محتوا',
    description: 'توضیحات محتوا',
    type: 'video',
    tags: ['تگ۱', 'تگ۲'],
    category: 'دسته‌بندی',
    createdAt: new Date('2024-01-01T00:00:00.000Z'),
    viewCount: 100,
  };

  beforeEach(async () => {
    const mockTypesenseService = {
      indexContent: jest.fn().mockResolvedValue(undefined),
      deleteContent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ContentIndexingProcessor,
        {
          provide: TypesenseService,
          useValue: mockTypesenseService,
        },
      ],
    }).compile();

    processor = module.get<ContentIndexingProcessor>(ContentIndexingProcessor);
    typesenseService = module.get(TypesenseService);
  });

  it('should be defined', () => {
    expect(processor).toBeDefined();
  });

  // ─── handleUpsert ───────────────────────────────────────────────────────────

  describe('handleUpsert', () => {
    it('should call TypesenseService.indexContent with the content document', async () => {
      const job = { data: { content: mockContent } } as Job<{ content: ContentIndexDocument }>;

      await processor.handleUpsert(job);

      expect(typesenseService.indexContent).toHaveBeenCalledWith(
        expect.objectContaining({
          id: mockContent.id,
          userId: mockContent.userId,
          title: mockContent.title,
          description: mockContent.description,
          type: mockContent.type,
          tags: mockContent.tags,
          category: mockContent.category,
          viewCount: mockContent.viewCount,
        }),
      );
    });

    it('should deserialise createdAt from JSON string to Date', async () => {
      // When jobs are serialised to Redis and back, Date becomes a string
      const contentWithStringDate = {
        ...mockContent,
        createdAt: '2024-01-01T00:00:00.000Z' as unknown as Date,
      };
      const job = {
        data: { content: contentWithStringDate },
      } as Job<{ content: ContentIndexDocument }>;

      await processor.handleUpsert(job);

      const callArg = typesenseService.indexContent.mock.calls[0][0];
      expect(callArg.createdAt).toBeInstanceOf(Date);
    });

    it('should propagate errors from TypesenseService', async () => {
      typesenseService.indexContent.mockRejectedValueOnce(new Error('Typesense error'));

      const job = { data: { content: mockContent } } as Job<{ content: ContentIndexDocument }>;

      await expect(processor.handleUpsert(job)).rejects.toThrow('Typesense error');
    });
  });

  // ─── handleDelete ───────────────────────────────────────────────────────────

  describe('handleDelete', () => {
    it('should call TypesenseService.deleteContent with the content ID', async () => {
      const job = { data: { contentId: 'content-123' } } as Job<{ contentId: string }>;

      await processor.handleDelete(job);

      expect(typesenseService.deleteContent).toHaveBeenCalledWith('content-123');
    });

    it('should propagate errors from TypesenseService', async () => {
      typesenseService.deleteContent.mockRejectedValueOnce(new Error('Delete error'));

      const job = { data: { contentId: 'content-123' } } as Job<{ contentId: string }>;

      await expect(processor.handleDelete(job)).rejects.toThrow('Delete error');
    });
  });
});
