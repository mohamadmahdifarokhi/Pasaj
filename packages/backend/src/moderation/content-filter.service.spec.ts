/**
 * Task 19.5 – Automated Content Filtering
 * Tests: ContentFilterService keyword detection and auto-flagging
 * Requirements: 21.9
 */

import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { ContentFilterService } from './content-filter.service';
import { Content } from '../schemas/content.schema';
import { ModerationRecord } from '../schemas/moderation.schema';

const mockContent = (overrides: any = {}) => ({
  _id: new Types.ObjectId(),
  userId: new Types.ObjectId(),
  title: 'عنوان سالم',
  description: 'توضیحات سالم',
  caption: undefined,
  type: 'video',
  ...overrides,
});

const mockModeration = () => ({
  flagCount: 0,
  isHidden: false,
  auditLog: [],
  save: jest.fn().mockResolvedValue(undefined),
});

describe('ContentFilterService (19.5)', () => {
  let service: ContentFilterService;
  let contentModel: any;
  let moderationModel: any;

  beforeEach(async () => {
    const moderationDoc = mockModeration();

    contentModel = {
      findById: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(mockContent()) }),
      updateOne: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue({}) }),
    };

    moderationModel = jest.fn().mockReturnValue(moderationDoc);
    moderationModel.findOne = jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ContentFilterService,
        { provide: getModelToken(Content.name), useValue: contentModel },
        { provide: getModelToken(ModerationRecord.name), useValue: moderationModel },
      ],
    }).compile();

    service = module.get<ContentFilterService>(ContentFilterService);
  });

  describe('checkText', () => {
    it('should detect prohibited keywords in text', () => {
      const result = service.checkText('این کلاهبرداری است');
      expect(result.flagged).toBe(true);
      expect(result.matchedKeywords).toContain('کلاهبرداری');
    });

    it('should return flagged=false for clean text', () => {
      const result = service.checkText('محصول با کیفیت عالی');
      expect(result.flagged).toBe(false);
      expect(result.matchedKeywords).toHaveLength(0);
    });

    it('should be case-insensitive for ASCII portions', () => {
      service.addKeyword('spam');
      const result = service.checkText('This is SPAM content');
      expect(result.flagged).toBe(true);
    });
  });

  describe('addKeyword / removeKeyword / getKeywords', () => {
    it('should add a keyword to the list', () => {
      service.addKeyword('تست-ممنوع');
      expect(service.getKeywords()).toContain('تست-ممنوع');
    });

    it('should remove a keyword from the list', () => {
      service.addKeyword('حذف-شو');
      service.removeKeyword('حذف-شو');
      expect(service.getKeywords()).not.toContain('حذف-شو');
    });

    it('should return sorted keyword list', () => {
      const keywords = service.getKeywords();
      const sorted = [...keywords].sort();
      expect(keywords).toEqual(sorted);
    });
  });

  describe('scanContent', () => {
    it('should return flagged=false for content without prohibited terms', async () => {
      contentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockContent({ title: 'عنوان سالم' })),
      });

      const result = await service.scanContent('507f1f77bcf86cd799439011');
      expect(result.flagged).toBe(false);
    });

    it('should flag content containing prohibited terms', async () => {
      contentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockContent({ title: 'کلاهبرداری آنلاین' })),
      });

      const result = await service.scanContent('507f1f77bcf86cd799439011');
      expect(result.flagged).toBe(true);
      expect(result.matchedKeywords.length).toBeGreaterThan(0);
    });

    it('should return flagged=false when content not found', async () => {
      contentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      const result = await service.scanContent('507f1f77bcf86cd799439011');
      expect(result.flagged).toBe(false);
    });

    it('should scan title, description, and caption', async () => {
      contentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(
          mockContent({ title: 'سالم', description: 'سالم', caption: 'تقلب در فروش' }),
        ),
      });

      const result = await service.scanContent('507f1f77bcf86cd799439011');
      expect(result.flagged).toBe(true);
      expect(result.matchedKeywords).toContain('تقلب');
    });
  });
});
