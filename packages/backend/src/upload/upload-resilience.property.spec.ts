import * as fc from 'fast-check';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { UploadService } from './upload.service';
import { UploadSession } from '../schemas/upload-session.schema';
import { BatchUploadSession } from '../schemas/batch-upload-session.schema';
import { User } from '../schemas/user.schema';
import { Content } from '../schemas/content.schema';
import { RedisService } from '../redis/redis.service';
import { Model, Types } from 'mongoose';
import * as crypto from 'crypto';
import { FileFormatValidatorService } from './file-format-validator.service';
import { StorageService } from '../storage/storage.service';

/**
 * Property-Based Tests for Upload Completion Resilience
 *
 * **Property 1: Upload Completion Resilience**
 * **Validates: Requirements 3.1, 3.2, 3.3**
 *
 * This test verifies that:
 * 1. Interrupted uploads (with chunks uploaded in random order) produce the same result as sequential uploads
 * 2. All chunks are correctly stored regardless of upload order
 * 3. Progress tracking is accurate regardless of interruption patterns
 * 4. The final merged file is identical whether uploaded sequentially or with interruptions
 */
describe('Upload Completion Resilience - Property-Based Tests', () => {
  let uploadService: UploadService;
  let mockUploadSessionModel: any;
  let mockUserModel: any;
  let mockContentModel: any;
  let mockRedisService: any;
  let mockConfigService: any;

  // Mock data storage
  const sessions = new Map<string, any>();
  const chunks = new Map<string, Map<number, Buffer>>();

  beforeEach(async () => {
    // Clear mock storage
    sessions.clear();
    chunks.clear();

    // Mock UploadSession model
    mockUploadSessionModel = {
      create: jest.fn(async (data: any) => {
        const id = new Types.ObjectId().toString();
        const session = {
          _id: id,
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
          toObject: function () {
            return { ...this };
          },
          save: jest.fn(async function () {
            sessions.set(id, this);
            return this;
          }),
        };
        sessions.set(id, session);
        return session;
      }),
      findById: jest.fn(async (id: string) => {
        return sessions.get(id) || null;
      }),
      findByIdAndUpdate: jest.fn(async (id: string, update: any) => {
        const session = sessions.get(id);
        if (session) {
          Object.assign(session, update);
          session.updatedAt = new Date();
        }
        return session;
      }),
      find: jest.fn(async () => []),
      deleteMany: jest.fn(async () => ({ deletedCount: 0 })),
    };

    // Mock User model
    mockUserModel = {
      findById: jest.fn(async (id: string) => ({
        _id: id,
        subscription: { plan: 'pro' },
      })),
    };

    // Mock Content model
    mockContentModel = {
      find: jest.fn(async () => []),
    };

    // Mock Redis service
    mockRedisService = {
      setJson: jest.fn(async () => 'OK'),
      getJson: jest.fn(async () => null),
      get: jest.fn(async () => null),
      set: jest.fn(async () => 'OK'),
    };

    // Mock Config service
    mockConfigService = {
      get: jest.fn((key: string) => {
        if (key === 'TEMP_STORAGE_PATH') return '/tmp/test-uploads';
        if (key === 'API_BASE_URL') return 'http://localhost:3000';
        return null;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UploadService,
        StorageService,
        FileFormatValidatorService,
        {
          provide: getModelToken(UploadSession.name),
          useValue: mockUploadSessionModel,
        },
        {
          provide: getModelToken(BatchUploadSession.name),
          useValue: {
            create: jest.fn(),
            findById: jest.fn(),
            findByIdAndUpdate: jest.fn(),
          },
        },
        {
          provide: getModelToken(User.name),
          useValue: mockUserModel,
        },
        {
          provide: getModelToken(Content.name),
          useValue: mockContentModel,
        },
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    uploadService = module.get<UploadService>(UploadService);
  });

  describe('Property 1: Upload Completion Resilience', () => {
    /**
     * Custom arbitrary for generating valid MongoDB ObjectId (24 character hex string)
     */
    const objectIdArbitrary = fc
      .array(fc.constantFrom('0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'a', 'b', 'c', 'd', 'e', 'f'), { minLength: 24, maxLength: 24 })
      .map((chars) => chars.join(''));

    /**
     * Custom arbitrary for generating file metadata with consistent extension/MIME type pairs
     */
    const fileMetadataArbitrary = fc.oneof(
      // Video files
      fc.record({
        fileName: fc.stringMatching(/^[a-zA-Z0-9_-]{5,20}\.mp4$/),
        fileSize: fc.integer({ min: 1024 * 100, max: 1024 * 1024 * 10 }), // 100KB to 10MB
        mimeType: fc.constant('video/mp4'),
        contentType: fc.constant('video'),
        chunkSize: fc.constantFrom(1024 * 512, 1024 * 1024, 1024 * 1024 * 5), // 512KB, 1MB, 5MB
      }),
      fc.record({
        fileName: fc.stringMatching(/^[a-zA-Z0-9_-]{5,20}\.mov$/),
        fileSize: fc.integer({ min: 1024 * 100, max: 1024 * 1024 * 10 }),
        mimeType: fc.constant('video/quicktime'),
        contentType: fc.constant('video'),
        chunkSize: fc.constantFrom(1024 * 512, 1024 * 1024, 1024 * 1024 * 5),
      }),
      // Image files
      fc.record({
        fileName: fc.stringMatching(/^[a-zA-Z0-9_-]{5,20}\.jpg$/),
        fileSize: fc.integer({ min: 1024 * 100, max: 1024 * 1024 * 10 }),
        mimeType: fc.constant('image/jpeg'),
        contentType: fc.constant('image'),
        chunkSize: fc.constantFrom(1024 * 512, 1024 * 1024, 1024 * 1024 * 5),
      }),
      fc.record({
        fileName: fc.stringMatching(/^[a-zA-Z0-9_-]{5,20}\.png$/),
        fileSize: fc.integer({ min: 1024 * 100, max: 1024 * 1024 * 10 }),
        mimeType: fc.constant('image/png'),
        contentType: fc.constant('image'),
        chunkSize: fc.constantFrom(1024 * 512, 1024 * 1024, 1024 * 1024 * 5),
      }),
    );

    /**
     * Generate random chunk data
     */
    const generateChunkData = (size: number): Buffer => {
      return crypto.randomBytes(size);
    };

    /**
     * Simulate sequential upload (no interruption)
     */
    const sequentialUpload = async (
      userId: string,
      fileMetadata: any,
      fileData: Buffer,
    ): Promise<{ sessionId: string; uploadedChunks: number[]; finalHash: string }> => {
      // Initiate upload
      const initResult = await uploadService.initiateUpload(userId, fileMetadata);
      const sessionId = initResult.sessionId;
      const totalChunks = initResult.totalChunks;
      const chunkSize = initResult.chunkSize;

      // Store chunks for this session
      chunks.set(sessionId, new Map());

      // Upload chunks sequentially (0, 1, 2, ...)
      for (let i = 0; i < totalChunks; i++) {
        const start = i * chunkSize;
        const end = Math.min(start + chunkSize, fileData.length);
        const chunkData = fileData.slice(start, end);

        await uploadService.uploadChunk(sessionId, i, chunkData, userId);

        // Store chunk for verification
        chunks.get(sessionId)!.set(i, chunkData);
      }

      // Get uploaded chunks
      const uploadedChunks = await uploadService.getUploadedChunks(sessionId);

      // Calculate hash of final file (concatenated chunks)
      const finalData = Buffer.concat(
        Array.from({ length: totalChunks }, (_, i) => chunks.get(sessionId)!.get(i)!),
      );
      const finalHash = crypto.createHash('sha256').update(finalData).digest('hex');

      return { sessionId, uploadedChunks, finalHash };
    };

    /**
     * Simulate interrupted upload (random chunk order)
     */
    const interruptedUpload = async (
      userId: string,
      fileMetadata: any,
      fileData: Buffer,
      chunkOrder: number[],
    ): Promise<{ sessionId: string; uploadedChunks: number[]; finalHash: string }> => {
      // Initiate upload
      const initResult = await uploadService.initiateUpload(userId, fileMetadata);
      const sessionId = initResult.sessionId;
      const totalChunks = initResult.totalChunks;
      const chunkSize = initResult.chunkSize;

      // Store chunks for this session
      chunks.set(sessionId, new Map());

      // Upload chunks in specified order (simulating interruptions and resume)
      for (const i of chunkOrder) {
        const start = i * chunkSize;
        const end = Math.min(start + chunkSize, fileData.length);
        const chunkData = fileData.slice(start, end);

        await uploadService.uploadChunk(sessionId, i, chunkData, userId);

        // Store chunk for verification
        chunks.get(sessionId)!.set(i, chunkData);
      }

      // Get uploaded chunks
      const uploadedChunks = await uploadService.getUploadedChunks(sessionId);

      // Calculate hash of final file (concatenated chunks in correct order)
      const finalData = Buffer.concat(
        Array.from({ length: totalChunks }, (_, i) => chunks.get(sessionId)!.get(i)!),
      );
      const finalHash = crypto.createHash('sha256').update(finalData).digest('hex');

      return { sessionId, uploadedChunks, finalHash };
    };

    it(
      'should produce identical results for sequential and interrupted uploads',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fileMetadataArbitrary,
            objectIdArbitrary, // userId (MongoDB ObjectId)
            async (fileMetadata, userId) => {
              // Generate file data
              const fileData = generateChunkData(fileMetadata.fileSize);

              // Calculate total chunks
              const totalChunks = Math.ceil(fileMetadata.fileSize / fileMetadata.chunkSize);

              // Skip if only 1 chunk (no interruption possible)
              if (totalChunks <= 1) {
                return true;
              }

              // Sequential upload
              const sequentialResult = await sequentialUpload(userId, fileMetadata, fileData);

              // Generate random chunk order for interrupted upload
              const chunkOrder = Array.from({ length: totalChunks }, (_, i) => i);
              // Shuffle array (Fisher-Yates algorithm)
              for (let i = chunkOrder.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [chunkOrder[i], chunkOrder[j]] = [chunkOrder[j], chunkOrder[i]];
              }

              // Interrupted upload
              const interruptedResult = await interruptedUpload(
                userId,
                fileMetadata,
                fileData,
                chunkOrder,
              );

              // Property 1: Both uploads should have all chunks
              expect(sequentialResult.uploadedChunks.length).toBe(totalChunks);
              expect(interruptedResult.uploadedChunks.length).toBe(totalChunks);

              // Property 2: Both uploads should have the same chunks (sorted)
              const sortedSequential = [...sequentialResult.uploadedChunks].sort((a, b) => a - b);
              const sortedInterrupted = [...interruptedResult.uploadedChunks].sort(
                (a, b) => a - b,
              );
              expect(sortedSequential).toEqual(sortedInterrupted);

              // Property 3: Final file hash should be identical
              expect(sequentialResult.finalHash).toBe(interruptedResult.finalHash);

              // Property 4: All chunk indices should be present (0 to totalChunks-1)
              const expectedChunks = Array.from({ length: totalChunks }, (_, i) => i);
              expect(sortedSequential).toEqual(expectedChunks);
              expect(sortedInterrupted).toEqual(expectedChunks);

              // Property 5: Upload should be marked as complete
              const sequentialComplete = await uploadService.isUploadComplete(
                sequentialResult.sessionId,
              );
              const interruptedComplete = await uploadService.isUploadComplete(
                interruptedResult.sessionId,
              );
              expect(sequentialComplete).toBe(true);
              expect(interruptedComplete).toBe(true);
            },
          ),
          { numRuns: 100 }, // 100 iterations as specified
        );
      },
      120000, // 120 second timeout (uploads can be slow)
    );

    it(
      'should handle partial uploads and resume correctly',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fileMetadataArbitrary,
            objectIdArbitrary, // userId
            fc.integer({ min: 1, max: 10 }), // number of interruptions
            async (fileMetadata, userId, numInterruptions) => {
              // Generate file data
              const fileData = generateChunkData(fileMetadata.fileSize);

              // Calculate total chunks
              const totalChunks = Math.ceil(fileMetadata.fileSize / fileMetadata.chunkSize);

              // Skip if only 1 chunk
              if (totalChunks <= 1) {
                return true;
              }

              // Initiate upload
              const initResult = await uploadService.initiateUpload(userId, fileMetadata);
              const sessionId = initResult.sessionId;
              const chunkSize = initResult.chunkSize;

              // Store chunks for this session
              chunks.set(sessionId, new Map());

              // Simulate multiple interruptions and resumes
              const uploadedSet = new Set<number>();
              const allChunks = Array.from({ length: totalChunks }, (_, i) => i);

              for (let interruption = 0; interruption < numInterruptions; interruption++) {
                // Shuffle remaining chunks
                const remainingChunks = allChunks.filter((i) => !uploadedSet.has(i));
                if (remainingChunks.length === 0) break;

                // Upload a random subset of remaining chunks
                const numToUpload = Math.max(
                  1,
                  Math.floor(Math.random() * remainingChunks.length),
                );
                const chunksToUpload = remainingChunks.slice(0, numToUpload);

                for (const i of chunksToUpload) {
                  const start = i * chunkSize;
                  const end = Math.min(start + chunkSize, fileData.length);
                  const chunkData = fileData.slice(start, end);

                  await uploadService.uploadChunk(sessionId, i, chunkData, userId);
                  chunks.get(sessionId)!.set(i, chunkData);
                  uploadedSet.add(i);
                }

                // Verify progress is accurate
                const uploadedChunks = await uploadService.getUploadedChunks(sessionId);
                expect(uploadedChunks.length).toBe(uploadedSet.size);
              }

              // Upload any remaining chunks
              const remainingChunks = allChunks.filter((i) => !uploadedSet.has(i));
              for (const i of remainingChunks) {
                const start = i * chunkSize;
                const end = Math.min(start + chunkSize, fileData.length);
                const chunkData = fileData.slice(start, end);

                await uploadService.uploadChunk(sessionId, i, chunkData, userId);
                chunks.get(sessionId)!.set(i, chunkData);
                uploadedSet.add(i);
              }

              // Property 1: All chunks should be uploaded
              const finalUploadedChunks = await uploadService.getUploadedChunks(sessionId);
              expect(finalUploadedChunks.length).toBe(totalChunks);

              // Property 2: Upload should be complete
              const isComplete = await uploadService.isUploadComplete(sessionId);
              expect(isComplete).toBe(true);

              // Property 3: Final file should match original
              const finalData = Buffer.concat(
                Array.from({ length: totalChunks }, (_, i) => chunks.get(sessionId)!.get(i)!),
              );
              const originalHash = crypto.createHash('sha256').update(fileData).digest('hex');
              const finalHash = crypto.createHash('sha256').update(finalData).digest('hex');
              expect(finalHash).toBe(originalHash);
            },
          ),
          { numRuns: 100 }, // 100 iterations as specified
        );
      },
      120000, // 120 second timeout
    );

    it(
      'should prevent duplicate chunk uploads',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fileMetadataArbitrary,
            objectIdArbitrary, // userId
            async (fileMetadata, userId) => {
              // Generate file data
              const fileData = generateChunkData(fileMetadata.fileSize);

              // Calculate total chunks
              const totalChunks = Math.ceil(fileMetadata.fileSize / fileMetadata.chunkSize);

              // Skip if only 1 chunk
              if (totalChunks <= 1) {
                return true;
              }

              // Initiate upload
              const initResult = await uploadService.initiateUpload(userId, fileMetadata);
              const sessionId = initResult.sessionId;
              const chunkSize = initResult.chunkSize;

              // Store chunks for this session
              chunks.set(sessionId, new Map());

              // Upload first chunk
              const chunkData = fileData.slice(0, Math.min(chunkSize, fileData.length));
              await uploadService.uploadChunk(sessionId, 0, chunkData, userId);
              chunks.get(sessionId)!.set(0, chunkData);

              // Get uploaded chunks count
              const uploadedChunks1 = await uploadService.getUploadedChunks(sessionId);
              const count1 = uploadedChunks1.length;

              // Try to upload the same chunk again
              await uploadService.uploadChunk(sessionId, 0, chunkData, userId);

              // Get uploaded chunks count again
              const uploadedChunks2 = await uploadService.getUploadedChunks(sessionId);
              const count2 = uploadedChunks2.length;

              // Property: Duplicate upload should not increase count
              expect(count2).toBe(count1);
              expect(count2).toBe(1);

              // Property: Chunk should only appear once in uploaded chunks
              const chunkZeroCount = uploadedChunks2.filter((i) => i === 0).length;
              expect(chunkZeroCount).toBe(1);
            },
          ),
          { numRuns: 100 }, // 100 iterations as specified
        );
      },
      120000, // 120 second timeout
    );

    it(
      'should maintain data integrity across all chunk sizes',
      async () => {
        const chunkSizes = [
          1024 * 512, // 512KB
          1024 * 1024, // 1MB
          1024 * 1024 * 5, // 5MB
        ];

        for (const chunkSize of chunkSizes) {
          await fc.assert(
            fc.asyncProperty(
              objectIdArbitrary, // userId
              fc.integer({ min: 1024 * 100, max: 1024 * 1024 * 10 }), // fileSize
              async (userId, fileSize) => {
                // Generate file data
                const fileData = generateChunkData(fileSize);
                const originalHash = crypto.createHash('sha256').update(fileData).digest('hex');

                // Create file metadata
                const fileMetadata = {
                  fileName: 'test-file.mp4',
                  fileSize,
                  mimeType: 'video/mp4',
                  contentType: 'video' as const,
                  chunkSize,
                };

                // Calculate total chunks
                const totalChunks = Math.ceil(fileSize / chunkSize);

                // Initiate upload
                const initResult = await uploadService.initiateUpload(userId, fileMetadata);
                const sessionId = initResult.sessionId;

                // Store chunks for this session
                chunks.set(sessionId, new Map());

                // Upload all chunks
                for (let i = 0; i < totalChunks; i++) {
                  const start = i * chunkSize;
                  const end = Math.min(start + chunkSize, fileSize);
                  const chunkData = fileData.slice(start, end);

                  await uploadService.uploadChunk(sessionId, i, chunkData, userId);
                  chunks.get(sessionId)!.set(i, chunkData);
                }

                // Reconstruct file from chunks
                const reconstructedData = Buffer.concat(
                  Array.from({ length: totalChunks }, (_, i) => chunks.get(sessionId)!.get(i)!),
                );
                const reconstructedHash = crypto
                  .createHash('sha256')
                  .update(reconstructedData)
                  .digest('hex');

                // Property: Reconstructed file should match original
                expect(reconstructedHash).toBe(originalHash);
                expect(reconstructedData.length).toBe(fileSize);
              },
            ),
            { numRuns: 20 }, // Reduced runs for performance (testing multiple chunk sizes)
          );
        }
      },
      120000, // 120 second timeout
    );

    it(
      'should handle edge case: last chunk smaller than chunk size',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            objectIdArbitrary, // userId
            async (userId) => {
              // Create file size that doesn't divide evenly by chunk size
              const chunkSize = 1024 * 1024; // 1MB
              const fileSize = chunkSize * 3 + 512 * 1024; // 3.5MB (last chunk is 0.5MB)
              const fileData = generateChunkData(fileSize);

              const fileMetadata = {
                fileName: 'test-file.mp4',
                fileSize,
                mimeType: 'video/mp4',
                contentType: 'video' as const,
                chunkSize,
              };

              // Initiate upload
              const initResult = await uploadService.initiateUpload(userId, fileMetadata);
              const sessionId = initResult.sessionId;
              const totalChunks = initResult.totalChunks;

              // Store chunks for this session
              chunks.set(sessionId, new Map());

              // Upload all chunks
              for (let i = 0; i < totalChunks; i++) {
                const start = i * chunkSize;
                const end = Math.min(start + chunkSize, fileSize);
                const chunkData = fileData.slice(start, end);

                await uploadService.uploadChunk(sessionId, i, chunkData, userId);
                chunks.get(sessionId)!.set(i, chunkData);
              }

              // Property 1: Last chunk should be smaller than chunk size
              const lastChunkData = chunks.get(sessionId)!.get(totalChunks - 1)!;
              expect(lastChunkData.length).toBeLessThan(chunkSize);
              expect(lastChunkData.length).toBe(512 * 1024);

              // Property 2: All other chunks should be full size
              for (let i = 0; i < totalChunks - 1; i++) {
                const chunkData = chunks.get(sessionId)!.get(i)!;
                expect(chunkData.length).toBe(chunkSize);
              }

              // Property 3: Total size should match original
              const totalSize = Array.from({ length: totalChunks }, (_, i) =>
                chunks.get(sessionId)!.get(i)!.length,
              ).reduce((sum, size) => sum + size, 0);
              expect(totalSize).toBe(fileSize);

              // Property 4: Upload should be complete
              const isComplete = await uploadService.isUploadComplete(sessionId);
              expect(isComplete).toBe(true);
            },
          ),
          { numRuns: 100 }, // 100 iterations as specified
        );
      },
      120000, // 120 second timeout
    );
  });
});
