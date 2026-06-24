import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { getQueueToken } from '@nestjs/bull';
import { Model } from 'mongoose';
import { VerificationService } from './verification.service';
import { VerificationRequest, VerificationMethod, VerificationStatus } from '../schemas/verification-request.schema';
import { User } from '../schemas/user.schema';
import { InstagramScraperService } from './instagram-scraper.service';
import { CDNService } from '../cdn/cdn.service';
import { EmailService as CoreEmailService } from '../email/email.service';

describe('VerificationService', () => {
  let service: VerificationService;
  let verificationRequestModel: Model<VerificationRequest>;
  let userModel: Model<User>;

  const mockVerificationRequestModel = {
    findOne: jest.fn().mockReturnValue({
      exec: jest.fn().mockResolvedValue(null),
    }),
    findById: jest.fn().mockReturnValue({
      exec: jest.fn().mockResolvedValue(null),
    }),
    prototype: {
      save: jest.fn(),
    },
  };

  const mockUserModel = {
    findOne: jest.fn().mockReturnValue({
      exec: jest.fn().mockResolvedValue(null),
    }),
    findById: jest.fn().mockReturnValue({
      exec: jest.fn().mockResolvedValue(null),
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VerificationService,
        {
          provide: getModelToken(VerificationRequest.name),
          useValue: mockVerificationRequestModel,
        },
        {
          provide: getModelToken(User.name),
          useValue: mockUserModel,
        },
        {
          provide: InstagramScraperService,
          useValue: {
            validateStoryVerification: jest.fn(),
            validatePostVerification: jest.fn(),
            validateBioVerification: jest.fn(),
          },
        },
        {
          provide: CDNService,
          useValue: {
            uploadFile: jest.fn(),
          },
        },
        {
          provide: CoreEmailService,
          useValue: {
            sendVerificationCompleteEmail: jest.fn().mockResolvedValue({ accepted: true }),
          },
        },
        {
          provide: getQueueToken('verification-review'),
          useValue: {
            add: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<VerificationService>(VerificationService);
    verificationRequestModel = module.get<Model<VerificationRequest>>(
      getModelToken(VerificationRequest.name),
    );
    userModel = module.get<Model<User>>(getModelToken(User.name));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('generateVerificationCode', () => {
    beforeEach(() => {
      mockVerificationRequestModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });
    });

    it('should generate an 8-character alphanumeric code', async () => {
      const code = await service.generateVerificationCode();

      expect(code).toBeDefined();
      expect(code).toHaveLength(8);
      expect(code).toMatch(/^[A-Z2-9]+$/);
    });

    it('should generate unique codes', async () => {
      const codes = new Set<string>();
      for (let i = 0; i < 10; i++) {
        const code = await service.generateVerificationCode();
        codes.add(code);
      }

      // All codes should be unique
      expect(codes.size).toBe(10);
    });

    it('should not include confusing characters (0, O, 1, I)', async () => {
      const code = await service.generateVerificationCode();

      expect(code).not.toMatch(/[01OI]/);
    });
  });

  describe('generateVerificationUrl', () => {
    it('should generate a verification URL with token', async () => {
      const userId = '507f1f77bcf86cd799439011';

      const url = await service.generateVerificationUrl(userId);

      expect(url).toBeDefined();
      expect(url).toContain('/verify/');
      expect(url.split('/verify/')[1]).toHaveLength(32); // 16 bytes = 32 hex characters
    });
  });
});
