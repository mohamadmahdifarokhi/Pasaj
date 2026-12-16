const axios = require('axios');
const mongoose = require('mongoose');
const token = process.env.APIFY_TOKEN;
if (!token) {
  console.error('APIFY_TOKEN is required');
  process.exit(1);
}
const userId = '6a132f1b8dcc0db9c4fa04f1';

async function startAndWait(url, limit) {
  const r = await axios.post('https://api.apify.com/v2/acts/apify~instagram-scraper/runs',
    { directUrls: [url], resultsType: 'posts', resultsLimit: limit, addParentData: false },
    { params: { token }, timeout: 10000 }
  );
  const runId = r.data?.data?.id;
  console.log('Run:', runId, 'for', url);
  for (let i = 0; i < 24; i++) {
    await new Promise(r => setTimeout(r, 5000));
    const s = await axios.get('https://api.apify.com/v2/actor-runs/' + runId, { params: { token }, timeout: 5000 });
    const status = s.data?.data?.status;
    process.stdout.write(status[0]);
    if (status === 'SUCCEEDED') {
      const dsId = s.data.data.defaultDatasetId;
      const items = await axios.get('https://api.apify.com/v2/datasets/' + dsId + '/items', { params: { token, limit }, timeout: 10000 });
      return items.data || [];
    }
    if (status === 'FAILED' || status === 'ABORTED') return [];
  }
  return [];
}

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('DB connected');

  // Try arashniknam4 first
  let posts = await startAndWait('https://www.instagram.com/arashniknam4/', 10);
  console.log('\narashniknam4 posts:', posts.length);
  if (posts.length > 0) {
    posts.forEach(p => console.log('  -', p.shortCode, p.type, p.displayUrl ? 'has_img' : 'no_img'));
  }

  // If no real posts, use @instagram as demo
  if (!posts.length || !posts.some(p => p.shortCode)) {
    console.log('\nUsing @instagram as demo data...');
    posts = await startAndWait('https://www.instagram.com/instagram/', 5);
    console.log('\nDemo posts:', posts.length);
  }

  if (!posts.length) { console.log('No posts'); process.exit(0); }

  const col = mongoose.connection.db.collection('content');
  let imported = 0;

  for (const post of posts) {
    const instagramId = post.id || post.shortCode;
    if (!instagramId || !post.displayUrl) {
      console.log('Skip (no id or displayUrl):', JSON.stringify(Object.keys(post)));
      continue;
    }
    const existing = await col.findOne({ 'sourceMetadata.instagramId': instagramId });
    if (existing) { console.log('Skip (exists):', instagramId); continue; }

    const doc = {
      userId: new mongoose.Types.ObjectId(userId),
      type: post.type === 'Video' ? 'video' : 'image',
      title: (post.caption || 'پست اینستاگرام').slice(0, 100).replace(/\n/g, ' '),
      description: post.caption || '',
      caption: post.caption || '',
      source: 'instagram',
      sourceMetadata: {
        instagramUrl: post.url || ('https://www.instagram.com/p/' + post.shortCode + '/'),
        instagramId: instagramId,
        originalCaption: post.caption,
        originalDate: post.timestamp ? new Date(post.timestamp) : new Date()
      },
      media: {
        original: { url: post.displayUrl, cdnUrl: post.displayUrl, size: 0 },
        thumbnail: post.displayUrl
      },
      metadata: {
        duration: post.videoDuration,
        resolution: { width: 1080, height: 1080 },
        size: 0,
        format: post.type === 'Video' ? 'mp4' : 'jpg'
      },
      products: [],
      tags: (post.caption || '').match(/#[\w\u0600-\u06FF]+/g)?.map(t => t.slice(1)) || [],
      status: 'ready',
      visibility: 'public',
      analytics: { views: post.likesCount || 0, uniqueViews: 0 },
      publishedAt: post.timestamp ? new Date(post.timestamp) : new Date(),
      createdAt: new Date(),
      updatedAt: new Date()
    };

    await col.insertOne(doc);
    imported++;
    console.log('✓ Imported:', instagramId, '|', post.type, '|', (post.caption || '').slice(0, 60));
  }

  const total = await col.countDocuments({ userId: new mongoose.Types.ObjectId(userId) });
  console.log('\n✅ Done! imported:', imported, '| total content for user:', total);
  process.exit(0);
}

run().catch(e => { console.error('Error:', e.message); process.exit(1); });
