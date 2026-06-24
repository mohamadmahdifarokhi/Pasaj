import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { Types } from 'mongoose';
import { ModerationService } from './moderation.service';
import { ModerationRecord, ModerationStatus, ModerationAction } from '../schemas/moderation.schema';
import { Content } from '../schemas/content.schema';
import { User } from '../schemas/user.schema';
import { EmailService } from '../email/email.service';

/**
 * Unit tests for ModerationService
 *
 * Requirements: 21.1, 21.2, 21.3, 21.4, 21.5, 21.6, 21.7
 */
describe('ModerationService', () => {
  let service: ModerationService;

  const mockContentId = new Types.ObjectId().toString();
  const mockOwnerId = new Types.ObjectId().toString();
  const mockAdminId = new Types.ObjectId().toString();
  const mockRecordId = new Types.ObjectId().toString();

  // ─── Mock factories ────────────────────────────────────────────────────────

  const makeMockContent = (overrides: Partial<any> = {}) => ({
    _id: new Types.ObjectId(mockContentId),
    userId: new Types.ObjectId(mockOwnerId),
    title: 'تست محتوا',
    type: 'image',
    visibility: 'public',
    status: 'ready',
    ...overrides,
  });

  const makeMockRecord = (overrides: Partial<any> = {}) => {
    const record: any = {
      _id: new Types.ObjectId(mockRecordId),
      contentId: new Types.ObjectId(mockContentId),
      contentOwnerId: new Types.ObjectId(mockOwnerId),
      status: ModerationStatus.PENDING,
      flagCount: 0,
      isHidden: false,
      auditLog: [],
      ownerNotified: false,
      save: jest.fn().mockResolvedValue(undefined),
      ...overrides,
    };
    // Make save return the record itself
    record.save = jest.fn().mockResolvedValue(record);
    return record;
  };

  // ─── Mock models ──────────────────────────────────────────────────────────

  const mockModerationModel: any = {
    findOne: jest.fn(),
    findById: jest.fn(),
    find: jest.fn(),
    countDocuments: jest.fn(),
    create: jest.fn(),
  };

  const mockContentModel: any = {
    findById: jest.fn(),
    updateOne: jest.fn(),
  };

  const mockUserModel: any = {
    findById: jest.fn(),
  };

  const mockEmailService: any = {
    sendContentRemovedEmail: jest.fn().mockResolvedValue({ accepted: true, messageId: 'test-msg-id' }),
  };

  // Constructor mock for new this.moderationModel(...)
  function MockModerationModelConstructor(data: any) {
    const instance: any = {
      ...data,
    };
    // save() returns the same instance (with any mutations applied)
    instance.save = jest.fn().mockImplementation(() => Promise.resolve(instance));
    return instance;
  }
  Object.assign(MockModerationModelConstructor, mockModerationModel);

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ModerationService,
        {
          provide: getModelToken(ModerationRecord.name),
          useValue: MockModerationModelConstructor,
        },
        {
          provide: getModelToken(Content.name),
          useValue: mockContentModel,
        },
        {
          provide: getModelToken(User.name),
          useValue: mockUserModel,
        },
        {
          provide: EmailService,
          useValue: mockEmailService,
        },
      ],
    }).compile();

    service = module.get<ModerationService>(ModerationService);

    // Reset all mocks
    jest.clearAllMocks();
  });

  // ─── flagContent ──────────────────────────────────────────────────────────

  describe('flagContent', () => {
    it('should throw BadRequestException for invalid contentId', async () => {
      await expect(service.flagContent('invalid-id', { reason: 'test' })).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw NotFoundException when content does not exist', async () => {
      mockContentModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });
      mockModerationModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });

      await expect(
        service.flagContent(mockContentId, { reason: 'محتوای نامناسب' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should create a new moderation record when none exists', async () => {
      const mockContent = makeMockContent();
      mockContentModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(mockContent) });
      mockModerationModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });

      const result = await service.flagContent(mockContentId, { reason: 'محتوای نامناسب' });

      expect(result.flagCount).toBe(1);
      expect(result.auditLog).toHaveLength(1);
      expect(result.auditLog[0].action).toBe(ModerationAction.FLAG);
      expect(result.auditLog[0].performedByRole).toBe('visitor');
    });

    it('should increment flagCount on existing record', async () => {
      const mockContent = makeMockContent();
      const existingRecord = makeMockRecord({ flagCount: 1 });

      mockContentModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(mockContent) });
      mockModerationModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(existingRecord),
      });

      const result = await service.flagContent(mockContentId, { reason: 'محتوای نامناسب' });

      expect(result.flagCount).toBe(2);
    });

    it('should auto-hide content when flagCount reaches threshold (3)', async () => {
      // Requirement 21.7: Auto-hide content flagged 3 times
      const mockContent = makeMockContent();
      const existingRecord = makeMockRecord({ flagCount: 2, isHidden: false });

      mockContentModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(mockContent) });
      mockModerationModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(existingRecord),
      });
      mockContentModel.updateOne.mockReturnValue({ exec: jest.fn().mockResolvedValue({}) });

      const result = await service.flagContent(mockContentId, { reason: 'محتوای نامناسب' });

      expect(result.flagCount).toBe(3);
      expect(result.isHidden).toBe(true);
      // Should have called updateOne to hide the content
      expect(mockContentModel.updateOne).toHaveBeenCalledWith(
        { _id: new Types.ObjectId(mockContentId) },
        { visibility: 'unlisted' },
      );
    });

    it('should not auto-hide content already hidden', async () => {
      const mockContent = makeMockContent();
      const existingRecord = makeMockRecord({ flagCount: 5, isHidden: true });

      mockContentModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(mockContent) });
      mockModerationModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(existingRecord),
      });

      await service.flagContent(mockContentId, { reason: 'محتوای نامناسب' });

      // updateOne should NOT be called since already hidden
      expect(mockContentModel.updateOne).not.toHaveBeenCalled();
    });
  });

  // ─── listFlaggedContent ───────────────────────────────────────────────────

  describe('listFlaggedContent', () => {
    it('should return paginated results with default pending status', async () => {
      const mockRecords = [makeMockRecord(), makeMockRecord()];
      const mockQuery = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(mockRecords),
      };

      mockModerationModel.find.mockReturnValue(mockQuery);
      mockModerationModel.countDocuments.mockReturnValue({ exec: jest.fn().mockResolvedValue(2) });

      const result = await service.listFlaggedContent();

      expect(result.items).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(result.hasMore).toBe(false);
    });

    it('should apply status filter when provided', async () => {
      const mockQuery = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([]),
      };

      mockModerationModel.find.mockReturnValue(mockQuery);
      mockModerationModel.countDocuments.mockReturnValue({ exec: jest.fn().mockResolvedValue(0) });

      await service.listFlaggedContent({ status: ModerationStatus.APPEALED });

      expect(mockModerationModel.find).toHaveBeenCalledWith(
        expect.objectContaining({ status: ModerationStatus.APPEALED }),
      );
    });
  });

  // ─── moderateContent ──────────────────────────────────────────────────────

  describe('moderateContent', () => {
    it('should throw BadRequestException for invalid recordId', async () => {
      await expect(
        service.moderateContent('invalid-id', mockAdminId, { action: 'approve' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when record does not exist', async () => {
      mockModerationModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });

      await expect(
        service.moderateContent(mockRecordId, mockAdminId, { action: 'approve' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when content already moderated', async () => {
      const record = makeMockRecord({ status: ModerationStatus.REMOVED });
      mockModerationModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(record) });

      await expect(
        service.moderateContent(mockRecordId, mockAdminId, { action: 'approve' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should approve content and restore visibility', async () => {
      // Requirement 21.2: Allow platform administrators to remove Content_Items
      const record = makeMockRecord({ status: ModerationStatus.PENDING, isHidden: true });
      mockModerationModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(record) });
      mockContentModel.updateOne.mockReturnValue({ exec: jest.fn().mockResolvedValue({}) });

      const result = await service.moderateContent(mockRecordId, mockAdminId, {
        action: 'approve',
        notes: 'محتوا مناسب است',
      });

      expect(result.status).toBe(ModerationStatus.APPROVED);
      expect(result.isHidden).toBe(false);
      expect(result.auditLog).toContainEqual(
        expect.objectContaining({ action: ModerationAction.APPROVE }),
      );
      expect(mockContentModel.updateOne).toHaveBeenCalledWith(
        { _id: record.contentId },
        { visibility: 'public' },
      );
    });

    it('should remove content and set visibility to private', async () => {
      // Requirement 21.2: Allow platform administrators to remove Content_Items
      const record = makeMockRecord({ status: ModerationStatus.PENDING });
      mockModerationModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(record) });
      mockContentModel.updateOne.mockReturnValue({ exec: jest.fn().mockResolvedValue({}) });
      mockUserModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue({ email: 'owner@test.com' }) });
      mockContentModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue({ title: 'تست محتوا' }) });

      const result = await service.moderateContent(mockRecordId, mockAdminId, {
        action: 'remove',
        reason: 'محتوای مغایر با قوانین',
      });

      expect(result.status).toBe(ModerationStatus.REMOVED);
      expect(result.isHidden).toBe(true);
      expect(result.removalReason).toBe('محتوای مغایر با قوانین');
      expect(result.auditLog).toContainEqual(
        expect.objectContaining({ action: ModerationAction.REMOVE }),
      );
    });

    it('should send notification email to store owner when content is removed', async () => {
      // Requirement 21.3: Notify Store_Owner within 1 hour when content is removed
      const record = makeMockRecord({ status: ModerationStatus.PENDING });
      mockModerationModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(record) });
      mockContentModel.updateOne.mockReturnValue({ exec: jest.fn().mockResolvedValue({}) });
      mockUserModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue({ email: 'owner@test.com' }) });
      mockContentModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue({ title: 'ویدیوی تست' }) });

      await service.moderateContent(mockRecordId, mockAdminId, {
        action: 'remove',
        reason: 'نقض قوانین',
      });

      expect(mockEmailService.sendContentRemovedEmail).toHaveBeenCalledWith(
        'owner@test.com',
        'ویدیوی تست',
        'نقض قوانین',
      );
    });

    it('should set ownerNotified flag when notification is sent successfully', async () => {
      // Requirement 21.3: Notify Store_Owner within 1 hour
      const record = makeMockRecord({ status: ModerationStatus.PENDING });
      mockModerationModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(record) });
      mockContentModel.updateOne.mockReturnValue({ exec: jest.fn().mockResolvedValue({}) });
      mockUserModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue({ email: 'owner@test.com' }) });
      mockContentModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue({ title: 'تست' }) });
      mockEmailService.sendContentRemovedEmail.mockResolvedValue({ accepted: true });

      const result = await service.moderateContent(mockRecordId, mockAdminId, {
        action: 'remove',
        reason: 'نقض قوانین',
      });

      expect(result.ownerNotified).toBe(true);
    });

    it('should not throw when notification fails', async () => {
      // Notification failure should not block the moderation action
      const record = makeMockRecord({ status: ModerationStatus.PENDING });
      mockModerationModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(record) });
      mockContentModel.updateOne.mockReturnValue({ exec: jest.fn().mockResolvedValue({}) });
      mockUserModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue({ email: 'owner@test.com' }) });
      mockContentModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue({ title: 'تست' }) });
      mockEmailService.sendContentRemovedEmail.mockRejectedValue(new Error('SMTP error'));

      // Should not throw
      await expect(
        service.moderateContent(mockRecordId, mockAdminId, {
          action: 'remove',
          reason: 'نقض قوانین',
        }),
      ).resolves.toBeDefined();
    });

    it('should not send notification when content is approved', async () => {
      const record = makeMockRecord({ status: ModerationStatus.PENDING });
      mockModerationModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(record) });
      mockContentModel.updateOne.mockReturnValue({ exec: jest.fn().mockResolvedValue({}) });

      await service.moderateContent(mockRecordId, mockAdminId, {
        action: 'approve',
      });

      expect(mockEmailService.sendContentRemovedEmail).not.toHaveBeenCalled();
    });

    it('should record admin ID in audit log', async () => {
      // Requirement 21.4: Maintain audit log of all moderation actions
      const record = makeMockRecord({ status: ModerationStatus.PENDING });
      mockModerationModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(record) });
      mockContentModel.updateOne.mockReturnValue({ exec: jest.fn().mockResolvedValue({}) });

      const result = await service.moderateContent(mockRecordId, mockAdminId, {
        action: 'approve',
      });

      const lastLog = result.auditLog[result.auditLog.length - 1];
      expect(lastLog.performedByRole).toBe('admin');
      expect(lastLog.performedBy?.toString()).toBe(mockAdminId);
    });
  });

  // ─── submitAppeal ─────────────────────────────────────────────────────────

  describe('submitAppeal', () => {
    it('should throw NotFoundException when record does not exist', async () => {
      mockModerationModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });

      await expect(
        service.submitAppeal(mockContentId, mockOwnerId, { appealText: 'تجدیدنظر' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when content is not removed', async () => {
      const record = makeMockRecord({ status: ModerationStatus.PENDING });
      mockModerationModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(record) });

      await expect(
        service.submitAppeal(mockContentId, mockOwnerId, { appealText: 'تجدیدنظر' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should set status to APPEALED and store appeal text', async () => {
      // Requirement 21.5: Allow Store_Owners to appeal content removal decisions
      const record = makeMockRecord({ status: ModerationStatus.REMOVED });
      mockModerationModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(record) });

      const result = await service.submitAppeal(mockContentId, mockOwnerId, {
        appealText: 'این محتوا مناسب است',
      });

      expect(result.status).toBe(ModerationStatus.APPEALED);
      expect(result.appealText).toBe('این محتوا مناسب است');
      expect(result.appealedAt).toBeDefined();
    });
  });

  // ─── resolveAppeal ────────────────────────────────────────────────────────

  describe('resolveAppeal', () => {
    it('should throw BadRequestException when record is not in APPEALED status', async () => {
      const record = makeMockRecord({ status: ModerationStatus.PENDING });
      mockModerationModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(record) });

      await expect(
        service.resolveAppeal(mockRecordId, mockAdminId, true),
      ).rejects.toThrow(BadRequestException);
    });

    it('should restore content when appeal is approved', async () => {
      const record = makeMockRecord({ status: ModerationStatus.APPEALED });
      mockModerationModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(record) });
      mockContentModel.updateOne.mockReturnValue({ exec: jest.fn().mockResolvedValue({}) });

      const result = await service.resolveAppeal(mockRecordId, mockAdminId, true, 'تجدیدنظر تأیید شد');

      expect(result.status).toBe(ModerationStatus.APPROVED);
      expect(result.isHidden).toBe(false);
      expect(mockContentModel.updateOne).toHaveBeenCalledWith(
        { _id: record.contentId },
        { visibility: 'public', status: 'ready', errorMessage: undefined },
      );
    });

    it('should keep content removed when appeal is rejected', async () => {
      const record = makeMockRecord({ status: ModerationStatus.APPEALED });
      mockModerationModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(record) });

      const result = await service.resolveAppeal(mockRecordId, mockAdminId, false);

      expect(result.status).toBe(ModerationStatus.REMOVED);
      expect(mockContentModel.updateOne).not.toHaveBeenCalled();
    });
  });

  // ─── getModerationStats ───────────────────────────────────────────────────

  describe('getModerationStats', () => {
    it('should return correct stats', async () => {
      mockModerationModel.countDocuments
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(5) })  // pending
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(2) })  // appealed
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(3) })  // removedLast24h
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(7) })  // approvedLast24h
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(1) }); // autoHidden

      const stats = await service.getModerationStats();

      expect(stats.pending).toBe(5);
      expect(stats.appealed).toBe(2);
      expect(stats.removedLast24h).toBe(3);
      expect(stats.approvedLast24h).toBe(7);
      expect(stats.autoHidden).toBe(1);
    });
  });
});
