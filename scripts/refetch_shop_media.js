/**
 * refetch_shop_media.js
 *
 * The local media files for the seeded Instagram shop content were lost (the
 * uploads volume was empty after a DB-only restore). Instagram CDN URLs in the
 * DB had also expired. This script re-scrapes each shop's Instagram account via
 * Apify, downloads the fresh media into local persistent storage (/app/uploads),
 * and rewrites the DB to point at /api/uploads/... so it never 404s again.
 *
 * Matches existing content by sourceMetadata.instagramId; if a post no longer
 * exists upstream it is skipped (its card stays blank).
 *
 * Run INSIDE the backend container (has axios + mongoose + /app/uploads volume):
 *   docker exec pasaj-backend node /app/scripts/refetch_shop_media.js
 */
const axios = require('axios');
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const TOKEN = process.env.APIFY_TOKEN;
const MONGODB_URI = process.env.MONGODB_URI;
const UPLOAD_DIR = process.env.UPLOAD_DIR || '/app/uploads';

// Instagram handles to refresh (handle -> nothing; user is matched by IG handle in DB)
const HANDLES = [
  'arayeshi.loreal',
  'lalehrokhstore',
  'niama.beauty',
  'arayeshichanel20',
  'applechiii.ir',
];

const IG_HEADERS = {
  Referer: 'https://www.instagram.com/',
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
};

function extOf(url, fallback) {
  const p = (url || '').split('?')[0].toLowerCase();
  if (p.includes('.mp4')) return 'mp4';
  if (p.includes('.webp')) return 'webp';
  if (p.includes('.png')) return 'png';
  if (p.includes('.jpg') || p.includes('.jpeg')) return 'jpg';
  return fallback;
}

async function startAndWait(handle, limit) {
  const url = `https://www.instagram.com/${handle}/`;
  const r = await axios.post(
    'https://api.apify.com/v2/acts/apify~instagram-scraper/runs',
    { directUrls: [url], resultsType: 'posts', resultsLimit: limit, addParentData: false },
    { params: { token: TOKEN }, timeout: 15000 },
  );
  const runId = r.data?.data?.id;
  process.stdout.write(`    apify run ${runId} `);
  for (let i = 0; i < 60; i++) {
    await new Promise((res) => setTimeout(res, 5000));
    const s = await axios.get(`https://api.apify.com/v2/actor-runs/${runId}`, {
      params: { token: TOKEN },
      timeout: 8000,
    });
    const status = s.data?.data?.status;
    process.stdout.write('.');
    if (status === 'SUCCEEDED') {
      process.stdout.write(' done\n');
      return s.data.data.defaultDatasetId;
    }
    if (status === 'FAILED' || status === 'ABORTED' || status === 'TIMED-OUT') {
      process.stdout.write(` ${status}\n`);
      return null;
    }
  }
  process.stdout.write(' timeout\n');
  return null;
}

async function download(url, filepath, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 60000,
        headers: IG_HEADERS,
      });
      if (r.status === 200 && r.data) {
        fs.writeFileSync(filepath, Buffer.from(r.data));
        return fs.statSync(filepath).size;
      }
    } catch (e) {
      if (i < tries - 1) await new Promise((res) => setTimeout(res, 1500 * (i + 1)));
    }
  }
  return 0;
}

async function run() {
  if (!TOKEN) throw new Error('APIFY_TOKEN not set');
  await mongoose.connect(MONGODB_URI);
  console.log('DB connected. uploadDir =', UPLOAD_DIR);
  const users = mongoose.connection.db.collection('users');
  const content = mongoose.connection.db.collection('content');

  let totalUpdated = 0;
  let totalMedia = 0;
  let totalFailed = 0;

  for (const handle of HANDLES) {
    console.log(`\n→ @${handle}`);
    const user = await users.findOne({ 'instagram.username': handle });
    if (!user) {
      console.log('  ! no user with this IG handle, skipping');
      continue;
    }
    const userId = user._id;
    const docCount = await content.countDocuments({ userId });
    const dsId = await startAndWait(handle, Math.max(docCount, 12));
    if (!dsId) {
      console.log('  ! scrape failed, skipping');
      continue;
    }

    const items = await axios.get(`https://api.apify.com/v2/datasets/${dsId}/items`, {
      params: { token: TOKEN, limit: 50 },
      timeout: 20000,
    });
    const posts = items.data || [];
    console.log(`  fetched ${posts.length} posts`);

    const userDir = path.join(UPLOAD_DIR, userId.toString());
    if (!fs.existsSync(userDir)) fs.mkdirSync(userDir, { recursive: true });

    for (const post of posts) {
      const instagramId = post.id || post.shortCode;
      if (!instagramId) continue;

      const doc = await content.findOne({
        userId,
        'sourceMetadata.instagramId': instagramId,
      });
      if (!doc) continue; // only fixing existing content

      const isVideo = post.type === 'Video' || !!post.videoUrl;
      const mediaUrl = post.videoUrl || post.displayUrl;
      const thumbUrl = post.displayUrl;
      if (!mediaUrl) continue;

      const idTail = doc._id.toString().slice(-8);

      // main media
      const mhash = crypto.createHash('md5').update(mediaUrl).digest('hex').slice(0, 12);
      const mext = extOf(mediaUrl, isVideo ? 'mp4' : 'jpg');
      const mname = `${idTail}_${isVideo ? 'video' : 'orig'}_${mhash}.${mext}`;
      const msize = await download(mediaUrl, path.join(userDir, mname));

      // thumbnail (always an image)
      let tname = mname;
      if (thumbUrl) {
        const thash = crypto.createHash('md5').update(thumbUrl).digest('hex').slice(0, 12);
        tname = `${idTail}_thumb_${thash}.jpg`;
        await download(thumbUrl, path.join(userDir, tname));
      }

      if (msize === 0) {
        totalFailed++;
        continue;
      }

      const localMedia = `/api/uploads/${userId.toString()}/${mname}`;
      const localThumb = `/api/uploads/${userId.toString()}/${tname}`;

      await content.updateOne(
        { _id: doc._id },
        {
          $set: {
            'media.original.url': localMedia,
            'media.original.cdnUrl': localMedia,
            'media.original.size': msize,
            'media.thumbnail': localThumb,
            type: isVideo ? 'video' : 'image',
            updatedAt: new Date(),
          },
        },
      );
      totalUpdated++;
      totalMedia += msize;
      process.stdout.write(`  ✓ ${mname} (${(msize / 1024 / 1024).toFixed(1)}MB)\n`);
    }
  }

  console.log(
    `\n✅ Done. Updated ${totalUpdated} content items, ${(totalMedia / 1024 / 1024).toFixed(1)}MB downloaded, ${totalFailed} failed.`,
  );
  await mongoose.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error('✗ Failed:', err.message);
  process.exit(1);
});
