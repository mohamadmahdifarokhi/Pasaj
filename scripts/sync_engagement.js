/**
 * sync_engagement.js
 * Fetches likes/comments count from Apify and stores in DB.
 */
const axios = require('axios');
const mongoose = require('mongoose');
const token = process.env.APIFY_TOKEN;
if (!token) {
  console.error('APIFY_TOKEN is required');
  process.exit(1);
}
const userId = '6a132f1b8dcc0db9c4fa04f1';

async function fetchPostData(postUrls) {
  // Batch fetch — send all URLs at once
  const r = await axios.post('https://api.apify.com/v2/acts/apify~instagram-scraper/runs', {
    directUrls: postUrls,
    resultsType: 'posts',
    resultsLimit: postUrls.length,
    addParentData: false,
  }, { params: { token }, timeout: 15000 });

  const runId = r.data?.data?.id;
  if (!runId) return [];

  // Poll
  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 5000));
    const s = await axios.get('https://api.apify.com/v2/actor-runs/' + runId, { params: { token }, timeout: 5000 });
    const status = s.data?.data?.status;
    process.stdout.write('.');
    if (status === 'SUCCEEDED') {
      const dsId = s.data.data.defaultDatasetId;
      const items = await axios.get('https://api.apify.com/v2/datasets/' + dsId + '/items', { params: { token, limit: 100 }, timeout: 15000 });
      return items.data || [];
    }
    if (status === 'FAILED' || status === 'ABORTED') return [];
  }
  return [];
}

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const col = mongoose.connection.db.collection('content');

  // Get all posts with Instagram URLs
  const docs = await col.find({
    userId: new mongoose.Types.ObjectId(userId),
    'sourceMetadata.instagramUrl': { $exists: true, $ne: '' },
  }).toArray();

  console.log('Posts to sync engagement:', docs.length);

  // Collect Instagram URLs (max 20 per batch to avoid timeout)
  const batches = [];
  for (let i = 0; i < docs.length; i += 10) {
    batches.push(docs.slice(i, i + 10));
  }

  let updated = 0;

  for (let b = 0; b < batches.length; b++) {
    const batch = batches[b];
    const urls = batch.map(d => d.sourceMetadata.instagramUrl).filter(Boolean);
    console.log(`\nBatch ${b + 1}/${batches.length} (${urls.length} posts)`);

    const posts = await fetchPostData(urls);
    console.log(' Fetched:', posts.length);

    for (const post of posts) {
      const instagramId = post.id || post.shortCode;
      if (!instagramId) continue;

      const result = await col.updateOne(
        { 'sourceMetadata.instagramId': instagramId },
        {
          $set: {
            'sourceMetadata.instagramLikes': post.likesCount || 0,
            'sourceMetadata.instagramComments': post.commentsCount || 0,
            'sourceMetadata.instagramViews': post.videoViewCount || post.videoPlayCount || 0,
            'sourceMetadata.externalPlatform': 'instagram',
            'sourceMetadata.externalLikes': post.likesCount || 0,
            'sourceMetadata.externalComments': post.commentsCount || 0,
            'sourceMetadata.externalViews': post.videoViewCount || post.videoPlayCount || 0,
            'analytics.views': post.videoViewCount || post.videoPlayCount || post.likesCount || 0,
            updatedAt: new Date(),
          },
        }
      );
      if (result.matchedCount > 0) updated++;
    }
  }

  console.log('\n✅ Done! Updated engagement for', updated, 'posts');
  process.exit(0);
}

run().catch(e => { console.error('Error:', e.message); process.exit(1); });
