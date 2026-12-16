/**
 * sync_videos_comments.js
 * Fetches video URLs and comments for all posts via Apify.
 * Run inside Docker: docker exec pasaj-backend node /app/scripts/sync_videos_comments.js
 */
const axios = require('axios');
const { MongoClient, ObjectId } = require('mongodb');
const token = process.env.APIFY_TOKEN;
if (!token) {
  console.error('APIFY_TOKEN is required');
  process.exit(1);
}
const userId = '6a132f1b8dcc0db9c4fa04f1';
const mongoUri = 'mongodb://pasaj_admin:pasaj_dev_password@mongodb:27017/pasaj_dev?authSource=admin';

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function runApify(input) {
  const r = await axios.post('https://api.apify.com/v2/acts/apify~instagram-scraper/runs', input, { params: { token }, timeout: 15000 });
  const runId = r.data?.data?.id;
  if (!runId) return [];
  for (let i = 0; i < 60; i++) {
    await sleep(5000);
    const s = await axios.get('https://api.apify.com/v2/actor-runs/' + runId, { params: { token }, timeout: 5000 });
    const status = s.data?.data?.status;
    process.stdout.write('.');
    if (status === 'SUCCEEDED') {
      const dsId = s.data.data.defaultDatasetId;
      const items = await axios.get('https://api.apify.com/v2/datasets/' + dsId + '/items', { params: { token, limit: 1000 }, timeout: 30000 });
      return items.data || [];
    }
    if (status === 'FAILED' || status === 'ABORTED') return [];
  }
  return [];
}

async function run() {
  const client = await MongoClient.connect(mongoUri);
  const db = client.db('pasaj_dev');
  const col = db.collection('content');

  const docs = await col.find({ userId: new ObjectId(userId) }).toArray();
  console.log('Total posts:', docs.length);

  const urls = docs.map(d => d.sourceMetadata?.instagramUrl).filter(Boolean);

  // ─── Step 1: Fetch posts (to get video URLs) ───────────────────────────────
  console.log('\n=== Step 1: Fetching post data (video URLs) ===');
  const posts = await runApify({ directUrls: urls, resultsType: 'posts', resultsLimit: urls.length });
  console.log('\nPosts fetched:', posts.length);

  let videoUpdated = 0;
  for (const post of posts) {
    const igUrl = post.url || ('https://www.instagram.com/p/' + post.shortCode + '/');
    const doc = docs.find(d =>
      d.sourceMetadata?.instagramUrl === igUrl ||
      d.sourceMetadata?.instagramId === (post.id || post.shortCode)
    );
    if (!doc) continue;

    const update = { updatedAt: new Date() };
    if (post.videoUrl) {
      update['media.original.url'] = post.videoUrl;
      update['media.original.cdnUrl'] = post.videoUrl;
    }
    if (post.displayUrl) update['media.thumbnail'] = post.displayUrl;
    if (post.likesCount) update['sourceMetadata.instagramLikes'] = post.likesCount;
    if (post.videoViewCount || post.videoPlayCount) {
      update['sourceMetadata.instagramViews'] = post.videoViewCount || post.videoPlayCount || 0;
    }

    await col.updateOne({ _id: doc._id }, { $set: update });
    videoUpdated++;
    console.log(' ', post.videoUrl ? '🎬' : '📷', (doc.title || '').slice(0, 40));
  }
  console.log('Video URLs updated:', videoUpdated);

  // ─── Step 2: Fetch comments ────────────────────────────────────────────────
  console.log('\n=== Step 2: Fetching comments ===');
  // Process in batches of 5
  for (let i = 0; i < urls.length; i += 5) {
    const batch = urls.slice(i, i + 5);
    console.log(`\nBatch ${Math.floor(i/5)+1}/${Math.ceil(urls.length/5)}`);

    const comments = await runApify({ directUrls: batch, resultsType: 'comments', resultsLimit: 500, addParentData: true });
    console.log(' Comments:', comments.length);

    if (comments.length === 0) continue;

    // Group by post
    for (const doc of docs.filter(d => batch.includes(d.sourceMetadata?.instagramUrl))) {
      const postUrl = doc.sourceMetadata.instagramUrl;
      const postId = doc.sourceMetadata.instagramId;

      const postComments = comments.filter(c =>
        c.postUrl === postUrl ||
        c.parentData?.url === postUrl ||
        c.parentData?.shortCode === postId
      ).map(c => ({
        username: c.ownerUsername || c.owner?.username || 'unknown',
        text: c.text || '',
        likes: c.likesCount || 0,
        timestamp: c.timestamp || new Date().toISOString(),
        source: 'instagram',
      }));

      if (postComments.length > 0) {
        await col.updateOne({ _id: doc._id }, {
          $set: {
            'sourceMetadata.instagramCommentsData': postComments,
            'sourceMetadata.instagramComments': postComments.length,
            updatedAt: new Date(),
          },
        });
        console.log('  ✓', (doc.title || '').slice(0, 30), ':', postComments.length, 'comments');
      }
    }
  }

  // Final stats
  const withVideo = await col.countDocuments({ userId: new ObjectId(userId), 'media.original.url': { $regex: '\\.mp4' } });
  const withComments = await col.countDocuments({ userId: new ObjectId(userId), 'sourceMetadata.instagramCommentsData.0': { $exists: true } });
  console.log('\n✅ Done! Videos:', withVideo, '| With comments:', withComments, '/', docs.length);

  await client.close();
}

run().catch(e => { console.error('Error:', e.message); process.exit(1); });
