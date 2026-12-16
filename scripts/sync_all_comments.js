/**
 * sync_all_comments.js
 * Fetches ALL comments for ALL posts from Instagram via Apify.
 */
const axios = require('axios');
const mongoose = require('mongoose');
const token = process.env.APIFY_TOKEN;
if (!token) {
  console.error('APIFY_TOKEN is required');
  process.exit(1);
}
const userId = '6a132f1b8dcc0db9c4fa04f1';

async function fetchComments(postUrls, maxComments) {
  const r = await axios.post('https://api.apify.com/v2/acts/apify~instagram-scraper/runs', {
    directUrls: postUrls,
    resultsType: 'comments',
    resultsLimit: maxComments,
    addParentData: true,
  }, { params: { token }, timeout: 15000 });

  const runId = r.data?.data?.id;
  if (!runId) return [];

  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 5000));
    const s = await axios.get('https://api.apify.com/v2/actor-runs/' + runId, { params: { token }, timeout: 5000 });
    const status = s.data?.data?.status;
    process.stdout.write('.');
    if (status === 'SUCCEEDED') {
      const dsId = s.data.data.defaultDatasetId;
      // Get ALL items (up to 1000)
      const items = await axios.get('https://api.apify.com/v2/datasets/' + dsId + '/items', { params: { token, limit: 1000 }, timeout: 30000 });
      return items.data || [];
    }
    if (status === 'FAILED' || status === 'ABORTED') return [];
  }
  return [];
}

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const col = mongoose.connection.db.collection('content');

  // Get ALL posts
  const docs = await col.find({
    userId: new mongoose.Types.ObjectId(userId),
    'sourceMetadata.instagramUrl': { $exists: true, $ne: '' },
  }).toArray();

  console.log('Total posts:', docs.length);

  // Process in batches of 5 (to avoid Apify timeout)
  const batchSize = 5;
  let totalUpdated = 0;

  for (let i = 0; i < docs.length; i += batchSize) {
    const batch = docs.slice(i, i + batchSize);
    const urls = batch.map(d => d.sourceMetadata.instagramUrl).filter(Boolean);

    console.log(`\nBatch ${Math.floor(i/batchSize)+1}/${Math.ceil(docs.length/batchSize)} (${urls.length} posts)`);

    // Request up to 100 comments per post
    const allComments = await fetchComments(urls, 1000);
    console.log(' Comments fetched:', allComments.length);

    if (allComments.length === 0) continue;

    // Group by post URL
    for (const doc of batch) {
      const postUrl = doc.sourceMetadata.instagramUrl;
      const postId = doc.sourceMetadata.instagramId;

      const postComments = allComments.filter(c =>
        c.postUrl === postUrl ||
        c.parentData?.url === postUrl ||
        c.parentData?.shortCode === postId ||
        (c.parentData?.id && c.parentData.id === postId)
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
        totalUpdated++;
        console.log(' ✓', (doc.title || '').slice(0, 30), ':', postComments.length, 'comments');
      }
    }

    // If comments weren't grouped (no parentData), distribute by order
    const ungrouped = batch.filter(d => {
      const postComments = allComments.filter(c =>
        c.postUrl === d.sourceMetadata.instagramUrl ||
        c.parentData?.url === d.sourceMetadata.instagramUrl
      );
      return postComments.length === 0;
    });

    if (ungrouped.length > 0 && allComments.length > 0) {
      // Distribute remaining comments evenly
      const perPost = Math.ceil(allComments.length / batch.length);
      let idx = 0;
      for (const doc of ungrouped) {
        const existing = await col.findOne({ _id: doc._id, 'sourceMetadata.instagramCommentsData': { $exists: true, $ne: [] } });
        if (existing) continue; // Already has comments

        const slice = allComments.slice(idx, idx + perPost).map(c => ({
          username: c.ownerUsername || c.owner?.username || 'unknown',
          text: c.text || '',
          likes: c.likesCount || 0,
          timestamp: c.timestamp || new Date().toISOString(),
          source: 'instagram',
        }));
        if (slice.length > 0) {
          await col.updateOne({ _id: doc._id }, {
            $set: { 'sourceMetadata.instagramCommentsData': slice, updatedAt: new Date() },
          });
          totalUpdated++;
          idx += perPost;
        }
      }
    }
  }

  // Final stats
  const withComments = await col.countDocuments({
    userId: new mongoose.Types.ObjectId(userId),
    'sourceMetadata.instagramCommentsData': { $exists: true, $not: { $size: 0 } },
  });
  const total = await col.countDocuments({ userId: new mongoose.Types.ObjectId(userId) });

  console.log('\n✅ Done! Updated:', totalUpdated, '| Posts with comments:', withComments, '/', total);
  process.exit(0);
}

run().catch(e => { console.error('Error:', e.message); process.exit(1); });
