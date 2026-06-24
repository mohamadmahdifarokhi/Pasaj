/**
 * register-iranian-shops.js
 *
 * Creates a GENUINE, login-capable account for each real Iranian shop by
 * calling the real backend API:  POST /api/auth/register
 *
 * The register endpoint (auth.service.register) hashes the password with
 * bcrypt(12), creates a Free-tier user AND auto-creates a default storefront —
 * exactly the same path a real signup takes. We then:
 *   - enrich the auto-created storefront (bio, theme, SEO, social links)
 *   - insert the shop's real products (Mongo, matched by name → idempotent)
 *   - publish a public feed `content` post per product (so it shows on the
 *     landing explore grid)
 *   - sync all products to Typesense search
 *
 * Login credentials for every account are written to scripts/shop-accounts.json
 * so you can actually log in as any shop.
 *
 * Usage:
 *   node scripts/register-iranian-shops.js
 *
 * Env: API_BASE (default http://localhost:3001), MONGODB_URI, TYPESENSE_*
 */

const path = require('path');
const fs = require('fs');
const mongoose = require(path.join(__dirname, '../packages/backend/node_modules/mongoose'));
const Typesense = require(path.join(__dirname, '../packages/backend/node_modules/typesense'));

const SHOPS = require('./iranian-shops-batch2.data');

const API_BASE = process.env.API_BASE || 'http://localhost:3001';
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

// Every seeded account uses this password (meets the RegisterDto policy:
// >=8 chars, upper + lower + digit). Stored in shop-accounts.json too.
const DEFAULT_PASSWORD = 'PasajShop1';

function emailFor(handle) {
  // username is derived from the email prefix → keep it = handle so the
  // storefront slug becomes the shop handle.
  return `${handle}@shops.pasaj.ir`;
}

// A valid-looking Iranian mobile number (passes /^(\+98|0)?9\d{9}$/).
function phoneFor(i) {
  return '09' + String(120000000 + i).padStart(9, '0').slice(0, 9);
}

function preparePersianTextForIndexing(text) {
  if (!text) return '';
  return text
    .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/ە/g, 'ه')
    .replace(/[أإآ]/g, 'ا').replace(/ؤ/g, 'و').replace(/ئ/g, 'ی')
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/\u200C+/g, '\u200C')
    .replace(/[\u200B\u200D\u200E\u200F\uFEFF]/g, '')
    .replace(/\s+/g, ' ').trim().toLowerCase();
}

function imageFor(seed) {
  return `https://picsum.photos/seed/${encodeURIComponent(seed).replace(/%/g, '')}/800/1000`;
}

async function registerViaApi(shop, i) {
  const email = emailFor(shop.username);
  const body = {
    email,
    password: DEFAULT_PASSWORD,
    phone: phoneFor(i),
    instagramHandle: shop.username,
  };
  const res = await fetch(`${API_BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (res.status === 201) {
    const data = await res.json();
    return { created: true, email, user: data };
  }

  // Already registered → treat as success (idempotent re-run).
  const text = await res.text();
  if (res.status === 409) {
    return { created: false, email, conflict: true };
  }
  throw new Error(`register @${shop.username} failed (${res.status}): ${text}`);
}

async function run() {
  console.log(`→ Registering shops via real API at ${API_BASE}/api/auth/register\n`);

  // Make sure the API is reachable first.
  try {
    const ping = await fetch(`${API_BASE}/api/content/explore?limit=1`);
    if (!ping.ok) throw new Error(`status ${ping.status}`);
  } catch (e) {
    console.error(`✗ Backend API not reachable at ${API_BASE} (${e.message}). Is pasaj-backend up?`);
    process.exit(1);
  }

  const accounts = [];
  let i = 0;
  for (const shop of SHOPS) {
    i++;
    try {
      const r = await registerViaApi(shop, i);
      console.log(`  ${r.created ? '+' : '='} @${shop.username}  (${r.email})${r.conflict ? ' [exists]' : ''}`);
      accounts.push({ shop: shop.displayName, username: shop.username, email: r.email, password: DEFAULT_PASSWORD });
    } catch (err) {
      console.error(`  ! @${shop.username}: ${err.message}`);
    }
  }

  // ── Now enrich storefronts + products + content directly in Mongo ──────────
  await mongoose.connect(MONGODB_URI);
  const db = mongoose.connection.db;
  const users = db.collection('users');
  const storefronts = db.collection('storefronts');
  const products = db.collection('products');
  const content = db.collection('content');
  const now = new Date();

  let productCount = 0;
  let contentCount = 0;

  for (const shop of SHOPS) {
    const handle = shop.username.toLowerCase();
    const user = await users.findOne({ username: handle });
    if (!user) {
      console.log(`  ! @${handle} user not found after register — skipping enrichment`);
      continue;
    }

    // Enrich the auto-created storefront
    await storefronts.updateOne(
      { userId: user._id },
      {
        $set: {
          'theme.primaryColor': shop.primaryColor || '#3B82F6',
          'seo.title': `فروشگاه ${shop.displayName}`,
          'seo.description': shop.seoDescription || `فروشگاه آنلاین ${shop.displayName}`,
          'seo.keywords': shop.keywords || [],
          'socialLinks.instagram': shop.instagram,
          'socialLinks.website': shop.website,
          updatedAt: now,
        },
      },
    );

    // Enrich the user profile with bio/website/displayName
    await users.updateOne(
      { _id: user._id },
      {
        $set: {
          'profile.displayName': shop.displayName,
          'profile.bio': shop.bio,
          'profile.website': shop.website,
          updatedAt: now,
        },
      },
    );

    // Products (idempotent on userId+name)
    let idx = 0;
    for (const p of shop.products) {
      idx++;
      const productDoc = {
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
        purchaseLinks: [{ label: shop.displayName, url: shop.website, platform: 'website' }],
        status: 'active',
        analytics: { views: 0, clicks: 0, conversionRate: 0 },
        updatedAt: now,
      };
      if (p.compareAt) productDoc.compareAtPrice = p.compareAt;

      const pr = await products.updateOne(
        { userId: user._id, name: p.name },
        { $set: productDoc, $setOnInsert: { createdAt: now } },
        { upsert: true },
      );
      if (pr.upsertedCount || pr.modifiedCount) productCount++;

      // Resolve product _id for content linkage
      const product = await products.findOne({ userId: user._id, name: p.name });
      const img = imageFor(`${handle}-${idx}`);
      const contentDoc = {
        userId: user._id,
        type: 'image',
        title: p.name,
        description: `${p.name} — ${shop.displayName}`,
        caption: `${p.name}\nاز فروشگاه ${shop.displayName}`,
        source: 'upload',
        media: { original: { url: img, cdnUrl: img, size: 0 }, thumbnail: img },
        metadata: { resolution: { width: 800, height: 1000 }, size: 0, format: 'jpg' },
        products: product ? [{ productId: product._id, position: { x: 50, y: 50 } }] : [],
        tags: p.tags || [],
        category: shop.exploreCategory,
        status: 'ready',
        visibility: 'public',
        analytics: {
          views: Math.floor(Math.random() * 4000) + 200,
          uniqueViews: 0,
          likes: Math.floor(Math.random() * 500),
          comments: Math.floor(Math.random() * 50),
          saves: Math.floor(Math.random() * 100),
          shares: Math.floor(Math.random() * 30),
        },
        publishedAt: new Date(now.getTime() - idx * 60000),
        updatedAt: now,
      };
      const cr = await content.updateOne(
        { userId: user._id, title: p.name },
        { $set: contentDoc, $setOnInsert: { createdAt: now } },
        { upsert: true },
      );
      if (cr.upsertedCount || cr.modifiedCount) contentCount++;
    }
    console.log(`    • @${handle}: ${shop.products.length} products + content (cat: ${shop.exploreCategory})`);
  }

  // ── Sync all products to Typesense ─────────────────────────────────────────
  await syncTypesense(products);

  // ── Save credentials ───────────────────────────────────────────────────────
  const outPath = path.join(__dirname, 'shop-accounts.json');
  fs.writeFileSync(outPath, JSON.stringify({ loginUrl: `${API_BASE}/api/auth/login`, accounts }, null, 2));
  console.log(`\n✓ Registered ${accounts.length} accounts | products ${productCount} | content ${contentCount}`);
  console.log(`✓ Login credentials saved to ${outPath}`);

  await mongoose.disconnect();
  console.log('\n✅ Done. New shops have real accounts and appear in the explore feed.');
  process.exit(0);
}

async function syncTypesense(productsCol) {
  console.log('\n→ Syncing products to Typesense...');
  const client = new Typesense.Client(TS_CONFIG);
  try {
    await client.collections('products').retrieve();
  } catch (err) {
    if (err.httpStatus === 404) {
      await client.collections().create({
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
      });
      console.log('  + created Typesense "products" collection');
    } else throw err;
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
  if (!docs.length) return;
  const result = await client.collections('products').documents().import(docs, { action: 'upsert' });
  const failed = result.filter((r) => r.success === false);
  console.log(`  ✓ Indexed ${docs.length - failed.length}/${docs.length} products`);
}

run().catch((err) => {
  console.error('✗ Failed:', err);
  process.exit(1);
});
