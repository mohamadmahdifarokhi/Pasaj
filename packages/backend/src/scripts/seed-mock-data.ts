#!/usr/bin/env ts-node
/**
 * seed-mock-data.ts
 *
 * Seeds the development database with mock data:
 *   - 1 admin user (isAdmin: true, enterprise plan)
 *   - 1 regular user (isAdmin: false, free plan)
 *   - a couple of extra demo users
 *   - storefronts, products, and content owned by the seeded users
 *
 * Documents are inserted at the collection level (bypassing Mongoose
 * validation) which mirrors the existing src/test-utils/seed-test-database.ts
 * approach. Passwords are hashed with bcrypt cost factor 12 to match
 * AuthService (BCRYPT_COST_FACTOR = 12).
 *
 * Usage (inside backend container, MONGODB_URI already set):
 *   npx ts-node src/scripts/seed-mock-data.ts
 *
 * Usage (from host against the dev DB):
 *   MONGODB_URI="mongodb://pasaj_admin:pasaj_dev_password@localhost:27019/pasaj_dev?authSource=admin" \
 *     npx ts-node src/scripts/seed-mock-data.ts
 */

import { connect, connection, Connection, Types } from 'mongoose';
import * as bcrypt from 'bcrypt';

const BCRYPT_COST = 12;
const now = () => new Date();
const daysFromNow = (d: number) => new Date(Date.now() + d * 24 * 60 * 60 * 1000);

interface SeedUserSpec {
  email: string;
  password: string;
  username: string;
  displayName: string;
  phone: string;
  bio?: string;
  isAdmin: boolean;
  plan: 'free' | 'pro' | 'enterprise';
  instagramUsername?: string;
  instagramVerified?: boolean;
}

const USERS: SeedUserSpec[] = [
  {
    email: 'admin@pasaj.ir',
    password: 'Admin@Pasaj1403',
    username: 'admin',
    displayName: 'مدیر سیستم',
    phone: '+989000000000',
    bio: 'مدیر سیستم پاساژ',
    isAdmin: true,
    plan: 'enterprise',
  },
  {
    email: 'user@pasaj.ir',
    password: 'User@Pasaj1403',
    username: 'user',
    displayName: 'کاربر نمونه',
    phone: '+989120000001',
    bio: 'فروشگاه پوشاک و اکسسوری',
    isAdmin: false,
    plan: 'free',
    instagramUsername: 'pasaj_user',
    instagramVerified: true,
  },
  {
    email: 'sara@pasaj.ir',
    password: 'Sara@Pasaj1403',
    username: 'sara_shop',
    displayName: 'سارا استایل',
    phone: '+989120000002',
    bio: 'بوتیک لباس زنانه',
    isAdmin: false,
    plan: 'pro',
    instagramUsername: 'sara_style',
    instagramVerified: true,
  },
  {
    email: 'reza@pasaj.ir',
    password: 'Reza@Pasaj1403',
    username: 'reza_kicks',
    displayName: 'رضا اسنیکرز',
    phone: '+989120000003',
    bio: 'فروش کفش ورزشی اورجینال',
    isAdmin: false,
    plan: 'free',
    instagramUsername: 'reza_kicks',
    instagramVerified: false,
  },
];

interface ProductSpec {
  name: string;
  description: string;
  price: number;
  category: string;
  tags: string[];
  compareAtPrice?: number;
  status: 'active' | 'draft' | 'archived';
}

const PRODUCTS_BY_USER: Record<string, ProductSpec[]> = {
  user: [
    { name: 'پیراهن مجلسی زنانه', description: 'پیراهن مجلسی بلند با پارچه مخمل', price: 1850000, compareAtPrice: 2200000, category: 'clothing', tags: ['formal', 'women', 'velvet'], status: 'active' },
    { name: 'کیف دستی چرمی', description: 'کیف دستی چرم طبیعی دست‌دوز', price: 1200000, category: 'accessories', tags: ['leather', 'bag', 'handmade'], status: 'active' },
    { name: 'شال نخی طرح‌دار', description: 'شال نخی با طرح‌های مدرن', price: 320000, category: 'accessories', tags: ['scarf', 'cotton'], status: 'draft' },
  ],
  sara_shop: [
    { name: 'مانتو تابستانه', description: 'مانتو نخی سبک مناسب تابستان', price: 980000, compareAtPrice: 1150000, category: 'clothing', tags: ['summer', 'women', 'manteau'], status: 'active' },
    { name: 'دامن پلیسه', description: 'دامن پلیسه بلند رنگ کرم', price: 740000, category: 'clothing', tags: ['skirt', 'women'], status: 'active' },
  ],
  reza_kicks: [
    { name: 'کفش رانینگ نایک', description: 'کفش مخصوص دویدن، اورجینال', price: 3200000, compareAtPrice: 3800000, category: 'footwear', tags: ['sport', 'running', 'nike'], status: 'active' },
    { name: 'کتانی روزمره', description: 'کتانی راحتی برای استفاده روزمره', price: 1450000, category: 'footwear', tags: ['casual', 'sneakers'], status: 'active' },
  ],
};

interface ContentSpec {
  title: string;
  type: 'video' | 'image';
  tags: string[];
  sizeBytes: number;
}

const CONTENT_BY_USER: Record<string, ContentSpec[]> = {
  user: [
    { title: 'معرفی کالکشن پاییزه', type: 'video', tags: ['fashion', 'autumn'], sizeBytes: 45 * 1024 * 1024 },
    { title: 'عکس محصول جدید', type: 'image', tags: ['product', 'new'], sizeBytes: 3 * 1024 * 1024 },
  ],
  sara_shop: [
    { title: 'ریلز استایل روزانه', type: 'video', tags: ['ootd', 'reel'], sizeBytes: 28 * 1024 * 1024 },
  ],
  reza_kicks: [
    { title: 'آنباکسینگ کفش', type: 'video', tags: ['unboxing', 'sneakers'], sizeBytes: 60 * 1024 * 1024 },
  ],
};

function storefrontTheme() {
  return {
    primaryColor: '#3B82F6',
    secondaryColor: '#10B981',
    backgroundColor: '#FFFFFF',
    textColor: '#1F2937',
    fontFamily: 'Vazir',
    layout: 'grid',
    gridColumns: 3,
  };
}

async function seed(conn: Connection) {
  const users = conn.collection('users');
  const products = conn.collection('products');
  const content = conn.collection('content');
  const storefronts = conn.collection('storefronts');

  // Clear only the documents we manage (by the emails/usernames we seed),
  // so we don't wipe unrelated data that may already exist.
  const seedEmails = USERS.map((u) => u.email);
  const existing = await users.find({ email: { $in: seedEmails } }).toArray();
  const existingIds = existing.map((u) => u._id);
  if (existingIds.length) {
    await products.deleteMany({ userId: { $in: existingIds } });
    await products.deleteMany({ userId: { $in: existingIds.map((id) => id.toString()) } });
    await content.deleteMany({ userId: { $in: existingIds } });
    await content.deleteMany({ userId: { $in: existingIds.map((id) => id.toString()) } });
    await storefronts.deleteMany({ userId: { $in: existingIds } });
    await users.deleteMany({ email: { $in: seedEmails } });
  }

  const userIdByUsername: Record<string, Types.ObjectId> = {};

  for (const u of USERS) {
    const passwordHash = await bcrypt.hash(u.password, BCRYPT_COST);
    const _id = new Types.ObjectId();
    userIdByUsername[u.username] = _id;

    await users.insertOne({
      _id,
      email: u.email,
      username: u.username,
      phone: u.phone,
      phoneVerified: true,
      emailVerified: true,
      passwordHash,
      profile: {
        displayName: u.displayName,
        bio: u.bio,
      },
      instagram: {
        username: u.instagramUsername,
        verified: !!u.instagramVerified,
        verifiedAt: u.instagramVerified ? now() : undefined,
      },
      subscription: {
        plan: u.plan,
        status: 'active',
        currentPeriodEnd: u.plan === 'enterprise' ? daysFromNow(365 * 100) : daysFromNow(30),
      },
      settings: {
        language: 'fa',
        timezone: 'Asia/Tehran',
        notifications: { email: true, push: true, sms: false },
      },
      isAdmin: u.isAdmin,
      lastLoginAt: now(),
      createdAt: now(),
      updatedAt: now(),
    });
  }

  // Storefronts + products + content for non-admin users that have product data
  let productCount = 0;
  let contentCount = 0;
  let storefrontCount = 0;

  for (const u of USERS) {
    if (u.isAdmin) continue;
    const ownerId = userIdByUsername[u.username];

    await storefronts.insertOne({
      userId: ownerId,
      slug: u.username,
      theme: storefrontTheme(),
      branding: { showPoweredBy: true },
      seo: {
        title: u.displayName,
        description: u.bio || `فروشگاه ${u.displayName}`,
        keywords: ['پاساژ', 'فروشگاه', u.displayName],
      },
      socialLinks: u.instagramUsername ? { instagram: `https://instagram.com/${u.instagramUsername}` } : {},
      settings: {
        showProductPrices: true,
        showViewCounts: true,
        enableSearch: true,
        enableFilters: true,
        contactInfo: { email: u.email, phone: u.phone },
      },
      analytics: { totalViews: Math.floor(Math.random() * 5000), uniqueVisitors: Math.floor(Math.random() * 2000), averageSessionDuration: 90 },
      createdAt: now(),
      updatedAt: now(),
    });
    storefrontCount++;

    const productSpecs = PRODUCTS_BY_USER[u.username] || [];
    for (const p of productSpecs) {
      await products.insertOne({
        userId: ownerId,
        name: p.name,
        description: p.description,
        price: p.price,
        currency: 'IRR',
        compareAtPrice: p.compareAtPrice,
        images: [`https://cdn.pasaj.ir/mock/products/${u.username}-${productCount}.jpg`],
        variants: [],
        inventory: { tracked: true, quantity: 25 + Math.floor(Math.random() * 75), allowBackorder: false },
        category: p.category,
        tags: p.tags,
        linkedContent: [],
        externalLinks: u.instagramUsername
          ? [{ type: 'instagram', url: `https://instagram.com/${u.instagramUsername}` }]
          : [],
        purchaseLinks: [],
        status: p.status,
        seo: {},
        analytics: { views: Math.floor(Math.random() * 800), clicks: Math.floor(Math.random() * 200), conversionRate: 0 },
        createdAt: now(),
        updatedAt: now(),
      });
      productCount++;
    }

    const contentSpecs = CONTENT_BY_USER[u.username] || [];
    for (const c of contentSpecs) {
      await content.insertOne({
        userId: ownerId,
        type: c.type,
        title: c.title,
        description: `توضیحات برای ${c.title}`,
        source: 'upload',
        media: {
          original: {
            url: `https://cdn.pasaj.ir/mock/content/${u.username}-${contentCount}.${c.type === 'video' ? 'mp4' : 'jpg'}`,
            cdnUrl: `https://cdn.pasaj.ir/mock/content/${u.username}-${contentCount}.${c.type === 'video' ? 'mp4' : 'jpg'}`,
            size: c.sizeBytes,
          },
          thumbnail: `https://cdn.pasaj.ir/mock/content/${u.username}-${contentCount}-thumb.jpg`,
        },
        metadata: {
          duration: c.type === 'video' ? 90 : undefined,
          resolution: { width: 1080, height: 1920 },
          size: c.sizeBytes,
          format: c.type === 'video' ? 'mp4' : 'jpeg',
        },
        products: [],
        tags: c.tags,
        status: 'ready',
        visibility: 'public',
        analytics: { views: Math.floor(Math.random() * 3000), uniqueViews: Math.floor(Math.random() * 1500), likes: Math.floor(Math.random() * 400), comments: Math.floor(Math.random() * 80), saves: Math.floor(Math.random() * 120), shares: Math.floor(Math.random() * 60) },
        publishedAt: now(),
        createdAt: now(),
        updatedAt: now(),
      });
      contentCount++;
    }
  }

  return {
    users: USERS.length,
    storefronts: storefrontCount,
    products: productCount,
    content: contentCount,
  };
}

if (require.main === module) {
  (async () => {
    const uri =
      process.env.MONGODB_URI ||
      'mongodb://pasaj_admin:pasaj_dev_password@localhost:27019/pasaj_dev?authSource=admin';

    console.log('\n══════════════════════════════════════════');
    console.log('  پاساژ — ساخت داده‌های نمونه (mock data)');
    console.log('══════════════════════════════════════════');
    console.log(`  MongoDB: ${uri}\n`);

    await connect(uri);
    const result = await seed(connection);

    console.log('✅ داده‌های نمونه ساخته شد:');
    console.log(`   • کاربران:    ${result.users} (شامل ۱ ادمین)`);
    console.log(`   • فروشگاه‌ها:  ${result.storefronts}`);
    console.log(`   • محصولات:    ${result.products}`);
    console.log(`   • محتوا:      ${result.content}\n`);

    console.log('  حساب‌های ورود:');
    console.log('  ┌──────────────────────────────────────────────┐');
    console.log('  │  ادمین:  admin@pasaj.ir  /  Admin@Pasaj1403    │');
    console.log('  │  کاربر:  user@pasaj.ir   /  User@Pasaj1403     │');
    console.log('  └──────────────────────────────────────────────┘\n');

    await connection.close();
    console.log('🔌 اتصال بسته شد.\n');
  })().catch((err) => {
    console.error('\n❌ خطا در seeding:', err?.message || err);
    process.exit(1);
  });
}

export { seed };
