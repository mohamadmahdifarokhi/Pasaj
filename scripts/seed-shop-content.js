/**
 * seed-shop-content.js
 *
 * The public landing feed (localhost:3000 → GET /api/content/explore) renders
 * the `content` collection, NOT products/storefronts. So after seeding shops &
 * products, we also publish a CONTENT post per product so the new shops are
 * actually visible on the home explore grid.
 *
 * For each product of each seeded shop it creates (idempotently) a public,
 * ready `content` document:
 *   - type: 'image'
 *   - visibility: 'public', status: 'ready'  (required by the explore query)
 *   - media.thumbnail: a real, loadable image URL
 *   - products: linked to the real Product _id (so the shopping tag shows)
 *   - category: mapped to the explore feed's category chips
 *
 * Idempotent: matched on (userId + title); re-running updates in place.
 *
 * Usage: node scripts/seed-shop-content.js
 */

const path = require('path');
const mongoose = require(path.join(__dirname, '../packages/backend/node_modules/mongoose'));

const SHOPS = require('./iranian-shops.data');

const MONGODB_URI =
  process.env.MONGODB_URI ||
  'mongodb://pasaj_admin:pasaj_dev_password@localhost:27017/pasaj_dev?authSource=admin';

// Map each shop to one of the landing feed's category chips:
// ['همه','الکترونیک','کفش و کیف','پوشاک','زیبایی و بهداشت','ورزش و سفر','لوازم خانگی','کتاب و هنر','غذا و نوشیدنی']
const EXPLORE_CATEGORY = {
  mavita: 'زیبایی و بهداشت',
  brandpeik: 'کفش و کیف',
  banistyle: 'پوشاک',
  ariyanabeauty: 'زیبایی و بهداشت',
  irancookshop: 'لوازم خانگی',
  irantommy: 'کفش و کیف',
  charmara: 'کفش و کیف',
  maviran: 'پوشاک',
  mercato: 'زیبایی و بهداشت',
  digikala: 'الکترونیک',
};

// Deterministic, reliably-loadable product image (picsum is allow-listed in
// next.config.js and the grid uses a plain <img>, so any https URL renders).
function imageFor(seed) {
  const slug = encodeURIComponent(seed).replace(/%/g, '');
  return `https://picsum.photos/seed/${slug}/800/1000`;
}

async function run() {
  console.log('→ Connecting to MongoDB');
  await mongoose.connect(MONGODB_URI);
  const db = mongoose.connection.db;
  const users = db.collection('users');
  const products = db.collection('products');
  const content = db.collection('content');

  const now = new Date();
  let created = 0;
  let updated = 0;

  for (const shop of SHOPS) {
    const handle = shop.username.toLowerCase();
    const user = await users.findOne({ username: handle });
    if (!user) {
      console.log(`  ! user @${handle} not found — run seed-iranian-shops.js first`);
      continue;
    }
    const exploreCat = EXPLORE_CATEGORY[handle] || undefined;

    // pull the real products we seeded for this shop
    const shopProducts = await products.find({ userId: user._id }).toArray();
    const byName = new Map(shopProducts.map((p) => [p.name, p]));

    let idx = 0;
    for (const p of shop.products) {
      idx++;
      const product = byName.get(p.name);
      const title = p.name;
      const img = imageFor(`${handle}-${idx}`);

      const doc = {
        userId: user._id,
        type: 'image',
        title,
        description: `${p.name} — ${shop.displayName}`,
        caption: `${p.name}\nاز فروشگاه ${shop.displayName}`,
        source: 'upload',
        media: {
          original: { url: img, cdnUrl: img, size: 0 },
          thumbnail: img,
        },
        metadata: {
          resolution: { width: 800, height: 1000 },
          size: 0,
          format: 'jpg',
        },
        products: product
          ? [{ productId: product._id, position: { x: 50, y: 50 } }]
          : [],
        tags: p.tags || [],
        category: exploreCat,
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

      const r = await content.updateOne(
        { userId: user._id, title },
        { $set: doc, $setOnInsert: { createdAt: now } },
        { upsert: true },
      );
      if (r.upsertedCount) created++;
      else if (r.modifiedCount) updated++;
    }
    console.log(`  • @${handle}: ${shop.products.length} content posts (cat: ${exploreCat})`);
  }

  const publicCount = await content.countDocuments({ status: 'ready', visibility: 'public' });
  console.log(`\n✓ Content seed complete — created ${created}, updated ${updated}`);
  console.log(`  Public 'ready' content now in feed: ${publicCount}`);

  await mongoose.disconnect();
  console.log('\n✅ Done. Refresh localhost:3000 — the new shops now appear in the explore feed.');
  process.exit(0);
}

run().catch((err) => {
  console.error('✗ Content seed failed:', err);
  process.exit(1);
});
