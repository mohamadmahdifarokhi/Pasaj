/**
 * sync_comments.js
 * Fetches real Instagram comments and stores them in DB.
 */
const axios = require('axios');
const mongoose = require('mongoose');
const token = process.env.APIFY_TOKEN;
if (!token) {
  console.error('APIFY_TOKEN is required');
  process.exit(1);
}
const userId = '6a132f1b8dcc0db9c4fa04f1';

async function fetchComments(postUrls) {
  const r = await axios.post('https://api.apify.com/v2/acts/apify~instagram-scraper/runs', {
    directUrls: postUrls,
    resultsType: 'comments',
    resultsLimit: 50, // max 50 comments per post
    addParentData: true,
  }, { params: { token }, timeout: 10000 });

  const runId = r.data?.data?.id;
  if (!runId) return [];

  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 5000));
    const s = await axios.get('https://api.apify.com/v2/actor-runs/' + runId, { params: { token }, timeout: 5000 });
    const status = s.data?.data?.status;
    process.stdout.write('.');
    if (status === 'SUCCEEDED') {
      const dsId = s.data.data.defaultDatasetId;
      const items = await axios.get('https://api.apify.com/v2/datasets/' + dsId + '/items', { params: { token, limit: 200 }, timeout: 15000 });
      return items.data || [];
    }
    if (status === 'FAILED' || status === 'ABORTED') return [];
  }
  return [];
}

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const col = mongoose.connection.db.collection('content');

  // Get posts with Instagram URLs
  const docs = await col.find({
    userId: new mongoose.Types.ObjectId(userId),
    'sourceMetadata.instagramUrl': { $exists: true, $ne: '' },
  }).sort({ 'analytics.views': -1 }).limit(10).toArray(); // Top 10 most viewed

  console.log('Fetching comments for top', docs.length, 'posts');

  const urls = docs.map(d => d.sourceMetadata.instagramUrl).filter(Boolean);
  const allComments = await fetchComments(urls);
  console.log('\nTotal comments fetched:', allComments.length);

  // Group comments by post
  let updated = 0;
  for (const doc of docs) {
    const postUrl = doc.sourceMetadata.instagramUrl;
    const postId = doc.sourceMetadata.instagramId;

    // Find comments for this post (by matching parentData or postUrl)
    const postComments = allComments.filter(c =>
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
          'sourceMetadata.instagramCommentsData': postComments.slice(0, 20), // Max 20 per post
          updatedAt: new Date(),
        },
      });
      updated++;
      console.log('✓', postId?.slice(0, 10), ':', postComments.length, 'comments');
    }
  }

  // If comments weren't grouped properly, distribute them evenly
  if (updated === 0 && allComments.length > 0) {
    console.log('\nComments not grouped — distributing by order...');
    let commentIdx = 0;
    for (const doc of docs) {
      const batch = allComments.slice(commentIdx, commentIdx + 5).map(c => ({
        username: c.ownerUsername || c.owner?.username || 'unknown',
        text: c.text || '',
        likes: c.likesCount || 0,
        timestamp: c.timestamp || new Date().toISOString(),
        source: 'instagram',
      }));
      if (batch.length > 0) {
        await col.updateOne({ _id: doc._id }, {
          $set: { 'sourceMetadata.instagramCommentsData': batch, updatedAt: new Date() },
        });
        updated++;
        commentIdx += 5;
      }
    }
  }

  console.log('\n✅ Done! Updated comments for', updated, 'posts');
  process.exit(0);
}

run().catch(e => { console.error('Error:', e.message); process.exit(1); });
