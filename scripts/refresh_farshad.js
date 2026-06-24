/**
 * refresh_farshad.js
 * Re-fetches fresh (non-expired) Instagram CDN URLs for the farshad_4life
 * account via Apify and updates the matching content docs by instagramId.
 *
 * Fixes the "photos/videos not showing" issue caused by expired IG URLs.
 * Run from inside the backend package dir (mongoose + axios available).
 */
const axios = require('axios');
const mongoose = require('mongoose');

const token = process.env.APIFY_TOKEN;
const mongoUri =
  process.env.MONGODB_URI ||
  'mongodb://pasaj_admin:pasaj_dev_password@mongodb:27017/pasaj_dev?authSource=admin';
const IG_PROFILE = 'https://www.instagram.com/farshad_4life/';
const LIMIT = 30;

async function startAndWait(url, limit) {
  const r = await axios.post(
    'https://api.apify.com/v2/acts/apify~instagram-scraper/runs',
    { directUrls: [url], resultsType: 'posts', resultsLimit: limit, addParentData: false },
    { params: { token }, timeout: 15000 },
  );
  const runId = r.data?.data?.id;
  console.log('Apify run:', runId);
  for (let i = 0; i < 60; i++) {
    await new Promise((res) => setTimeout(res, 5000));
    const s = await axios.get('https://api.apify.com/v2/actor-runs/' + runId, {
      params: { token },
      timeout: 8000,
    });
    const status = s.data?.data?.status;
    process.stdout.write(status === 'RUNNING' ? '.' : `[${status}]`);
    if (status === 'SUCCEEDED') return s.data.data.defaultDatasetId;
    if (status === 'FAILED' || status === 'ABORTED' || status === 'TIMED-OUT') return null;
  }
  return null;
}

async function run() {
  if (!token) {
    console.error('APIFY_TOKEN not set');
    process.exit(1);
  }
  await mongoose.connect(mongoUri);
  console.log('DB connected');
  const col = mongoose.connection.db.collection('content');

  console.log('Fetching fresh posts for farshad_4life ...');
  const dsId = await startAndWait(IG_PROFILE, LIMIT);
  if (!dsId) {
    console.log('\nApify run failed');
    process.exit(1);
  }

  const items = await axios.get('https://api.apify.com/v2/datasets/' + dsId + '/items', {
    params: { token, limit: LIMIT },
    timeout: 15000,
  });
  const posts = items.data || [];
  console.log('\nFresh posts fetched:', posts.length);

  let updated = 0,
    missing = 0;

  for (const post of posts) {
    const instagramId = post.id || post.shortCode;
    const thumb = post.displayUrl;
    const videoUrl = post.videoUrl || null;
    if (!instagramId || !thumb) continue;

    const set = {
      'media.thumbnail': thumb,
      'media.original.url': videoUrl || thumb,
      'media.original.cdnUrl': videoUrl || thumb,
      updatedAt: new Date(),
    };

    const res = await col.updateOne(
      {
        $or: [
          { 'sourceMetadata.instagramId': String(instagramId) },
          { 'sourceMetadata.instagramUrl': new RegExp('/p/' + (post.shortCode || '___') + '/') },
        ],
      },
      { $set: set },
    );
    if (res.matchedCount > 0) {
      updated++;
      console.log('OK', post.shortCode, post.type, videoUrl ? 'video' : 'image');
    } else {
      missing++;
    }
  }

  console.log(`\nDone. Updated: ${updated}, no-match: ${missing}`);
  process.exit(0);
}

run().catch((e) => {
  console.error('Error:', e.message);
  process.exit(1);
});
