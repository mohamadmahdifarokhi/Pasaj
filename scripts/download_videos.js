/**
 * download_videos.js
 * Downloads actual video files from Instagram using Apify.
 * Saves them to /app/uploads/{userId}/ and updates DB.
 */
const axios = require('axios');
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const token = process.env.APIFY_TOKEN;
if (!token) {
  console.error('APIFY_TOKEN is required');
  process.exit(1);
}
const userId = '6a132f1b8dcc0db9c4fa04f1';
const uploadDir = '/app/uploads/' + userId;

async function getVideoUrl(postUrl) {
  // Start Apify run for this specific post
  const r = await axios.post('https://api.apify.com/v2/acts/apify~instagram-scraper/runs', {
    directUrls: [postUrl],
    resultsType: 'posts',
    resultsLimit: 1,
    addParentData: false,
  }, { params: { token }, timeout: 10000 });

  const runId = r.data?.data?.id;
  if (!runId) return null;

  // Poll for completion
  for (let i = 0; i < 24; i++) {
    await new Promise(r => setTimeout(r, 5000));
    const s = await axios.get('https://api.apify.com/v2/actor-runs/' + runId, { params: { token }, timeout: 5000 });
    const status = s.data?.data?.status;
    if (status === 'SUCCEEDED') {
      const dsId = s.data.data.defaultDatasetId;
      const items = await axios.get('https://api.apify.com/v2/datasets/' + dsId + '/items', { params: { token, limit: 1 }, timeout: 10000 });
      return items.data?.[0]?.videoUrl || null;
    }
    if (status === 'FAILED' || status === 'ABORTED') return null;
  }
  return null;
}

async function downloadFile(url, filepath) {
  const res = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 60000,
    headers: {
      'Referer': 'https://www.instagram.com/',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    },
  });
  fs.writeFileSync(filepath, Buffer.from(res.data));
  return res.data.length;
}

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

  const col = mongoose.connection.db.collection('content');

  // Find video posts that don't have a local video file yet
  const videos = await col.find({
    userId: new mongoose.Types.ObjectId(userId),
    type: 'video',
    status: 'ready',
  }).toArray();

  console.log('Video posts to process:', videos.length);

  let downloaded = 0, failed = 0;

  for (const doc of videos) {
    const instagramUrl = doc.sourceMetadata?.instagramUrl;
    if (!instagramUrl) { failed++; continue; }

    // Check if already has local video
    const existingFiles = fs.readdirSync(uploadDir).filter(f => f.includes(doc._id.toString().slice(-8)) && f.endsWith('.mp4'));
    if (existingFiles.length > 0) {
      console.log('Skip (already has video):', existingFiles[0]);
      continue;
    }

    console.log('Fetching video URL for:', instagramUrl.slice(0, 60));

    try {
      const videoUrl = await getVideoUrl(instagramUrl);
      if (!videoUrl) {
        console.log('  ✗ No videoUrl returned');
        failed++;
        continue;
      }

      console.log('  Video URL:', videoUrl.slice(0, 60));

      // Download video
      const hash = crypto.createHash('md5').update(videoUrl).digest('hex').slice(0, 10);
      const filename = doc._id.toString().slice(-8) + '_video_' + hash + '.mp4';
      const filepath = path.join(uploadDir, filename);

      const size = await downloadFile(videoUrl, filepath);
      const localUrl = '/api/uploads/' + userId + '/' + filename;

      // Update DB — set video URL
      await col.updateOne({ _id: doc._id }, {
        $set: {
          'media.original.url': localUrl,
          'media.original.cdnUrl': localUrl,
          'metadata.format': 'mp4',
          updatedAt: new Date(),
        },
      });

      downloaded++;
      console.log('  ✓ Downloaded:', filename, (size / 1024 / 1024).toFixed(1) + 'MB');
    } catch (e) {
      failed++;
      console.log('  ✗ Error:', e.message?.slice(0, 50));
    }
  }

  console.log('\n✅ Done! Downloaded:', downloaded, '| Failed:', failed);
  process.exit(0);
}

run().catch(e => { console.error('Fatal:', e.message); process.exit(1); });
