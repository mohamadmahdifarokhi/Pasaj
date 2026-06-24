/**
 * Test database seeding script.
 *
 * Populates the test MongoDB instance with a representative set of fixtures
 * so integration tests can run against realistic data without setting up
 * every document from scratch.
 *
 * Usage:
 *   npx ts-node src/test-utils/seed-test-database.ts
 *
 * Or from within a test suite:
 *   import { seedTestDatabase } from '../test-utils/seed-test-database';
 *   await seedTestDatabase(connection);
 */

import { Connection, Model } from 'mongoose';
import * as bcrypt from 'bcrypt';

// ─── Seed data definitions ─────────────────────────────────────────────────────

const SEED_USERS = [
  {
    email: 'alice@example.com',
    password: 'AlicePass123!',
    username: 'alice',
    displayName: 'Alice (آلیس)',
    plan: 'growth',
    instagramUsername: 'alice_ig',
    instagramVerified: true,
  },
  {
    email: 'bob@example.com',
    password: 'BobPass123!',
    username: 'bob',
    displayName: 'Bob (باب)',
    plan: 'starter',
    instagramUsername: 'bob_ig',
    instagramVerified: false,
  },
  {
    email: 'carol@example.com',
    password: 'CarolPass123!',
    username: 'carol',
    displayName: 'Carol (کارول)',
    plan: 'free',
    instagramUsername: undefined,
    instagramVerified: false,
  },
];

// ─── seedTestDatabase ──────────────────────────────────────────────────────────

/**
 * Seed the test database with fixture data.
 *
 * @param connection - Active Mongoose connection to the test database.
 * @returns An object containing the seeded documents keyed by type.
 */
export async function seedTestDatabase(connection: Connection): Promise<{
  users: Record<string, any>[];
  contents: Record<string, any>[];
  products: Record<string, any>[];
}> {
  const userCollection = connection.collection('users');
  const contentCollection = connection.collection('contents');
  const productCollection = connection.collection('products');

  // Clear existing data
  await userCollection.deleteMany({});
  await contentCollection.deleteMany({});
  await productCollection.deleteMany({});

  // ── Seed users ──────────────────────────────────────────────────────────────
  const seededUsers: Record<string, any>[] = [];

  for (const userData of SEED_USERS) {
    const passwordHash = await bcrypt.hash(userData.password, 10);
    const result = await userCollection.insertOne({
      email: userData.email,
      passwordHash,
      phone: `+98910000000${seededUsers.length}`,
      profile: {
        displayName: userData.displayName,
        username: userData.username,
      },
      instagram: {
        username: userData.instagramUsername,
        verified: userData.instagramVerified,
        verifiedAt: userData.instagramVerified ? new Date() : undefined,
      },
      subscription: {
        plan: userData.plan,
        status: 'active',
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
      settings: {
        language: 'fa',
        timezone: 'Asia/Tehran',
        notifications: { email: true, push: false, sms: false },
      },
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    seededUsers.push({ ...userData, _id: result.insertedId, id: result.insertedId.toString() });
  }

  // ── Seed content ────────────────────────────────────────────────────────────
  const seededContents: Record<string, any>[] = [];
  const contentFixtures = [
    { title: 'ویدیوی اول', type: 'video', tags: ['fashion', 'style'], fileSizeBytes: 50 * 1024 * 1024 },
    { title: 'تصویر محصول', type: 'image', tags: ['product', 'sale'], fileSizeBytes: 2 * 1024 * 1024 },
    { title: 'ریلز هفتگی', type: 'video', tags: ['weekly', 'reel'], fileSizeBytes: 30 * 1024 * 1024 },
  ];

  for (let i = 0; i < contentFixtures.length; i++) {
    const fixture = contentFixtures[i];
    const owner = seededUsers[i % seededUsers.length];
    const result = await contentCollection.insertOne({
      userId: owner._id.toString(),
      type: fixture.type,
      title: fixture.title,
      description: `توضیحات برای ${fixture.title}`,
      source: 'upload',
      media: {
        original: {
          url: `https://cdn.example.com/seed/${i}.${fixture.type === 'video' ? 'mp4' : 'jpg'}`,
          cdnUrl: `https://cdn.example.com/seed/${i}.${fixture.type === 'video' ? 'mp4' : 'jpg'}`,
          size: fixture.fileSizeBytes,
        },
        thumbnail: `https://cdn.example.com/seed/${i}-thumb.jpg`,
      },
      metadata: {
        duration: fixture.type === 'video' ? 120 : undefined,
        resolution: { width: 1920, height: 1080 },
        size: fixture.fileSizeBytes,
        format: fixture.type === 'video' ? 'mp4' : 'jpeg',
      },
      products: [],
      tags: fixture.tags,
      status: 'ready',
      visibility: 'public',
      analytics: { views: Math.floor(Math.random() * 1000), uniqueViews: Math.floor(Math.random() * 500) },
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    seededContents.push({ ...fixture, _id: result.insertedId, id: result.insertedId.toString() });
  }

  // ── Seed products ───────────────────────────────────────────────────────────
  const seededProducts: Record<string, any>[] = [];
  const productFixtures = [
    { name: 'پیراهن مجلسی', price: 850000, category: 'clothing', tags: ['formal', 'women'] },
    { name: 'کیف چرمی', price: 1200000, category: 'accessories', tags: ['leather', 'bag'] },
    { name: 'کفش ورزشی', price: 650000, category: 'footwear', tags: ['sport', 'running'] },
  ];

  for (let i = 0; i < productFixtures.length; i++) {
    const fixture = productFixtures[i];
    const owner = seededUsers[i % seededUsers.length];
    const result = await productCollection.insertOne({
      userId: owner._id.toString(),
      name: fixture.name,
      description: `توضیحات برای ${fixture.name}`,
      price: fixture.price,
      currency: 'IRR',
      images: [`https://cdn.example.com/products/seed-${i}.jpg`],
      variants: [],
      inventory: { tracked: true, quantity: 50, allowBackorder: false },
      category: fixture.category,
      tags: fixture.tags,
      linkedContent: [],
      externalLinks: [],
      status: 'active',
      seo: {},
      analytics: { views: 0, clicks: 0, conversionRate: 0 },
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    seededProducts.push({ ...fixture, _id: result.insertedId, id: result.insertedId.toString() });
  }

  console.log(
    `✓ Seeded test database: ${seededUsers.length} users, ${seededContents.length} contents, ${seededProducts.length} products`,
  );

  return { users: seededUsers, contents: seededContents, products: seededProducts };
}

// ─── CLI entry point ───────────────────────────────────────────────────────────

if (require.main === module) {
  (async () => {
    const { connect } = await import('mongoose');
    const uri =
      process.env.TEST_MONGODB_URI ||
      'mongodb://pasaj_admin:pasaj_dev_password@localhost:27017/pasaj_test?authSource=admin';

    console.log(`Connecting to ${uri} …`);
    const conn = await connect(uri);
    await seedTestDatabase(conn.connection);
    await conn.disconnect();
    console.log('Done.');
  })().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
