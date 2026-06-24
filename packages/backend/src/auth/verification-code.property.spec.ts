import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as fc from 'fast-check';
import { VerificationService } from './verification.service';
import { InstagramScraperService } from './instagram-scraper.service';
import { CDNService } from '../cdn/cdn.service';
import {
  VerificationRequest,
  VerificationRequestDocument,
  VerificationMethod,
  VerificationStatus,
} from '../schemas/verification-request.schema';
import { User, UserDocument } from '../schemas/user.schema';

/**
 * Property-Based Tests for Verification Code Validation
 *
 * **Property 5: Verification Code Validation**
 * **Validates: Requirements 2.5**
 *
 * This test verifies that codes are accepted if and only if they appear in the correct location.
 * The property ensures that verification is accurate and secure.
 */
describe('VerificationService - Property-Based Tests for Code Validation', () => {
  let service: VerificationService;
  let instagramScraperService: InstagramScraperService;
  let verificationRequestModel: Model<VerificationRequestDocument>;
  let userModel: Model<UserDocument>;

  // In-memory storage for testing
  const verificationStorage = new Map<string, any>();
  const userStorage = new Map<string, any>();

  // Mock Instagram content storage
  const instagramContentStorage = new Map<
    string,
    {
      stories: Array<{ text: string }>;
      posts: Array<{ caption: string }>;
      bio: string;
    }
  >();

  const mockVerificationRequestModel = {
    findOne: jest.fn((query: any) => ({
      exec: jest.fn(async () => {
        for (const [id, request] of verificationStorage.entries()) {
          if (query._id && query._id.toString() === id) {
            return request;
          }
          if (query.userId && request.userId.toString() === query.userId.toString()) {
            if (query.status) {
              if (Array.isArray(query.status.$in)) {
                if (query.status.$in.includes(request.status)) {
                  return request;
                }
              } else if (query.status === request.status) {
                return request;
              }
            } else {
              return request;
            }
          }
        }
        return null;
      }),
    })),
    findById: jest.fn((id: string) => ({
      exec: jest.fn(async () => {
        return verificationStorage.get(id.toString()) || null;
      }),
    })),
  };

  const mockUserModel = {
    findOne: jest.fn((query: any) => ({
      exec: jest.fn(async () => {
        if (query._id) {
          return userStorage.get(query._id.toString()) || null;
        }
        if (query['instagram.username']) {
          for (const user of userStorage.values()) {
            if (user.instagram.username === query['instagram.username']) {
              if (query['instagram.verified'] !== undefined) {
                if (user.instagram.verified === query['instagram.verified']) {
                  return user;
                }
              } else {
                return user;
              }
            }
          }
        }
        return null;
      }),
    })),
    findById: jest.fn((id: string) => ({
      exec: jest.fn(async () => {
        return userStorage.get(id.toString()) || null;
      }),
    })),
  };

  beforeEach(async () => {
    // Clear storage before each test
    verificationStorage.clear();
    userStorage.clear();
    instagramContentStorage.clear();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VerificationService,
        InstagramScraperService,
        {
          provide: getModelToken(VerificationRequest.name),
          useValue: mockVerificationRequestModel,
        },
        {
          provide: getModelToken(User.name),
          useValue: mockUserModel,
        },
        {
          provide: CDNService,
          useValue: {
            uploadFile: jest.fn(),
            deleteFile: jest.fn(),
            getFileUrl: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<VerificationService>(VerificationService);
    instagramScraperService = module.get<InstagramScraperService>(InstagramScraperService);
    verificationRequestModel = module.get<Model<VerificationRequestDocument>>(
      getModelToken(VerificationRequest.name),
    );
    userModel = module.get<Model<UserDocument>>(getModelToken(User.name));

    // Mock the model constructors
    const MockVerificationRequestConstructor: any = jest
      .fn()
      .mockImplementation((requestData: any) => {
        const requestId = new Types.ObjectId().toString();
        const request = {
          _id: requestId,
          ...requestData,
          createdAt: new Date(),
          updatedAt: new Date(),
          save: jest.fn().mockImplementation(async function (this: any) {
            verificationStorage.set(this._id.toString(), this);
            return this;
          }),
        };
        return request;
      });

    MockVerificationRequestConstructor.findOne = mockVerificationRequestModel.findOne;
    MockVerificationRequestConstructor.findById = mockVerificationRequestModel.findById;

    (service as any).verificationRequestModel = MockVerificationRequestConstructor;

    // Mock Instagram scraper methods to use our storage
    jest
      .spyOn(instagramScraperService, 'validateStoryVerification')
      .mockImplementation(async (username: string, code: string) => {
        const content = instagramContentStorage.get(username);
        if (!content) return false;

        return content.stories.some((story) =>
          story.text.toUpperCase().includes(code.toUpperCase()),
        );
      });

    jest
      .spyOn(instagramScraperService, 'validatePostVerification')
      .mockImplementation(async (username: string, code: string) => {
        const content = instagramContentStorage.get(username);
        if (!content) return false;

        return content.posts.some((post) =>
          post.caption.toUpperCase().includes(code.toUpperCase()),
        );
      });

    jest
      .spyOn(instagramScraperService, 'validateBioVerification')
      .mockImplementation(async (username: string, url: string) => {
        const content = instagramContentStorage.get(username);
        if (!content) return false;

        return content.bio.includes(url);
      });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Property 5: Verification Code Validation', () => {
    /**
     * Custom arbitraries for generating test data
     */
    const verificationCodeArbitrary = fc
      .stringMatching(/^[A-Z2-9]{8}$/)
      .map((s) => s.toUpperCase());

    const instagramUsernameArbitrary = fc.stringMatching(/^[a-z0-9_]{3,15}$/);

    const verificationUrlArbitrary = fc
      .stringMatching(/^[a-f0-9]{32}$/)
      .map((token) => `https://pasaj.ir/verify/${token}`);

    const storyTextArbitrary = fc.string({ minLength: 0, maxLength: 200 });
    const postCaptionArbitrary = fc.string({ minLength: 0, maxLength: 500 });
    const bioTextArbitrary = fc.string({ minLength: 0, maxLength: 150 });

    /**
     * Helper function to create a user
     */
    const createUser = (instagramUsername: string): any => {
      const userId = new Types.ObjectId().toString();
      const user = {
        _id: userId,
        email: `${instagramUsername}@test.com`,
        username: instagramUsername,
        instagram: {
          username: instagramUsername,
          verified: false,
        },
        save: jest.fn().mockImplementation(async function (this: any) {
          userStorage.set(this._id.toString(), this);
          return this;
        }),
      };
      userStorage.set(userId, user);
      return user;
    };

    /**
     * Helper function to create a verification request
     */
    const createVerificationRequest = (
      userId: string,
      instagramUsername: string,
      method: VerificationMethod,
      code?: string,
      url?: string,
    ): any => {
      const requestId = new Types.ObjectId().toString();
      const request = {
        _id: requestId,
        userId: new Types.ObjectId(userId),
        instagramUsername,
        method,
        status: VerificationStatus.PENDING,
        verificationCode: code,
        verificationUrl: url,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        attempts: [],
        save: jest.fn().mockImplementation(async function (this: any) {
          verificationStorage.set(this._id.toString(), this);
          return this;
        }),
      };
      verificationStorage.set(requestId, request);
      return request;
    };

    /**
     * Helper function to set Instagram content
     */
    const setInstagramContent = (
      username: string,
      stories: Array<{ text: string }>,
      posts: Array<{ caption: string }>,
      bio: string,
    ): void => {
      instagramContentStorage.set(username, { stories, posts, bio });
    };

    it(
      'should accept verification code if and only if it appears in story',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.record({
              username: instagramUsernameArbitrary,
              code: verificationCodeArbitrary,
              storyText: storyTextArbitrary,
              shouldIncludeCode: fc.boolean(),
            }),
            async ({ username, code, storyText, shouldIncludeCode }) => {
              // Clear storage for this iteration
              verificationStorage.clear();
              userStorage.clear();
              instagramContentStorage.clear();

              // Create user and verification request
              const user = createUser(username);
              const request = createVerificationRequest(
                user._id,
                username,
                VerificationMethod.VERIFICATION_CODE,
                code,
              );

              // Set Instagram content with or without code
              const finalStoryText = shouldIncludeCode
                ? `${storyText} ${code} ${storyText}`
                : storyText.replace(new RegExp(code, 'gi'), ''); // Remove code if present

              setInstagramContent(
                username,
                [{ text: finalStoryText }],
                [],
                '',
              );

              // Verify
              const result = await service.checkStoryVerification(request._id);

              // Assertion: Result should match whether code was included
              expect(result).toBe(shouldIncludeCode);

              // If successful, verify request should be completed
              if (shouldIncludeCode) {
                const updatedRequest = verificationStorage.get(request._id);
                expect(updatedRequest.status).toBe(VerificationStatus.COMPLETED);
                expect(updatedRequest.verifiedAt).toBeDefined();

                // User should be verified
                const updatedUser = userStorage.get(user._id);
                expect(updatedUser.instagram.verified).toBe(true);
              }
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    ); // 60 second timeout

    it(
      'should accept verification code if and only if it appears in post caption',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.record({
              username: instagramUsernameArbitrary,
              code: verificationCodeArbitrary,
              postCaption: postCaptionArbitrary,
              shouldIncludeCode: fc.boolean(),
            }),
            async ({ username, code, postCaption, shouldIncludeCode }) => {
              // Clear storage for this iteration
              verificationStorage.clear();
              userStorage.clear();
              instagramContentStorage.clear();

              // Create user and verification request
              const user = createUser(username);
              const request = createVerificationRequest(
                user._id,
                username,
                VerificationMethod.VERIFICATION_CODE,
                code,
              );

              // Set Instagram content with or without code
              const finalPostCaption = shouldIncludeCode
                ? `${postCaption} Verification: ${code}`
                : postCaption.replace(new RegExp(code, 'gi'), '');

              setInstagramContent(
                username,
                [],
                [{ caption: finalPostCaption }],
                '',
              );

              // Verify
              const result = await service.checkPostVerification(request._id);

              // Assertion: Result should match whether code was included
              expect(result).toBe(shouldIncludeCode);

              // If successful, verify request should be completed
              if (shouldIncludeCode) {
                const updatedRequest = verificationStorage.get(request._id);
                expect(updatedRequest.status).toBe(VerificationStatus.COMPLETED);
                expect(updatedRequest.verifiedAt).toBeDefined();

                // User should be verified
                const updatedUser = userStorage.get(user._id);
                expect(updatedUser.instagram.verified).toBe(true);
              }
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    it(
      'should accept verification URL if and only if it appears in bio',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.record({
              username: instagramUsernameArbitrary,
              url: verificationUrlArbitrary,
              bioText: bioTextArbitrary,
              shouldIncludeUrl: fc.boolean(),
            }),
            async ({ username, url, bioText, shouldIncludeUrl }) => {
              // Clear storage for this iteration
              verificationStorage.clear();
              userStorage.clear();
              instagramContentStorage.clear();

              // Create user and verification request
              const user = createUser(username);
              const request = createVerificationRequest(
                user._id,
                username,
                VerificationMethod.BIO_LINK,
                undefined,
                url,
              );

              // Set Instagram content with or without URL
              const finalBio = shouldIncludeUrl
                ? `${bioText} ${url}`
                : bioText.replace(url, '');

              setInstagramContent(username, [], [], finalBio);

              // Verify
              const result = await service.checkBioVerification(request._id);

              // Assertion: Result should match whether URL was included
              expect(result).toBe(shouldIncludeUrl);

              // If successful, verify request should be completed
              if (shouldIncludeUrl) {
                const updatedRequest = verificationStorage.get(request._id);
                expect(updatedRequest.status).toBe(VerificationStatus.COMPLETED);
                expect(updatedRequest.verifiedAt).toBeDefined();

                // User should be verified
                const updatedUser = userStorage.get(user._id);
                expect(updatedUser.instagram.verified).toBe(true);
              }
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    it(
      'should reject verification code in wrong location (code in bio instead of story)',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.record({
              username: instagramUsernameArbitrary,
              code: verificationCodeArbitrary,
              bioText: bioTextArbitrary,
            }),
            async ({ username, code, bioText }) => {
              // Clear storage for this iteration
              verificationStorage.clear();
              userStorage.clear();
              instagramContentStorage.clear();

              // Create user and verification request for STORY verification
              const user = createUser(username);
              const request = createVerificationRequest(
                user._id,
                username,
                VerificationMethod.VERIFICATION_CODE,
                code,
              );

              // Put code in bio instead of story
              setInstagramContent(
                username,
                [{ text: 'No code here' }],
                [],
                `${bioText} ${code}`,
              );

              // Verify via story (should fail even though code is in bio)
              const result = await service.checkStoryVerification(request._id);

              // Assertion: Should fail because code is not in story
              expect(result).toBe(false);

              // Request should not be completed
              const updatedRequest = verificationStorage.get(request._id);
              expect(updatedRequest.status).not.toBe(VerificationStatus.COMPLETED);

              // User should not be verified
              const updatedUser = userStorage.get(user._id);
              expect(updatedUser.instagram.verified).toBe(false);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    it(
      'should handle case-insensitive code matching',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.record({
              username: instagramUsernameArbitrary,
              code: verificationCodeArbitrary,
              storyText: storyTextArbitrary,
            }),
            async ({ username, code, storyText }) => {
              // Clear storage for this iteration
              verificationStorage.clear();
              userStorage.clear();
              instagramContentStorage.clear();

              // Create user and verification request
              const user = createUser(username);
              const request = createVerificationRequest(
                user._id,
                username,
                VerificationMethod.VERIFICATION_CODE,
                code,
              );

              // Put code in story with mixed case
              const mixedCaseCode = code
                .split('')
                .map((char, i) => (i % 2 === 0 ? char.toLowerCase() : char.toUpperCase()))
                .join('');

              setInstagramContent(
                username,
                [{ text: `${storyText} ${mixedCaseCode}` }],
                [],
                '',
              );

              // Verify
              const result = await service.checkStoryVerification(request._id);

              // Assertion: Should succeed with case-insensitive matching
              expect(result).toBe(true);

              // Request should be completed
              const updatedRequest = verificationStorage.get(request._id);
              expect(updatedRequest.status).toBe(VerificationStatus.COMPLETED);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    it(
      'should reject partial code matches',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.record({
              username: instagramUsernameArbitrary,
              code: verificationCodeArbitrary,
              storyText: storyTextArbitrary,
            }),
            async ({ username, code, storyText }) => {
              // Skip if code is too short
              if (code.length < 4) return;

              // Clear storage for this iteration
              verificationStorage.clear();
              userStorage.clear();
              instagramContentStorage.clear();

              // Create user and verification request
              const user = createUser(username);
              const request = createVerificationRequest(
                user._id,
                username,
                VerificationMethod.VERIFICATION_CODE,
                code,
              );

              // Put only partial code in story (first half)
              const partialCode = code.substring(0, Math.floor(code.length / 2));

              setInstagramContent(
                username,
                [{ text: `${storyText} ${partialCode}` }],
                [],
                '',
              );

              // Verify
              const result = await service.checkStoryVerification(request._id);

              // Assertion: Should fail because only partial code is present
              expect(result).toBe(false);

              // Request should not be completed
              const updatedRequest = verificationStorage.get(request._id);
              expect(updatedRequest.status).not.toBe(VerificationStatus.COMPLETED);
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );

    it(
      'should track verification attempts correctly',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.record({
              username: instagramUsernameArbitrary,
              code: verificationCodeArbitrary,
              shouldSucceed: fc.boolean(),
            }),
            async ({ username, code, shouldSucceed }) => {
              // Clear storage for this iteration
              verificationStorage.clear();
              userStorage.clear();
              instagramContentStorage.clear();

              // Create user and verification request
              const user = createUser(username);
              const request = createVerificationRequest(
                user._id,
                username,
                VerificationMethod.VERIFICATION_CODE,
                code,
              );

              // Set Instagram content
              const storyText = shouldSucceed ? `Verify: ${code}` : 'No code here';
              setInstagramContent(username, [{ text: storyText }], [], '');

              // Get initial attempts count
              const initialAttempts = request.attempts.length;

              // Verify
              await service.checkStoryVerification(request._id);

              // Check that attempt was recorded
              const updatedRequest = verificationStorage.get(request._id);
              expect(updatedRequest.attempts.length).toBeGreaterThan(initialAttempts);

              // Check attempt status
              const lastAttempt = updatedRequest.attempts[updatedRequest.attempts.length - 1];
              expect(lastAttempt.status).toBe(shouldSucceed ? 'success' : 'failed');
              expect(lastAttempt.method).toBe(VerificationMethod.VERIFICATION_CODE);
              expect(lastAttempt.timestamp).toBeDefined();
            },
          ),
          { numRuns: 100 },
        );
      },
      60000,
    );
  });
});
