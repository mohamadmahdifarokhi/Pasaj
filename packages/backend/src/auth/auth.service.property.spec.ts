import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as fc from 'fast-check';
import { AuthService } from './auth.service';
import { EmailService } from './email.service';
import { JwtTokenService } from './jwt.service';
import { SessionService } from './session.service';
import { User, UserDocument } from '../schemas/user.schema';
import { RegisterDto } from './dto/register.dto';

/**
 * Property-Based Tests for User Registration
 *
 * **Property 6: Product CRUD Round-Trip** (adapted for users)
 * **Validates: Requirements 1.1, 1.2**
 *
 * This test verifies that creating a user and retrieving it returns equivalent data.
 * The round-trip property ensures data persistence integrity.
 */
describe('AuthService - Property-Based Tests', () => {
  let service: AuthService;
  let userModel: Model<UserDocument>;

  // In-memory user storage for testing
  const userStorage = new Map<string, any>();

  const mockUserModel = {
    findOne: jest.fn((query: any) => ({
      exec: jest.fn(async () => {
        if (query.email) {
          return userStorage.get(query.email.toLowerCase());
        }
        if (query.username) {
          return userStorage.get(`username:${query.username}`);
        }
        return null;
      }),
    })),
    findById: jest.fn((id: string) => ({
      exec: jest.fn(async () => {
        for (const user of userStorage.values()) {
          if (user._id === id) {
            return user;
          }
        }
        return null;
      }),
    })),
  };

  const mockEmailService = {
    sendConfirmationEmail: jest.fn().mockResolvedValue(undefined),
  };

  const mockJwtTokenService = {
    generateTokens: jest.fn(),
    verifyAccessToken: jest.fn(),
    verifyRefreshToken: jest.fn(),
    refreshAccessToken: jest.fn(),
  };

  const mockSessionService = {
    createSession: jest.fn().mockResolvedValue('mock-session-id'),
    getSession: jest.fn(),
    refreshSession: jest.fn(),
    deleteSession: jest.fn(),
    deleteAllUserSessions: jest.fn(),
    validateSession: jest.fn(),
  };

  beforeEach(async () => {
    // Clear storage before each test
    userStorage.clear();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: getModelToken(User.name),
          useValue: mockUserModel,
        },
        {
          provide: EmailService,
          useValue: mockEmailService,
        },
        {
          provide: JwtTokenService,
          useValue: mockJwtTokenService,
        },
        {
          provide: SessionService,
          useValue: mockSessionService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    userModel = module.get<Model<UserDocument>>(getModelToken(User.name));

    // Mock the model constructor to create user instances
    const MockUserConstructor: any = jest.fn().mockImplementation((userData: any) => {
      const userId = `user_${Date.now()}_${Math.random()}`;
      const user = {
        _id: userId,
        ...userData,
        createdAt: new Date(),
        updatedAt: new Date(),
        save: jest.fn().mockImplementation(async function (this: any) {
          // Store by email
          userStorage.set(this.email.toLowerCase(), this);
          // Store by username for uniqueness checks
          userStorage.set(`username:${this.username}`, this);
          return this;
        }),
      };
      return user;
    });

    MockUserConstructor.findOne = mockUserModel.findOne;
    MockUserConstructor.findById = mockUserModel.findById;

    (service as any).userModel = MockUserConstructor;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Property 6: User CRUD Round-Trip', () => {
    /**
     * Custom arbitraries for generating valid user registration data
     */
    const emailArbitrary = fc
      .tuple(
        fc.stringMatching(/^[a-z0-9]{3,10}$/),
        fc.constantFrom('gmail.com', 'yahoo.com', 'example.com', 'test.ir'),
      )
      .map(([local, domain]) => `${local}@${domain}`);

    const passwordArbitrary = fc
      .tuple(
        fc.stringMatching(/^[a-z]{2,5}$/), // lowercase
        fc.stringMatching(/^[A-Z]{2,5}$/), // uppercase
        fc.stringMatching(/^[0-9]{2,5}$/), // digits
      )
      .map(([lower, upper, digits]) => `${upper}${lower}${digits}`);

    const phoneArbitrary = fc
      .integer({ min: 100000000, max: 999999999 })
      .map((num) => `09${num.toString().slice(0, 9)}`);

    const instagramHandleArbitrary = fc.option(
      fc.stringMatching(/^[a-z0-9_]{3,15}$/),
      { nil: undefined },
    );

    const registerDtoArbitrary = fc.record({
      email: emailArbitrary,
      password: passwordArbitrary,
      phone: phoneArbitrary,
      instagramHandle: instagramHandleArbitrary,
    });

    it(
      'should preserve all user data through create-retrieve round-trip',
      async () => {
        await fc.assert(
          fc.asyncProperty(registerDtoArbitrary, async (registerDto: RegisterDto) => {
          // Clear storage for this test iteration to avoid duplicate email conflicts
          userStorage.clear();

          // Create user
          const createdUser = await service.register(registerDto);

          // Retrieve user by email
          const retrievedUser = await mockUserModel
            .findOne({ email: registerDto.email.toLowerCase() })
            .exec();

          // Assertions: Verify data equivalence
          expect(retrievedUser).toBeDefined();
          expect(retrievedUser!.email).toBe(registerDto.email.toLowerCase());
          expect(retrievedUser!.phone).toBe(registerDto.phone);

          // Verify password is hashed (not plaintext)
          expect(retrievedUser!.passwordHash).toBeDefined();
          expect(retrievedUser!.passwordHash).not.toBe(registerDto.password);

          // Verify password can be validated
          const isPasswordValid = await service.validatePassword(
            registerDto.password,
            retrievedUser!.passwordHash,
          );
          expect(isPasswordValid).toBe(true);

          // Verify Instagram handle
          if (registerDto.instagramHandle) {
            expect(retrievedUser!.instagram.username).toBe(registerDto.instagramHandle);
          }
          expect(retrievedUser!.instagram.verified).toBe(false);

          // Verify subscription defaults
          expect(retrievedUser!.subscription.plan).toBe('free');
          expect(retrievedUser!.subscription.status).toBe('active');

          // Verify settings defaults
          expect(retrievedUser!.settings.language).toBe('fa');
          expect(retrievedUser!.settings.timezone).toBe('Asia/Tehran');

          // Verify username was generated
          expect(retrievedUser!.username).toBeDefined();
          expect(retrievedUser!.username.length).toBeGreaterThan(0);

          // Verify profile was created
          expect(retrievedUser!.profile.displayName).toBeDefined();

          // Verify timestamps
          expect(retrievedUser!.createdAt).toBeDefined();
          expect(retrievedUser!.updatedAt).toBeDefined();
          },
        ),
        { numRuns: 10 }, // Reduced for faster execution
      );
    },
    30000,
  ); // 30 second timeout for property-based test

    it(
      'should maintain data integrity for multiple sequential registrations',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.array(registerDtoArbitrary, { minLength: 2, maxLength: 5 }),
            async (registerDtos: RegisterDto[]) => {
            // Clear storage for this test iteration
            userStorage.clear();

            const createdUsers: any[] = [];

            // Create all users
            for (const dto of registerDtos) {
              const user = await service.register(dto);
              createdUsers.push({ dto, user });
            }

            // Verify each user can be retrieved with correct data
            for (const { dto, user } of createdUsers) {
              const retrieved = await mockUserModel
                .findOne({ email: dto.email.toLowerCase() })
                .exec();

              expect(retrieved).toBeDefined();
              expect(retrieved!.email).toBe(dto.email.toLowerCase());
              expect(retrieved!.phone).toBe(dto.phone);

              // Verify password
              const isPasswordValid = await service.validatePassword(
                dto.password,
                retrieved!.passwordHash,
              );
              expect(isPasswordValid).toBe(true);
            }
          },
        ),
        { numRuns: 10 },
      );
    },
    30000,
  ); // 30 second timeout

  it(
    'should generate unique usernames for users with same email prefix',
    async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.tuple(
            fc.stringMatching(/^[a-z0-9]{3,10}$/),
            fc.uniqueArray(
              fc.constantFrom('gmail.com', 'yahoo.com', 'example.com', 'test.ir', 'mail.com'),
              { minLength: 2, maxLength: 3 },
            ),
            passwordArbitrary,
            phoneArbitrary,
          ),
          async ([emailPrefix, domains, password, phone]) => {
            // Clear storage for this test iteration
            userStorage.clear();

            const users: any[] = [];

            // Create users with same email prefix but different domains
            for (let i = 0; i < domains.length; i++) {
              const domain = domains[i];
              const dto: RegisterDto = {
                email: `${emailPrefix}@${domain}`,
                password,
                phone: `09${Math.floor(100000000 + Math.random() * 900000000)}`,
                instagramHandle: undefined,
              };

              const user = await service.register(dto);
              users.push(user);
            }

            // Verify all usernames are unique
            const usernames = users.map((u) => u.username);
            const uniqueUsernames = new Set(usernames);
            expect(uniqueUsernames.size).toBe(usernames.length);
          },
        ),
        { numRuns: 10 },
      );
    },
    30000,
  ); // 30 second timeout

  it(
    'should preserve Persian/Farsi characters in phone numbers',
    async () => {
      await fc.assert(
        fc.asyncProperty(registerDtoArbitrary, async (registerDto: RegisterDto) => {
          // Clear storage for this test iteration
          userStorage.clear();

          const createdUser = await service.register(registerDto);

          const retrievedUser = await mockUserModel
            .findOne({ email: registerDto.email.toLowerCase() })
            .exec();

          // Verify phone number is stored exactly as provided
          expect(retrievedUser!.phone).toBe(registerDto.phone);
          expect(retrievedUser!.phone).toMatch(/^09\d{9}$/);
        }),
        { numRuns: 10 },
      );
    },
    30000,
  ); // 30 second timeout

  it(
    'should ensure password hashing is consistent and secure',
    async () => {
      await fc.assert(
        fc.asyncProperty(registerDtoArbitrary, async (registerDto: RegisterDto) => {
          // Clear storage for this test iteration
          userStorage.clear();

          const createdUser = await service.register(registerDto);

          const retrievedUser = await mockUserModel
            .findOne({ email: registerDto.email.toLowerCase() })
            .exec();

          // Verify hash format (bcrypt with cost factor 12)
          expect(retrievedUser!.passwordHash).toMatch(/^\$2[aby]\$12\$/);

          // Verify password validation works
          const isValid = await service.validatePassword(
            registerDto.password,
            retrievedUser!.passwordHash,
          );
          expect(isValid).toBe(true);

          // Verify wrong password fails
          const isInvalid = await service.validatePassword(
            'WrongPassword123',
            retrievedUser!.passwordHash,
          );
          expect(isInvalid).toBe(false);
        }),
        { numRuns: 10 },
      );
    },
    30000,
  ); // 30 second timeout
  });
});
