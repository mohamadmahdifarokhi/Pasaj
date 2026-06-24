import { Test, TestingModule } from '@nestjs/testing';
import { NotificationService } from './notification.service';

/**
 * Notification Service Tests
 *
 * Tests for Task 5.6: Send completion notifications
 *
 * Requirements:
 * - 12.8: Send completion notifications when video processing finishes
 * - 24.3: Send email notification when bulk import completes
 */
describe('NotificationService', () => {
  let service: NotificationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [NotificationService],
    }).compile();

    service = module.get<NotificationService>(NotificationService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('Video Processing Notifications', () => {
    it('should send video processing complete notification', async () => {
      // Requirement 12.8: Send completion notifications
      const userId = 'user-123';
      const contentId = 'content-123';
      const contentTitle = 'My Awesome Video';
      const processingTime = 5000;

      await expect(
        service.notifyVideoProcessingComplete(userId, contentId, contentTitle, processingTime),
      ).resolves.not.toThrow();
    });

    it('should send video processing failed notification', async () => {
      // Requirement 12.8: Send completion notifications (including failures)
      const userId = 'user-123';
      const contentId = 'content-123';
      const contentTitle = 'My Awesome Video';
      const error = 'FFmpeg encoding failed';

      await expect(
        service.notifyVideoProcessingFailed(userId, contentId, contentTitle, error),
      ).resolves.not.toThrow();
    });

    it('should include processing time in completion notification', async () => {
      // Requirement 12.8: Include processing metrics
      const userId = 'user-123';
      const contentId = 'content-123';
      const contentTitle = 'My Awesome Video';
      const processingTime = 12345;

      // Spy on sendNotification to verify data
      const sendNotificationSpy = jest.spyOn(service, 'sendNotification');

      await service.notifyVideoProcessingComplete(userId, contentId, contentTitle, processingTime);

      expect(sendNotificationSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          userId,
          type: 'video_processing_complete',
          data: expect.objectContaining({
            contentId,
            contentTitle,
            processingTime,
          }),
        }),
      );
    });

    it('should include error details in failure notification', async () => {
      // Requirement 12.8: Include error information
      const userId = 'user-123';
      const contentId = 'content-123';
      const contentTitle = 'My Awesome Video';
      const error = 'FFmpeg encoding failed: Invalid codec';

      const sendNotificationSpy = jest.spyOn(service, 'sendNotification');

      await service.notifyVideoProcessingFailed(userId, contentId, contentTitle, error);

      expect(sendNotificationSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          userId,
          type: 'video_processing_failed',
          data: expect.objectContaining({
            contentId,
            contentTitle,
            error,
          }),
        }),
      );
    });
  });

  describe('Bulk Import Notifications', () => {
    it('should send import complete notification', async () => {
      // Requirement 24.3: Send email notification when bulk import completes
      const userId = 'user-123';
      const importJobId = 'import-123';
      const itemsImported = 50;
      const itemsFailed = 2;

      await expect(
        service.notifyImportComplete(userId, importJobId, itemsImported, itemsFailed),
      ).resolves.not.toThrow();
    });

    it('should include import statistics in notification', async () => {
      // Requirement 24.3: Include import details
      const userId = 'user-123';
      const importJobId = 'import-123';
      const itemsImported = 50;
      const itemsFailed = 2;

      const sendNotificationSpy = jest.spyOn(service, 'sendNotification');

      await service.notifyImportComplete(userId, importJobId, itemsImported, itemsFailed);

      expect(sendNotificationSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          userId,
          type: 'import_complete',
          data: expect.objectContaining({
            importJobId,
            itemsImported,
            itemsFailed,
          }),
        }),
      );
    });
  });

  describe('Storage Notifications', () => {
    it('should send storage warning notification', async () => {
      // Requirement 24.4: Send email notification when Storage_Quota reaches 80%
      const userId = 'user-123';
      const usagePercent = 85.5;
      const usedGB = 42.75;
      const totalGB = 50;

      await expect(
        service.notifyStorageWarning(userId, usagePercent, usedGB, totalGB),
      ).resolves.not.toThrow();
    });

    it('should include storage details in warning notification', async () => {
      // Requirement 24.4: Include storage usage details
      const userId = 'user-123';
      const usagePercent = 85.5;
      const usedGB = 42.75;
      const totalGB = 50;

      const sendNotificationSpy = jest.spyOn(service, 'sendNotification');

      await service.notifyStorageWarning(userId, usagePercent, usedGB, totalGB);

      expect(sendNotificationSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          userId,
          type: 'storage_warning',
          data: expect.objectContaining({
            usagePercent,
            usedGB,
            totalGB,
          }),
        }),
      );
    });
  });

  describe('Notification Payload', () => {
    it('should send notification with correct structure', async () => {
      // Verify notification payload structure
      const payload = {
        userId: 'user-123',
        type: 'video_processing_complete' as const,
        title: 'Test Notification',
        message: 'Test message',
        data: { key: 'value' },
      };

      await expect(service.sendNotification(payload)).resolves.not.toThrow();
    });

    it('should handle notifications without data field', async () => {
      // Verify optional data field
      const payload = {
        userId: 'user-123',
        type: 'video_processing_complete' as const,
        title: 'Test Notification',
        message: 'Test message',
      };

      await expect(service.sendNotification(payload)).resolves.not.toThrow();
    });

    it('should include timestamp in notification data', async () => {
      // Verify timestamp is included
      const userId = 'user-123';
      const contentId = 'content-123';
      const contentTitle = 'My Video';
      const processingTime = 5000;

      const sendNotificationSpy = jest.spyOn(service, 'sendNotification');

      await service.notifyVideoProcessingComplete(userId, contentId, contentTitle, processingTime);

      expect(sendNotificationSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            timestamp: expect.any(String),
          }),
        }),
      );
    });
  });

  describe('Notification Types', () => {
    it('should support video_processing_complete type', async () => {
      const sendNotificationSpy = jest.spyOn(service, 'sendNotification');

      await service.notifyVideoProcessingComplete('user-123', 'content-123', 'Video', 5000);

      expect(sendNotificationSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'video_processing_complete',
        }),
      );
    });

    it('should support video_processing_failed type', async () => {
      const sendNotificationSpy = jest.spyOn(service, 'sendNotification');

      await service.notifyVideoProcessingFailed('user-123', 'content-123', 'Video', 'Error');

      expect(sendNotificationSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'video_processing_failed',
        }),
      );
    });

    it('should support import_complete type', async () => {
      const sendNotificationSpy = jest.spyOn(service, 'sendNotification');

      await service.notifyImportComplete('user-123', 'import-123', 50, 2);

      expect(sendNotificationSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'import_complete',
        }),
      );
    });

    it('should support storage_warning type', async () => {
      const sendNotificationSpy = jest.spyOn(service, 'sendNotification');

      await service.notifyStorageWarning('user-123', 85, 42.5, 50);

      expect(sendNotificationSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'storage_warning',
        }),
      );
    });
  });
});
