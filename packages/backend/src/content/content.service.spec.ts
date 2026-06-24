import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { ContentService } from './content.service';
import { Content, ContentDocument } from '../schemas/content.schema';
import { User, UserDocument } from '../schemas/user.schema';
import { ContentIndexingService } from '../search/content-indexing.service';

describe('ContentService', () => {
  let service: ContentService;
  let contentModel: Model<ContentDocument>;
  let userModel: Model<UserDocument>;
  let contentIndexingService: jest.Mocked<ContentIndexingService>;

  const mockUserId = new Types.ObjectId();
  const mockContentId = new Types.ObjectId();

  const mockUser = {
    _id: mockUserId,
    profile: {
      username: 'testuser',
      displayName: 'Test User',
    },
  };

  const mockContent = {
    _id: mockContentId,
    userId: mockUserId,
    type: 'video',
    title: 'Test Content',
    description: 'Test description',
    source: 'upload',
    media: {
      original: {
        url: 'https://example.com/video.mp4',
        cdnUrl: 'https://cdn.example.com/video.mp4',
        size: 1000000,
      },
      thumbnail: 'https://cdn.example.com/thumb.jpg',
    },
    metadata: {
      resolution: { width: 1920, height: 1080 },
      size: 1000000,
      format: 'mp4',
      duration: 120,
    },
    products: [],
    tags: [],
    status: 'ready',
    visibility: 'public',
    analytics: {
      views: 100,
      uniqueViews: 50,
    },
    createdAt: new Date(),
    save: jest.fn(),
  };

  beforeEach(async () => {
    const mockContentIndexingService = {
      scheduleIndex: jest.fn().mockResolvedValue(undefined),
      scheduleDelete: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ContentService,
        {
          provide: getModelToken(Content.name),
          useValue: {
            find: jest.fn(),
            findById: jest.fn(),
            findOne: jest.fn(),
            countDocuments: jest.fn(),
            updateOne: jest.fn(),
            deleteOne: jest.fn(),
          },
        },
        {
          provide: getModelToken(User.name),
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: ContentIndexingService,
          useValue: mockContentIndexingService,
        },
      ],
    }).compile();

    service = module.get<ContentService>(ContentService);
    contentModel = module.get<Model<ContentDocument>>(getModelToken(Content.name));
    userModel = module.get<Model<UserDocument>>(getModelToken(User.name));
    contentIndexingService = module.get(ContentIndexingService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getContentByUsername', () => {
    it('should fetch content by username with default pagination', async () => {
      const mockContentArray = [mockContent];

      jest.spyOn(userModel, 'findOne').mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      } as any);

      jest.spyOn(contentModel, 'find').mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(mockContentArray),
      } as any);

      jest.spyOn(contentModel, 'countDocuments').mockReturnValue({
        exec: jest.fn().mockResolvedValue(1),
      } as any);

      const result = await service.getContentByUsername('testuser');

      expect(result).toEqual({
        items: mockContentArray,
        total: 1,
        page: 1,
        limit: 20,
        hasMore: false,
      });

      expect(userModel.findOne).toHaveBeenCalledWith({ username: 'testuser' });
    });

    it('should throw NotFoundException if user not found', async () => {
      jest.spyOn(userModel, 'findOne').mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      } as any);

      await expect(service.getContentByUsername('nonexistent')).rejects.toThrow(NotFoundException);
    });

    it('should support custom pagination parameters', async () => {
      const mockContentArray = Array(10).fill(mockContent);

      jest.spyOn(userModel, 'findOne').mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      } as any);

      const mockFind = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(mockContentArray),
      };

      jest.spyOn(contentModel, 'find').mockReturnValue(mockFind as any);

      jest.spyOn(contentModel, 'countDocuments').mockReturnValue({
        exec: jest.fn().mockResolvedValue(30),
      } as any);

      const result = await service.getContentByUsername('testuser', { page: 2, limit: 10 });

      expect(result.page).toBe(2);
      expect(result.limit).toBe(10);
      expect(result.hasMore).toBe(true);
      expect(mockFind.skip).toHaveBeenCalledWith(10); // (page - 1) * limit
      expect(mockFind.limit).toHaveBeenCalledWith(10);
    });

    it('should sort content in reverse chronological order', async () => {
      jest.spyOn(userModel, 'findOne').mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      } as any);

      const mockFind = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([]),
      };

      jest.spyOn(contentModel, 'find').mockReturnValue(mockFind as any);

      jest.spyOn(contentModel, 'countDocuments').mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      } as any);

      await service.getContentByUsername('testuser');

      // Requirement 6.2: Sort by createdAt in descending order
      expect(mockFind.sort).toHaveBeenCalledWith({ createdAt: -1 });
    });

    it('should filter by status and visibility', async () => {
      jest.spyOn(userModel, 'findOne').mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      } as any);

      const mockFind = jest.spyOn(contentModel, 'find').mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([]),
      } as any);

      jest.spyOn(contentModel, 'countDocuments').mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      } as any);

      await service.getContentByUsername('testuser', {
        status: 'ready',
        visibility: 'public',
      });

      expect(mockFind).toHaveBeenCalledWith({
        userId: mockUserId,
        status: 'ready',
        visibility: 'public',
      });
    });
  });

  describe('getContentByUserId', () => {
    it('should fetch content by userId', async () => {
      const mockContentArray = [mockContent];

      jest.spyOn(contentModel, 'find').mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(mockContentArray),
      } as any);

      jest.spyOn(contentModel, 'countDocuments').mockReturnValue({
        exec: jest.fn().mockResolvedValue(1),
      } as any);

      const result = await service.getContentByUserId(mockUserId.toString());

      expect(result.items).toEqual(mockContentArray);
      expect(result.total).toBe(1);
    });

    it('should throw BadRequestException for invalid userId', async () => {
      await expect(service.getContentByUserId('invalid-id')).rejects.toThrow(BadRequestException);
    });

    it('should default to 20 items per page', async () => {
      jest.spyOn(contentModel, 'find').mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([]),
      } as any);

      jest.spyOn(contentModel, 'countDocuments').mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      } as any);

      const result = await service.getContentByUserId(mockUserId.toString());

      // Requirement 6.6: Default 20 items per page
      expect(result.limit).toBe(20);
    });

    it('should enforce maximum limit of 50 items', async () => {
      jest.spyOn(contentModel, 'find').mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([]),
      } as any);

      jest.spyOn(contentModel, 'countDocuments').mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      } as any);

      const result = await service.getContentByUserId(mockUserId.toString(), { limit: 100 });

      expect(result.limit).toBe(50); // Should be capped at 50
    });
  });

  describe('getContentById', () => {
    it('should fetch content by ID', async () => {
      jest.spyOn(contentModel, 'findById').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(mockContent),
      } as any);

      const result = await service.getContentById(mockContentId.toString());

      expect(result).toEqual(mockContent);
      expect(contentModel.findById).toHaveBeenCalledWith(mockContentId.toString());
    });

    it('should throw NotFoundException if content not found', async () => {
      jest.spyOn(contentModel, 'findById').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(null),
      } as any);

      await expect(service.getContentById(mockContentId.toString())).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException for invalid contentId', async () => {
      await expect(service.getContentById('invalid-id')).rejects.toThrow(BadRequestException);
    });
  });

  describe('incrementViews', () => {
    it('should increment view count', async () => {
      const mockUpdateOne = jest.spyOn(contentModel, 'updateOne').mockReturnValue({
        exec: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
      } as any);

      await service.incrementViews(mockContentId.toString());

      expect(mockUpdateOne).toHaveBeenCalledWith(
        { _id: new Types.ObjectId(mockContentId.toString()) },
        {
          $inc: {
            'analytics.views': 1,
          },
        },
      );
    });

    it('should increment both views and uniqueViews when isUnique is true', async () => {
      const mockUpdateOne = jest.spyOn(contentModel, 'updateOne').mockReturnValue({
        exec: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
      } as any);

      await service.incrementViews(mockContentId.toString(), true);

      expect(mockUpdateOne).toHaveBeenCalledWith(
        { _id: new Types.ObjectId(mockContentId.toString()) },
        {
          $inc: {
            'analytics.views': 1,
            'analytics.uniqueViews': 1,
          },
        },
      );
    });

    it('should throw BadRequestException for invalid contentId', async () => {
      await expect(service.incrementViews('invalid-id')).rejects.toThrow(BadRequestException);
    });
  });

  // ─── Search Index Integration Tests ──────────────────────────────────────

  describe('updateContent', () => {
    it('should update content and schedule re-indexing (Requirement 7.8)', async () => {
      const updatedContent = {
        ...mockContent,
        title: 'Updated Title',
        tags: ['تگ جدید'],
        save: jest.fn().mockResolvedValue({ ...mockContent, title: 'Updated Title', tags: ['تگ جدید'] }),
      };

      jest.spyOn(contentModel, 'findById').mockReturnValue({
        exec: jest.fn().mockResolvedValue(updatedContent),
      } as any);

      await service.updateContent(mockContentId.toString(), mockUserId.toString(), {
        title: 'Updated Title',
        tags: ['تگ جدید'],
      });

      expect(updatedContent.save).toHaveBeenCalled();
      expect(contentIndexingService.scheduleIndex).toHaveBeenCalled();
    });

    it('should throw NotFoundException if content not found', async () => {
      jest.spyOn(contentModel, 'findById').mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      } as any);

      await expect(
        service.updateContent(mockContentId.toString(), mockUserId.toString(), { title: 'New' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid contentId', async () => {
      await expect(
        service.updateContent('invalid-id', mockUserId.toString(), { title: 'New' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if user does not own the content', async () => {
      const otherUserId = new Types.ObjectId().toString();

      jest.spyOn(contentModel, 'findById').mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockContent),
      } as any);

      await expect(
        service.updateContent(mockContentId.toString(), otherUserId, { title: 'New' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should update Persian title and tags and re-index (Requirement 7.1)', async () => {
      const persianContent = {
        ...mockContent,
        title: 'عنوان فارسی',
        tags: ['تگ۱', 'تگ۲'],
        save: jest.fn().mockResolvedValue({
          ...mockContent,
          title: 'عنوان فارسی جدید',
          tags: ['تگ جدید'],
        }),
      };

      jest.spyOn(contentModel, 'findById').mockReturnValue({
        exec: jest.fn().mockResolvedValue(persianContent),
      } as any);

      await service.updateContent(mockContentId.toString(), mockUserId.toString(), {
        title: 'عنوان فارسی جدید',
        tags: ['تگ جدید'],
      });

      expect(persianContent.save).toHaveBeenCalled();
      expect(contentIndexingService.scheduleIndex).toHaveBeenCalled();
    });
  });

  describe('deleteContent', () => {
    it('should delete content and schedule index removal (Requirement 7.8)', async () => {
      jest.spyOn(contentModel, 'findById').mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockContent),
      } as any);

      jest.spyOn(contentModel, 'deleteOne').mockReturnValue({
        exec: jest.fn().mockResolvedValue({ deletedCount: 1 }),
      } as any);

      await service.deleteContent(mockContentId.toString(), mockUserId.toString());

      expect(contentModel.deleteOne).toHaveBeenCalledWith({
        _id: new Types.ObjectId(mockContentId.toString()),
      });
      expect(contentIndexingService.scheduleDelete).toHaveBeenCalledWith(
        mockContentId.toString(),
      );
    });

    it('should throw NotFoundException if content not found', async () => {
      jest.spyOn(contentModel, 'findById').mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      } as any);

      await expect(
        service.deleteContent(mockContentId.toString(), mockUserId.toString()),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid contentId', async () => {
      await expect(
        service.deleteContent('invalid-id', mockUserId.toString()),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if user does not own the content', async () => {
      const otherUserId = new Types.ObjectId().toString();

      jest.spyOn(contentModel, 'findById').mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockContent),
      } as any);

      await expect(
        service.deleteContent(mockContentId.toString(), otherUserId),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('indexContent', () => {
    it('should schedule indexing for a content document (Requirement 7.1, 7.8)', async () => {
      await service.indexContent(mockContent as any);

      expect(contentIndexingService.scheduleIndex).toHaveBeenCalledWith(
        expect.objectContaining({
          id: mockContentId.toString(),
          userId: mockUserId.toString(),
          title: 'Test Content',
          description: 'Test description',
          type: 'video',
        }),
      );
    });

    it('should not throw if indexing fails (graceful degradation)', async () => {
      contentIndexingService.scheduleIndex.mockRejectedValueOnce(new Error('Queue unavailable'));

      // Should not throw
      await expect(service.indexContent(mockContent as any)).resolves.toBeUndefined();
    });
  });

  describe('removeContentFromIndex', () => {
    it('should schedule index deletion for a content ID (Requirement 7.8)', async () => {
      await service.removeContentFromIndex(mockContentId.toString());

      expect(contentIndexingService.scheduleDelete).toHaveBeenCalledWith(
        mockContentId.toString(),
      );
    });

    it('should not throw if deletion scheduling fails (graceful degradation)', async () => {
      contentIndexingService.scheduleDelete.mockRejectedValueOnce(new Error('Queue unavailable'));

      // Should not throw
      await expect(
        service.removeContentFromIndex(mockContentId.toString()),
      ).resolves.toBeUndefined();
    });
  });
});
