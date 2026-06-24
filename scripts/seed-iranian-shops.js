/**
 * seed-iranian-shops.js
 *
 * Seeds REAL Iranian online shops (gathered from public web sources) into the
 * database, then syncs every product into Typesense so search works end-to-end.
 *
 * For each shop it creates (idempotently):
 *   1. an UNCLAIMED User  (the storefront owner placeholder — same pattern the
 *      claim/marketing flow uses for auto-generated preview stores)
 *   2. a Storefront        (slug = handle, theme/seo/socialLinks populated)
 *   3. real Product docs   (active, priced in IRR)
 *
 * Then it re-syncs ALL products in the DB into the Typesense `products`
 * collection, applying the same Persian normalization the backend uses.
 *
 * Idempotent: re-running updates existing records (matched by username/slug and
 * by product name+userId) instead of creating duplicates.
 *
 * Usage:
 *   node scripts/seed-iranian-shops.js
 *
 * Env (falls back to the docker-dev defaults in packages/backend/.env):
 *   MONGODB_URI, TYPESENSE_HOST, TYPESENSE_PORT, TYPESENSE_PROTOCOL, TYPESENSE_API_KEY
 */

const path = require('path');
const mongoose = require(path.join(__dirname, '../packages/backend/node_modules/mongoose'));
const bcrypt = require(path.join(__dirname, '../packages/backend/node_modules/bcrypt'));
const Typesense = require(path.join(__dirname, '../packages/backend/node_modules/typesense'));
const { randomBytes } = require('crypto');

const SHOPS = require('./iranian-shops.data');

// ─── Config ──────────────────────────────────────────────────────────────────
const MONGODB_URI =
  process.env.MONGODB_URI ||
  'mongodb://pasaj_admin:pasaj_dev_password@localhost:27017/pasaj_dev?authSource=admin';

const TS_CONFIG = {
  nodes: [
    {
      host: process.env.TYPESENSE_HOST || 'localhost',
      port: Number(process.env.TYPESENSE_PORT || 8108),
      protocol: process.env.TYPESENSE_PROTOCOL || 'http',
    },
  ],
  apiKey: process.env.TYPESENSE_API_KEY || 'pasaj_typesense_dev_key',
  connectionTimeoutSeconds: 10,
};

const BCRYPT_COST = 12;

// ─── Persian normalization (mirrors backend persian-text.utils.ts) ─────────────
function preparePersianTextForIndexing(text) {
  if (!text) return '';
  return text
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ە/g, 'ه')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ی')
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/\u200C+/g, '\u200C')
    .replace(/[\u200B\u200D\u200E\u200F\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

// ─── Main ──────────────────────────────────────────────────────────────────
async function run() {
  console.log('→ Connecting to MongoDB:', MONGODB_URI.replace(/\/\/.*@/, '//***@'));
  await mongoose.connect(MONGODB_URI);
  const db = mongoose.connection.db;

  const users = db.collection('users');
  const storefronts = db.collection('storefronts');
  const products = db.collection('products');

  const now = new Date();
  let createdUsers = 0;
  let createdStores = 0;
  let upsertedProducts = 0;

  for (const shop of SHOPS) {
    const handle = shop.username.toLowerCase();

    // 1. User (unclaimed placeholder owner) ───────────────────────────────────
    let user = await users.findOne({ username: handle });
    if (!user) {
      const passwordHash = await bcrypt.hash(randomBytes(24).toString('hex'), BCRYPT_COST);
      const userDoc = {
        email: `unclaimed+${handle}@claim.pasaj.ir`,
        username: handle,
        phone: '00000000000',
        passwordHash,
        unclaimed: true,
        isAdmin: false,
        profile: {
          displayName: shop.displayName,
          bio: shop.bio,
          website: shop.website,
        },
        instagram: { username: handle, verified: false },
        subscription: {
          plan: 'free',
          status: 'active',
          currentPeriodEnd: new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000),
        },
        settings: {
          language: 'fa',
          timezone: 'Asia/Tehran',
          notifications: { email: false, push: false, sms: false },
        },
        createdAt: now,
        updatedAt: now,
      };
      const res = await users.insertOne(userDoc);
      user = { _id: res.insertedId, ...userDoc };
      createdUsers++;
      console.log(`  + user @${handle}`);
    } else {
      console.log(`  = user @${handle} (exists)`);
    }

    // 2. Storefront ───────────────────────────────────────────────────────────
    const existingStore = await storefronts.findOne({ userId: user._id });
    if (!existingStore) {
      const storeDoc = {
        userId: user._id,
        slug: handle,
        theme: {
          primaryColor: shop.primaryColor || '#3B82F6',
          secondaryColor: '#10B981',
          backgroundColor: '#FFFFFF',
          textColor: '#1F2937',
          fontFamily: 'Vazir',
          layout: 'grid',
          gridColumns: 3,
        },
        branding: { showPoweredBy: true },
        seo: {
          title: `فروشگاه ${shop.displayName}`,
          description: shop.seoDescription || `فروشگاه آنلاین ${shop.displayName}`,
          keywords: shop.keywords || [],
        },
        socialLinks: {
          instagram: shop.instagram,
          website: shop.website,
        },
        settings: {
          showProductPrices: true,
          showViewCounts: true,
          enableSearch: true,
          enableFilters: true,
          contactInfo: {},
        },
        analytics: { totalViews: 0, uniqueVisitors: 0, averageSessionDuration: 0 },
        createdAt: now,
        updatedAt: now,
      };
      await storefronts.insertOne(storeDoc);
      createdStores++;
      console.log(`    + storefront /${handle}`);
    } else {
      // keep social links / seo fresh on re-run
      await storefronts.updateOne(
        { _id: existingStore._id },
        {
          $set: {
            'socialLinks.instagram': shop.instagram,
            'socialLinks.website': shop.website,
            'seo.description': shop.seoDescription || existingStore.seo?.description,
            'seo.keywords': shop.keywords || existingStore.seo?.keywords || [],
            updatedAt: now,
          },
        },
      );
      console.log(`    = storefront /${handle} (exists, refreshed)`);
    }

    // 3. Products ───────────────────────────────────────────────────────────
    for (const p of shop.products) {
      const base = {
        userId: user._id,
        name: p.name,
        description: p.description || `${p.name} — ${shop.displayName}`,
        price: p.price,
        currency: 'IRR',
        images: [],
        variants: [],
        inventory: { tracked: false, allowBackorder: false },
        category: p.category,
        tags: p.tags || [],
        externalLinks: [
          { type: 'website', url: shop.website },
          { type: 'instagram', url: shop.instagram },
        ],
        purchaseLinks: [
          { label: shop.displayName, url: shop.website, platform: 'website' },
        ],
        status: 'active',
        analytics: { views: 0, clicks: 0, conversionRate: 0 },
        updatedAt: now,
      };
      if (p.compareAt) base.compareAtPrice = p.compareAt;

      const r = await products.updateOne(
        { userId: user._id, name: p.name },
        { $set: base, $setOnInsert: { createdAt: now } },
        { upsert: true },
      );
      if (r.upsertedCount || r.modifiedCount) upsertedProducts++;
    }
    console.log(`    • ${shop.products.length} products synced`);
  }

  console.log(
    `\n✓ DB seed complete — users +${createdUsers}, storefronts +${createdStores}, products synced ${upsertedProducts}`,
  );

  // 4. Sync ALL products into Typesense ──────────────────────────────────────
  await syncAllProductsToTypesense(products);

  await mongoose.disconnect();
  console.log('\n✅ All done. Shops + products are in MongoDB and synced to Typesense search.');
  process.exit(0);
}

async function syncAllProductsToTypesense(productsCol) {
  console.log('\n→ Syncing all products to Typesense...');
  const client = new Typesense.Client(TS_CONFIG);

  // Make sure the products collection exists (matches backend typesense.schemas.ts)
  const schema = {
    name: 'products',
    fields: [
      { name: 'id', type: 'string', facet: false },
      { name: 'userId', type: 'string', facet: true },
      { name: 'name', type: 'string', facet: false, locale: 'fa' },
      { name: 'description', type: 'string', facet: false, locale: 'fa' },
      { name: 'price', type: 'float', facet: true },
      { name: 'category', type: 'string', facet: true, locale: 'fa' },
      { name: 'tags', type: 'string[]', facet: true, locale: 'fa', optional: true },
      { name: 'status', type: 'string', facet: true },
      { name: 'sku', type: 'string', facet: false, optional: true },
    ],
    default_sorting_field: 'price',
  };

  try {
    await client.collections('products').retrieve();
  } catch (err) {
    if (err.httpStatus === 404) {
      await client.collections().create(schema);
      console.log('  + created Typesense "products" collection');
    } else {
      throw err;
    }
  }

  const all = await productsCol.find({}).toArray();
  const docs = all.map((p) => ({
    id: p._id.toString(),
    userId: p.userId.toString(),
    name: preparePersianTextForIndexing(p.name),
    description: preparePersianTextForIndexing(p.description || ''),
    price: p.price,
    category: preparePersianTextForIndexing(p.category || ''),
    tags: (p.tags || []).map(preparePersianTextForIndexing),
    status: p.status || 'active',
    ...(p.sku ? { sku: p.sku } : {}),
  }));

  if (docs.length === 0) {
    console.log('  (no products to index)');
    return;
  }

  const result = await client
    .collections('products')
    .documents()
    .import(docs, { action: 'upsert' });

  const failed = result.filter((r) => r.success === false);
  console.log(`  ✓ Indexed ${docs.length - failed.length}/${docs.length} products into Typesense`);
  if (failed.length) {
    console.log('  ! some docs failed:', failed.slice(0, 3));
  }
}

run().catch((err) => {
  console.error('✗ Seed failed:', err);
  process.exit(1);
});
