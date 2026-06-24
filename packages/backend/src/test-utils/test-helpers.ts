/**
 * Test helper utilities for Pasaj backend integration tests.
 *
 * Provides factory functions for creating test NestJS applications,
 * users, and content records backed by an in-memory MongoDB instance.
 */

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { MongooseModule } from '@nestjs/mongoose';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Connection } from 'mongoose';
import * as bcrypt from 'bcrypt';

import { connectTestDatabase, disconnectTestDatabase, cleanTestDatabase } from './test-database';
import { UserSchema } from '../schemas/user.schema';
import { ContentSchema } from '../schemas/content.schema';
import { ProductSchema } from '../schemas/product.schema';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface TestAppContext {
  app: INestApplication;
  module: TestingModule;
  mongoUri: string;
  connection: Connection;
  cleanup: () => Promise<void>;
}

export interface CreateTestUserOptions {
  email?: string;
  password?: string;
  username?: string;
  displayName?: string;
  plan?: 'free' | 'starter' | 'growth' | 'enterprise';
  instagramUsername?: string;
  instagramVerified?: boolean;
}

export interface CreateTestContentOptions {
  userId: string;
  type?: 'video' | 'image';
  title?: string;
  description?: string;
  status?: 'processing' | 'ready' | 'failed';
  visibility?: 'public' | 'private' | 'unlisted';
  tags?: string[];
  fileSizeBytes?: number;
}

export interface CreateTestProductOptions {
  userId: string;
  name?: string;
  description?: string;
  price?: number;
  currency?: 'IRR' | 'USD';
  status?: 'active' | 'draft' | 'archived';
  tags?: string[];
  category?: string;
}

// ─── Counter for unique test data ─────────────────────────────────────────────

let _counter = 0;
function nextId(): number {
  return ++_counter;
}

// ─── createTestApp ─────────────────────────────────────────────────────────────

/**
 * Bootstrap a minimal NestJS testing application connected to an in-memory
 * MongoDB instance.  Pass additional module metadata (imports, providers,
 * controllers) to extend the default setup.
 *
 * @example
 * const ctx = await createTestApp({ imports: [AuthModule] });
 * // ... run tests ...
 * await ctx.cleanup();
 */
export async function createTestApp(
  extraModuleMetadata: Partial<Parameters<typeof Test.createTestingModule>[0]> = {},
): Promise<TestAppContext> {
  const { uri, connection } = await connectTestDatabase();

  const { imports: extraImports = [], ...rest } = extraModuleMetadata;

  const moduleRef = await Test.createTestingModule({
    imports: [
      MongooseModule.forRoot(uri),
      MongooseModule.forFeature([
        { name: 'User', schema: UserSchema },
        { name: 'Content', schema: ContentSchema },
        { name: 'Product', schema: ProductSchema },
      ]),
      ...(extraImports as any[]),
    ],
    ...rest,
  }).compile();

  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true,
    }),
  );
  await app.init();

  const cleanup = async () => {
    await app.close();
    await disconnectTestDatabase();
  };

  return { app, module: moduleRef, mongoUri: uri, connection, cleanup };
}

// ─── createTestUser ────────────────────────────────────────────────────────────

/**
 * Insert a test user document directly into the database.
 * Returns the plain object representation (including _id as string `id`).
 */
export async function createTestUser(
  model: Model<any>,
  options: CreateTestUserOptions = {},
): Promise<Record<string, any>> {
  const n = nextId();
  const {
    email = `testuser${n}@example.com`,
    password = 'TestPassword123!',
    username = `testuser${n}`,
    displayName = `Test User ${n}`,
    plan = 'free',
    instagramUsername,
    instagramVerified = false,
  } = options;

  const passwordHash = await bcrypt.hash(password, 10);

  const doc = await model.create({
    email,
    passwordHash,
    phone: `+9891${String(n).padStart(8, '0')}`,
    profile: {
      displayName,
      username,
    },
    instagram: {
      username: instagramUsername,
      verified: instagramVerified,
      verifiedAt: instagramVerified ? new Date() : undefined,
    },
    subscription: {
      plan,
      status: 'active',
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
    settings: {
      language: 'fa',
      timezone: 'Asia/Tehran',
      notifications: {
        email: true,
        push: false,
        sms: false,
      },
    },
  });

  return { ...doc.toObject(), id: doc._id.toString() };
}

// ─── createTestContent ─────────────────────────────────────────────────────────

/**
 * Insert a test content document directly into the database.
 * Returns the plain object representation (including _id as string `id`).
 */
export async function createTestContent(
  model: Model<any>,
  options: CreateTestContentOptions,
): Promise<Record<string, any>> {
  const n = nextId();
  const {
    userId,
    type = 'video',
    title = `Test Content ${n}`,
    description = `Description for test content ${n}`,
    status = 'ready',
    visibility = 'public',
    tags = [],
    fileSizeBytes = 1024 * 1024 * 10, // 10 MB default
  } = options;

  const doc = await model.create({
    userId,
    type,
    title,
    description,
    source: 'upload',
    media: {
      original: {
        url: `https://cdn.example.com/test/${n}.${type === 'video' ? 'mp4' : 'jpg'}`,
        cdnUrl: `https://cdn.example.com/test/${n}.${type === 'video' ? 'mp4' : 'jpg'}`,
        size: fileSizeBytes,
      },
      thumbnail: `https://cdn.example.com/test/${n}-thumb.jpg`,
    },
    metadata: {
      duration: type === 'video' ? 60 : undefined,
      resolution: { width: 1920, height: 1080 },
      size: fileSizeBytes,
      format: type === 'video' ? 'mp4' : 'jpeg',
    },
    products: [],
    tags,
    status,
    visibility,
    analytics: {
      views: 0,
      uniqueViews: 0,
    },
  });

  return { ...doc.toObject(), id: doc._id.toString() };
}

// ─── createTestProduct ─────────────────────────────────────────────────────────

/**
 * Insert a test product document directly into the database.
 * Returns the plain object representation (including _id as string `id`).
 */
export async function createTestProduct(
  model: Model<any>,
  options: CreateTestProductOptions,
): Promise<Record<string, any>> {
  const n = nextId();
  const {
    userId,
    name = `Test Product ${n}`,
    description = `Description for test product ${n}`,
    price = 100000,
    currency = 'IRR',
    status = 'active',
    tags = [],
    category = 'general',
  } = options;

  const doc = await model.create({
    userId,
    name,
    description,
    price,
    currency,
    compareAtPrice: undefined,
    images: [`https://cdn.example.com/products/${n}.jpg`],
    variants: [],
    inventory: {
      tracked: false,
      allowBackorder: false,
    },
    category,
    tags,
    linkedContent: [],
    externalLinks: [],
    status,
    seo: {},
    analytics: {
      views: 0,
      clicks: 0,
      conversionRate: 0,
    },
  });

  return { ...doc.toObject(), id: doc._id.toString() };
}

// ─── getTestModel ──────────────────────────────────────────────────────────────

/**
 * Retrieve a Mongoose model from a compiled NestJS testing module.
 */
export function getTestModel(module: TestingModule, modelName: string): Model<any> {
  return module.get<Model<any>>(getModelToken(modelName));
}

// ─── cleanDatabase ─────────────────────────────────────────────────────────────

/**
 * Remove all documents from every collection in the test database.
 * Useful in `beforeEach` / `afterEach` hooks to keep tests isolated.
 */
export async function cleanDatabase(connection: Connection): Promise<void> {
  await cleanTestDatabase(connection);
}
