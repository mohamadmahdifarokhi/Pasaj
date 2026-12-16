/**
 * refresh_thumbnails.js
 * Re-fetches Instagram posts and updates thumbnail URLs in DB.
 * Run this when Instagram CDN URLs expire (every few hours).
 */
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
  console.log('Run:', runId);
  for (let i = 0; i < 36; i++) {
    await new Promise(r => setTimeout(r, 5000));
    const s = await axios.get('https://api.apify.com/v2/actor-runs/' + runId, { params: { token }, timeout: 5000 });
    const status = s.data?.data?.status;
    process.stdout.write('.');
    if (status === 'SUCCEEDED') return s.data.data.defaultDatasetId;
    if (status === 'FAILED' || status === 'ABORTED') return null;
  }
  return null;
}

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('DB connected');

  // Fetch fresh posts from @instagram (demo)
  console.log('\nFetching fresh posts...');
  const dsId = await startAndWait('https://www.instagram.com/instagram/', 5);
  if (!dsId) { console.log('Failed'); process.exit(1); }

  const items = await axios.get('https://api.apify.com/v2/datasets/' + dsId + '/items',
    { params: { token, limit: 5 }, timeout: 10000 }
  );
  const posts = items.data || [];
  console.log('\nFresh posts:', posts.length);

  const col = mongoose.connection.db.collection('content');
  let updated = 0;

  for (const post of posts) {
    const instagramId = post.id || post.shortCode;
    if (!instagramId || !post.displayUrl) continue;

    const result = await col.updateOne(
      { 'sourceMetadata.instagramId': instagramId },
      {
        $set: {
          'media.thumbnail': post.displayUrl,
          'media.original.url': post.displayUrl,
          'media.original.cdnUrl': post.displayUrl,
          updatedAt: new Date()
        }
      }
    );

    if (result.matchedCount > 0) {
      updated++;
      console.log('✓ Updated:', instagramId, post.displayUrl.slice(0, 60));
    } else {
      // Insert new post
      await col.insertOne({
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
        metadata: { resolution: { width: 1080, height: 1080 }, size: 0, format: post.type === 'Video' ? 'mp4' : 'jpg' },
        products: [],
        tags: (post.caption || '').match(/#[\w\u0600-\u06FF]+/g)?.map(t => t.slice(1)) || [],
        status: 'ready',
        visibility: 'public',
        analytics: { views: post.likesCount || 0, uniqueViews: 0 },
        publishedAt: post.timestamp ? new Date(post.timestamp) : new Date(),
        createdAt: new Date(),
        updatedAt: new Date()
      });
      updated++;
      console.log('+ Inserted:', instagramId);
    }
  }

  // Clear proxy cache by restarting backend (or just wait for cache to expire)
  console.log('\n✅ Done! Updated/inserted:', updated, 'posts');
  console.log('Note: Proxy cache will refresh automatically in 30 minutes');
  process.exit(0);
}

run().catch(e => { console.error('Error:', e.message); process.exit(1); });
