import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { PushNotificationService } from './push-notification.service';
import { PushSubscription, PushSubscriptionDocument } from './schemas/push-subscription.schema';
import * as webpush from 'web-push';

// Mock web-push
jest.mock('web-push');

describe('PushNotificationService', () => {
  let service: PushNotificationService;
  let model: Model<PushSubscriptionDocument>;

  const mockUserId = new Types.ObjectId().toString();
  const mockSubscription = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/test-endpoint',
    keys: {
      p256dh: 'test-p256dh-key',
      auth: 'test-auth-key',
    },
  };

  const mockSubscriptionDocument = {
    _id: new Types.ObjectId(),
    userId: new Types.ObjectId(mockUserId),
    endpoint: mockSubscription.endpoint,
    keys: mockSubscription.keys,
    active: true,
    userAgent: 'Mozilla/5.0',
    lastUsed: new Date(),
    save: jest.fn().mockResolvedValue(true),
  };

  beforeEach(async () => {
    // Set environment variables for testing
    process.env.VAPID_PUBLIC_KEY = 'test-public-key';
    process.env.VAPID_PRIVATE_KEY = 'test-private-key';
    process.env.VAPID_SUBJECT = 'mailto:test@example.com';

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PushNotificationService,
        {
          provide: getModelToken(PushSubscription.name),
          useValue: {
            findOne: jest.fn(),
            find: jest.fn(),
            create: jest.fn(),
            deleteOne: jest.fn(),
            deleteMany: jest.fn(),
            countDocuments: jest.fn(),
            distinct: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<PushNotificationService>(PushNotificationService);
    model = module.get<Model<PushSubscriptionDocument>>(
      getModelToken(PushSubscription.name)
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getVapidPublicKey', () => {
    it('should return the VAPID public key', () => {
      const publicKey = service.getVapidPublicKey();
      expect(publicKey).toBe('test-public-key');
    });

    it('should throw error if VAPID public key is not configured', () => {
      delete process.env.VAPID_PUBLIC_KEY;
      expect(() => service.getVapidPublicKey()).toThrow('VAPID public key not configured');
    });
  });

  describe('subscribe', () => {
    it('should create a new subscription', async () => {
      jest.spyOn(model, 'findOne').mockResolvedValue(null);
      jest.spyOn(model, 'create').mockResolvedValue(mockSubscriptionDocument as any);

      const result = await service.subscribe(
        mockUserId,
        mockSubscription,
        'Mozilla/5.0'
      );

      expect(model.findOne).toHaveBeenCalledWith({
        userId: expect.any(Types.ObjectId),
        endpoint: mockSubscription.endpoint,
      });
      expect(model.create).toHaveBeenCalledWith({
        userId: expect.any(Types.ObjectId),
        endpoint: mockSubscription.endpoint,
        keys: mockSubscription.keys,
        active: true,
        userAgent: 'Mozilla/5.0',
        lastUsed: expect.any(Date),
      });
      expect(result).toBeDefined();
    });

    it('should update existing subscription', async () => {
      jest.spyOn(model, 'findOne').mockResolvedValue(mockSubscriptionDocument as any);

      const result = await service.subscribe(
        mockUserId,
        mockSubscription,
        'Mozilla/5.0'
      );

      expect(mockSubscriptionDocument.save).toHaveBeenCalled();
      expect(result).toBeDefined();
    });
  });

  describe('unsubscribe', () => {
    it('should delete subscription', async () => {
      jest.spyOn(model, 'deleteOne').mockResolvedValue({ deletedCount: 1 } as any);

      await service.unsubscribe(mockUserId, mockSubscription.endpoint);

      expect(model.deleteOne).toHaveBeenCalledWith({
        userId: expect.any(Types.ObjectId),
        endpoint: mockSubscription.endpoint,
      });
    });
  });

  describe('getUserSubscriptions', () => {
    it('should return active subscriptions for user', async () => {
      jest.spyOn(model, 'find').mockResolvedValue([mockSubscriptionDocument] as any);

      const result = await service.getUserSubscriptions(mockUserId);

      expect(model.find).toHaveBeenCalledWith({
        userId: expect.any(Types.ObjectId),
        active: true,
      });
      expect(result).toHaveLength(1);
    });
  });

  describe('sendToUser', () => {
    it('should send push notification to all user subscriptions', async () => {
      jest.spyOn(model, 'find').mockResolvedValue([mockSubscriptionDocument] as any);
      jest.spyOn(webpush, 'sendNotification').mockResolvedValue({} as any);

      const notification = {
        title: 'Test Notification',
        body: 'Test message',
      };

      const result = await service.sendToUser(mockUserId, notification);

      expect(result.sent).toBe(1);
      expect(result.failed).toBe(0);
      expect(webpush.sendNotification).toHaveBeenCalled();
    });

    it('should handle failed notifications', async () => {
      jest.spyOn(model, 'find').mockResolvedValue([mockSubscriptionDocument] as any);
      jest.spyOn(webpush, 'sendNotification').mockRejectedValue(new Error('Send failed'));

      const notification = {
        title: 'Test Notification',
        body: 'Test message',
      };

      const result = await service.sendToUser(mockUserId, notification);

      expect(result.sent).toBe(0);
      expect(result.failed).toBe(1);
    });

    it('should mark subscription as inactive on 410 error', async () => {
      const error: any = new Error('Gone');
      error.statusCode = 410;

      jest.spyOn(model, 'find').mockResolvedValue([mockSubscriptionDocument] as any);
      jest.spyOn(webpush, 'sendNotification').mockRejectedValue(error);

      const notification = {
        title: 'Test Notification',
        body: 'Test message',
      };

      await service.sendToUser(mockUserId, notification);

      expect(mockSubscriptionDocument.active).toBe(false);
      expect(mockSubscriptionDocument.save).toHaveBeenCalled();
    });

    it('should return zero counts when no subscriptions found', async () => {
      jest.spyOn(model, 'find').mockResolvedValue([]);

      const notification = {
        title: 'Test Notification',
        body: 'Test message',
      };

      const result = await service.sendToUser(mockUserId, notification);

      expect(result.sent).toBe(0);
      expect(result.failed).toBe(0);
    });
  });

  describe('sendToUsers', () => {
    it('should send notifications to multiple users', async () => {
      const userIds = [mockUserId, new Types.ObjectId().toString()];

      jest.spyOn(model, 'find').mockResolvedValue([mockSubscriptionDocument] as any);
      jest.spyOn(webpush, 'sendNotification').mockResolvedValue({} as any);

      const notification = {
        title: 'Test Notification',
        body: 'Test message',
      };

      const result = await service.sendToUsers(userIds, notification);

      expect(result.sent).toBe(2);
      expect(result.failed).toBe(0);
    });
  });

  describe('cleanupInactiveSubscriptions', () => {
    it('should delete inactive subscriptions', async () => {
      jest.spyOn(model, 'deleteMany').mockResolvedValue({ deletedCount: 5 } as any);

      const result = await service.cleanupInactiveSubscriptions(30);

      expect(model.deleteMany).toHaveBeenCalled();
      expect(result).toBe(5);
    });
  });

  describe('getStatistics', () => {
    it('should return subscription statistics', async () => {
      jest.spyOn(model, 'countDocuments')
        .mockResolvedValueOnce(10) // total
        .mockResolvedValueOnce(8)  // active
        .mockResolvedValueOnce(2); // inactive

      jest.spyOn(model, 'distinct').mockResolvedValue([
        new Types.ObjectId(),
        new Types.ObjectId(),
        new Types.ObjectId(),
      ] as any);

      const result = await service.getStatistics();

      expect(result.total).toBe(10);
      expect(result.active).toBe(8);
      expect(result.inactive).toBe(2);
      expect(result.byUser).toBe(3);
    });
  });
});
