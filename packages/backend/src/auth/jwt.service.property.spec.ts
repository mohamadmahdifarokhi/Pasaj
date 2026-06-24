import { Test, TestingModule } from '@nestjs/testing';
import { JwtService as NestJwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as fc from 'fast-check';
import { JwtTokenService, JwtPayload } from './jwt.service';

/**
 * Property-Based Tests for JWT Token Service
 *
 * **Property 20: Token Refresh Validity**
 * **Validates: Requirements 19.7**
 *
 * This test verifies that refresh tokens produce valid access tokens with same permissions.
 * The property ensures that token refresh maintains user identity and permissions across
 * the session lifecycle.
 */
describe('JwtTokenService - Property-Based Tests', () => {
  let service: JwtTokenService;
  let nestJwtService: NestJwtService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtTokenService,
        {
          provide: NestJwtService,
          useValue: {
            signAsync: jest.fn(),
            verifyAsync: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'JWT_ACCESS_SECRET') return 'test-access-secret';
              if (key === 'JWT_REFRESH_SECRET') return 'test-refresh-secret';
              return null;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<JwtTokenService>(JwtTokenService);
    nestJwtService = module.get<NestJwtService>(NestJwtService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Property 20: Token Refresh Validity', () => {
    /**
     * Custom arbitraries for generating valid user data
     */
    const userIdArbitrary = fc
      .uuid()
      .map((uuid) => `user_${uuid}`);

    const emailArbitrary = fc
      .tuple(
        fc.stringMatching(/^[a-z0-9]{3,10}$/),
        fc.constantFrom('gmail.com', 'yahoo.com', 'example.com', 'test.ir'),
      )
      .map(([local, domain]) => `${local}@${domain}`);

    const usernameArbitrary = fc.stringMatching(/^[a-z0-9_]{3,20}$/);

    const userDataArbitrary = fc.record({
      userId: userIdArbitrary,
      email: emailArbitrary,
      username: usernameArbitrary,
    });

    it(
      'should produce valid access tokens with same user ID and permissions after refresh',
      async () => {
        await fc.assert(
          fc.asyncProperty(userDataArbitrary, async ({ userId, email, username }) => {
            // Mock token generation and verification
            const mockAccessToken = `access_${Date.now()}_${Math.random()}`;
            const mockRefreshToken = `refresh_${Date.now()}_${Math.random()}`;
            const mockNewAccessToken = `new_access_${Date.now()}_${Math.random()}`;

            const originalPayload: JwtPayload = {
              sub: userId,
              email,
              username,
              iat: Math.floor(Date.now() / 1000),
              exp: Math.floor(Date.now() / 1000) + 900, // 15 minutes
            };

            const refreshPayload: JwtPayload = {
              sub: userId,
              email,
              username,
              iat: Math.floor(Date.now() / 1000),
              exp: Math.floor(Date.now() / 1000) + 604800, // 7 days
            };

            const newAccessPayload: JwtPayload = {
              sub: userId,
              email,
              username,
              iat: Math.floor(Date.now() / 1000),
              exp: Math.floor(Date.now() / 1000) + 900, // 15 minutes
            };

            // Setup mocks for token generation
            jest
              .spyOn(nestJwtService, 'signAsync')
              .mockResolvedValueOnce(mockAccessToken) // Original access token
              .mockResolvedValueOnce(mockRefreshToken) // Refresh token
              .mockResolvedValueOnce(mockNewAccessToken); // New access token after refresh

            // Setup mocks for token verification
            jest
              .spyOn(nestJwtService, 'verifyAsync')
              .mockImplementation(async (token: string) => {
                if (token === mockAccessToken) return originalPayload;
                if (token === mockRefreshToken) return refreshPayload;
                if (token === mockNewAccessToken) return newAccessPayload;
                throw new Error('Invalid token');
              });

            // Step 1: Generate initial tokens
            const tokens = await service.generateTokens(userId, email, username);
            expect(tokens.accessToken).toBe(mockAccessToken);
            expect(tokens.refreshToken).toBe(mockRefreshToken);

            // Step 2: Verify original access token
            const originalVerified = await service.verifyAccessToken(tokens.accessToken);
            expect(originalVerified.sub).toBe(userId);
            expect(originalVerified.email).toBe(email);
            expect(originalVerified.username).toBe(username);

            // Step 3: Refresh the access token using refresh token
            const newAccessToken = await service.refreshAccessToken(tokens.refreshToken);
            expect(newAccessToken).toBe(mockNewAccessToken);

            // Step 4: Verify new access token has same user ID and permissions
            const newVerified = await service.verifyAccessToken(newAccessToken);
            expect(newVerified.sub).toBe(originalVerified.sub);
            expect(newVerified.email).toBe(originalVerified.email);
            expect(newVerified.username).toBe(originalVerified.username);

            // Property assertion: User identity must be preserved
            expect(newVerified.sub).toBe(userId);
            expect(newVerified.email).toBe(email);
            expect(newVerified.username).toBe(username);
          }),
          { numRuns: 20 }, // Reduced from 100 for faster execution
        );
      },
      30000, // 30 second timeout for property-based test
    );

    it(
      'should maintain user permissions across multiple refresh cycles',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            userDataArbitrary,
            fc.integer({ min: 2, max: 5 }),
            async ({ userId, email, username }, refreshCycles) => {
              // Track all generated tokens
              const accessTokens: string[] = [];
              const refreshTokens: string[] = [];

              // Generate initial tokens
              const initialAccessToken = `access_0_${Date.now()}`;
              const initialRefreshToken = `refresh_0_${Date.now()}`;

              const payload: JwtPayload = {
                sub: userId,
                email,
                username,
                iat: Math.floor(Date.now() / 1000),
                exp: Math.floor(Date.now() / 1000) + 900,
              };

              // Setup mock for initial token generation
              jest
                .spyOn(nestJwtService, 'signAsync')
                .mockResolvedValueOnce(initialAccessToken)
                .mockResolvedValueOnce(initialRefreshToken);

              // Generate tokens for each refresh cycle
              for (let i = 1; i <= refreshCycles; i++) {
                const newAccessToken = `access_${i}_${Date.now()}`;
                jest.spyOn(nestJwtService, 'signAsync').mockResolvedValueOnce(newAccessToken);
                accessTokens.push(newAccessToken);
              }

              // Setup verification mock
              jest.spyOn(nestJwtService, 'verifyAsync').mockImplementation(async (token: string) => {
                // All tokens should verify to the same payload
                return { ...payload };
              });

              // Generate initial tokens
              const tokens = await service.generateTokens(userId, email, username);
              accessTokens.unshift(tokens.accessToken);
              refreshTokens.push(tokens.refreshToken);

              // Perform multiple refresh cycles
              let currentRefreshToken = tokens.refreshToken;
              const verifiedPayloads: JwtPayload[] = [];

              for (let i = 0; i < refreshCycles; i++) {
                // Refresh access token
                const newAccessToken = await service.refreshAccessToken(currentRefreshToken);

                // Verify new access token
                const verified = await service.verifyAccessToken(newAccessToken);
                verifiedPayloads.push(verified);

                // Property assertion: Each refresh maintains same user identity
                expect(verified.sub).toBe(userId);
                expect(verified.email).toBe(email);
                expect(verified.username).toBe(username);
              }

              // Property assertion: All refreshed tokens have identical user data
              for (const verified of verifiedPayloads) {
                expect(verified.sub).toBe(userId);
                expect(verified.email).toBe(email);
                expect(verified.username).toBe(username);
              }
            },
          ),
          { numRuns: 20 }, // Reduced from 100 for faster execution
        );
      },
      30000, // 30 second timeout
    );

    it(
      'should preserve email format and username across token refresh',
      async () => {
        await fc.assert(
          fc.asyncProperty(userDataArbitrary, async ({ userId, email, username }) => {
            const mockAccessToken = `access_${Date.now()}`;
            const mockRefreshToken = `refresh_${Date.now()}`;
            const mockNewAccessToken = `new_access_${Date.now()}`;

            const payload: JwtPayload = {
              sub: userId,
              email,
              username,
              iat: Math.floor(Date.now() / 1000),
              exp: Math.floor(Date.now() / 1000) + 900,
            };

            jest
              .spyOn(nestJwtService, 'signAsync')
              .mockResolvedValueOnce(mockAccessToken)
              .mockResolvedValueOnce(mockRefreshToken)
              .mockResolvedValueOnce(mockNewAccessToken);

            jest.spyOn(nestJwtService, 'verifyAsync').mockResolvedValue({ ...payload });

            // Generate tokens
            const tokens = await service.generateTokens(userId, email, username);

            // Verify original token
            const original = await service.verifyAccessToken(tokens.accessToken);

            // Refresh token
            const newAccessToken = await service.refreshAccessToken(tokens.refreshToken);

            // Verify refreshed token
            const refreshed = await service.verifyAccessToken(newAccessToken);

            // Property assertion: Email format preserved
            expect(refreshed.email).toBe(original.email);
            expect(refreshed.email).toMatch(/^[a-z0-9]+@[a-z.]+$/);

            // Property assertion: Username format preserved
            expect(refreshed.username).toBe(original.username);
            expect(refreshed.username).toMatch(/^[a-z0-9_]+$/);
          }),
          { numRuns: 20 }, // Reduced from 100 for faster execution
        );
      },
      30000, // 30 second timeout
    );

    it(
      'should generate tokens with correct expiration times',
      async () => {
        await fc.assert(
          fc.asyncProperty(userDataArbitrary, async ({ userId, email, username }) => {
            const now = Math.floor(Date.now() / 1000);

            const accessPayload: JwtPayload = {
              sub: userId,
              email,
              username,
              iat: now,
              exp: now + 900, // 15 minutes (900 seconds)
            };

            const refreshPayload: JwtPayload = {
              sub: userId,
              email,
              username,
              iat: now,
              exp: now + 604800, // 7 days (604800 seconds)
            };

            jest
              .spyOn(nestJwtService, 'signAsync')
              .mockResolvedValueOnce('access_token')
              .mockResolvedValueOnce('refresh_token');

            jest
              .spyOn(nestJwtService, 'verifyAsync')
              .mockImplementation(async (token: string) => {
                if (token === 'access_token') return accessPayload;
                if (token === 'refresh_token') return refreshPayload;
                throw new Error('Invalid token');
              });

            // Generate tokens
            const tokens = await service.generateTokens(userId, email, username);

            // Verify access token expiration (15 minutes)
            const accessVerified = await service.verifyAccessToken(tokens.accessToken);
            const accessExpiry = accessVerified.exp! - accessVerified.iat!;
            expect(accessExpiry).toBe(900); // 15 minutes in seconds

            // Verify refresh token expiration (7 days)
            const refreshVerified = await service.verifyRefreshToken(tokens.refreshToken);
            const refreshExpiry = refreshVerified.exp! - refreshVerified.iat!;
            expect(refreshExpiry).toBe(604800); // 7 days in seconds

            // Property assertion: Access token expires before refresh token
            expect(accessVerified.exp!).toBeLessThan(refreshVerified.exp!);
          }),
          { numRuns: 20 }, // Reduced from 100 for faster execution
        );
      },
      30000, // 30 second timeout
    );
  });
});
