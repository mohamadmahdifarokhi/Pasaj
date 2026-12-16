/**
 * sync_all_comments_v2.js
 * Uses apify/instagram-comment-scraper actor for more comments per post.
 * The dedicated comment scraper can fetch up to 100+ comments per post.
 *
 * Usage: MONGODB_URI=mongodb://... node scripts/sync_all_comments_v2.js
 */
const axios = require('axios');
const mongoose = require('mongoose');
const token = process.env.APIFY_TOKEN;
if (!token) {
  console.error('APIFY_TOKEN is required');
  process.exit(1);
}
const userId = '6a132f1b8dcc0db9c4fa04f1';

async function fetchCommentsForPost(postUrl, maxComments = 200) {
  try {
    // Use the dedicated comment scraper actor
    const r = await axios.post('https://api.apify.com/v2/acts/apify~instagram-comment-scraper/runs', {
      directUrls: [postUrl],
      resultsLimit: maxComments,
    }, { params: { token }, timeout: 15000 });

    const runId = r.data?.data?.id;
    if (!runId) {
      // Fallback to instagram-scraper with comments resultsType
      return await fetchCommentsLegacy([postUrl], maxComments);
    }

    // Poll for completion (max 2 minutes per post)
    for (let i = 0; i < 24; i++) {
      await new Promise(r => setTimeout(r, 5000));
      const s = await axios.get('https://api.apify.com/v2/actor-runs/' + runId, { params: { token }, timeout: 5000 });
      const status = s.data?.data?.status;
      process.stdout.write('.');
      if (status === 'SUCCEEDED') {
        const dsId = s.data.data.defaultDatasetId;
        const items = await axios.get('https://api.apify.com/v2/datasets/' + dsId + '/items', { params: { token, limit: 1000 }, timeout: 30000 });
        return (items.data || []).map(c => ({
          username: c.ownerUsername || c.owner?.username || c.username || 'unknown',
          text: c.text || c.comment || '',
          likes: c.likesCount || c.likes || 0,
          timestamp: c.timestamp || c.createdAt || new Date().toISOString(),
          source: 'instagram',
        }));
      }
      if (status === 'FAILED' || status === 'ABORTED') break;
    }
    return [];
  } catch (err) {
    console.error(`  Error fetching comments for ${postUrl}: ${err.message}`);
    return [];
  }
}

async function fetchCommentsLegacy(postUrls, maxComments) {
  try {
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
        const items = await axios.get('https://api.apify.com/v2/datasets/' + dsId + '/items', { params: { token, limit: 2000 }, timeout: 30000 });
        return (items.data || []).map(c => ({
          username: c.ownerUsername || c.owner?.username || 'unknown',
          text: c.text || '',
          likes: c.likesCount || 0,
          timestamp: c.timestamp || new Date().toISOString(),
          source: 'instagram',
        }));
      }
      if (status === 'FAILED' || status === 'ABORTED') return [];
    }
    return [];
  } catch {
    return [];
  }
}

async function run() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://pasaj_admin:pasaj_dev_password@localhost:27017/pasaj_dev?authSource=admin';
  await mongoose.connect(mongoUri);
  const col = mongoose.connection.db.collection('content');

  // Get ALL posts with Instagram URLs
  const docs = await col.find({
    userId: new mongoose.Types.ObjectId(userId),
    'sourceMetadata.instagramUrl': { $exists: true, $ne: '' },
  }).toArray();

  console.log('Total posts with Instagram URLs:', docs.length);

  let totalUpdated = 0;
  let totalComments = 0;

  // Process one post at a time (to avoid rate limits)
  for (let i = 0; i < docs.length; i++) {
    const doc = docs[i];
    const postUrl = doc.sourceMetadata.instagramUrl;
    const existingCount = (doc.sourceMetadata?.instagramCommentsData || []).length;

    console.log(`\n[${i+1}/${docs.length}] ${(doc.title || doc.description || '').slice(0, 40)} (current: ${existingCount} comments)`);

    // Skip if already has many comments (likely already fully synced)
    if (existingCount >= 50) {
      console.log('  Skipping — already has enough comments');
      totalComments += existingCount;
      continue;
    }

    const comments = await fetchCommentsForPost(postUrl, 200);
    console.log(`  Fetched: ${comments.length} comments`);

    if (comments.length > existingCount) {
      await col.updateOne({ _id: doc._id }, {
        $set: {
          'sourceMetadata.instagramCommentsData': comments,
          'sourceMetadata.instagramComments': comments.length,
          updatedAt: new Date(),
        },
      });
      totalUpdated++;
      totalComments += comments.length;
      console.log(`  ✓ Updated: ${existingCount} → ${comments.length}`);
    } else {
      totalComments += existingCount;
      console.log(`  — No improvement (${comments.length} <= ${existingCount})`);
    }

    // Rate limit: wait 2 seconds between posts
    await new Promise(r => setTimeout(r, 2000));
  }

  console.log(`\n✅ Done! Updated: ${totalUpdated} posts | Total comments: ${totalComments}`);
  process.exit(0);
}

run().catch(e => { console.error('Error:', e.message); process.exit(1); });
