/**
 * localize_media.js
 * Downloads each content item's Instagram media into local persistent storage
 * (/app/uploads) and rewrites the DB to point at /api/uploads/... so images and
 * videos are served from our own origin (no Instagram 403, no URL expiry).
 *
 * Run INSIDE the backend container (has axios/mongoose + /app/uploads volume).
 */
const axios = require('axios');
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const mongoUri =
  process.env.MONGODB_URI ||
  'mongodb://pasaj_admin:pasaj_dev_password@mongodb:27017/pasaj_dev?authSource=admin';
const uploadDir = process.env.UPLOAD_DIR || '/app/uploads';

const IG_HEADERS = {
  Referer: 'https://www.instagram.com/',
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
};

function extOf(url, fallback) {
  const p = url.split('?')[0].toLowerCase();
  if (p.includes('.mp4')) return 'mp4';
  if (p.includes('.webp')) return 'webp';
  if (p.includes('.png')) return 'png';
  return fallback;
}

async function downloadWithRetry(url, filepath, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 45000,
        headers: IG_HEADERS,
      });
      if (r.status === 200 && r.data) {
        fs.writeFileSync(filepath, Buffer.from(r.data));
        return fs.statSync(filepath).size;
      }
    } catch (e) {
      const code = e.response && e.response.status;
      if (i < tries - 1) await new Promise((res) => setTimeout(res, 1500 * (i + 1)));
      if (i === tries - 1) throw new Error('status ' + (code || e.message));
    }
  }
  return 0;
}

async function run() {
  await mongoose.connect(mongoUri);
  console.log('DB connected. uploadDir =', uploadDir);
  const col = mongoose.connection.db.collection('content');
  const docs = await col.find({ status: 'ready' }).toArray();
  console.log('Content docs:', docs.length);

  let dl = 0,
    skip = 0,
    fail = 0;

  for (const doc of docs) {
    const userId = doc.userId.toString();
    const idTail = doc._id.toString().slice(-8);
    const userDir = path.join(uploadDir, userId);
    if (!fs.existsSync(userDir)) fs.mkdirSync(userDir, { recursive: true });

    const thumbUrl = doc.media?.thumbnail || '';
    const origUrl = doc.media?.original?.url || doc.media?.original?.cdnUrl || '';

    // Only process remote (instagram) URLs
    const isRemote = (u) => u && (u.startsWith('http://') || u.startsWith('https://')) && !u.includes('/api/uploads/');

    try {
      const update = { updatedAt: new Date() };

      // Thumbnail (always an image)
      if (isRemote(thumbUrl)) {
        const hash = crypto.createHash('md5').update(thumbUrl).digest('hex').slice(0, 12);
        const fname = `${idTail}_thumb_${hash}.jpg`;
        const fpath = path.join(userDir, fname);
        if (!(fs.existsSync(fpath) && fs.statSync(fpath).size > 0)) {
          const size = await downloadWithRetry(thumbUrl, fpath);
          console.log(`  thumb ${fname} ${(size / 1024).toFixed(0)}KB`);
        }
        update['media.thumbnail'] = `/api/uploads/${userId}/${fname}`;
      }

      // Original (image or video)
      if (isRemote(origUrl)) {
        const ext = extOf(origUrl, doc.type === 'video' ? 'mp4' : 'jpg');
        const hash = crypto.createHash('md5').update(origUrl).digest('hex').slice(0, 12);
        const fname = `${idTail}_orig_${hash}.${ext}`;
        const fpath = path.join(userDir, fname);
        if (!(fs.existsSync(fpath) && fs.statSync(fpath).size > 0)) {
          const size = await downloadWithRetry(origUrl, fpath);
          console.log(`  orig  ${fname} ${(size / 1024 / 1024).toFixed(2)}MB`);
        }
        update['media.original.url'] = `/api/uploads/${userId}/${fname}`;
        update['media.original.cdnUrl'] = `/api/uploads/${userId}/${fname}`;
        update['media.original.size'] = fs.statSync(fpath).size;
      }

      if (update['media.thumbnail'] || update['media.original.url']) {
        await col.updateOne({ _id: doc._id }, { $set: update });
        dl++;
      } else {
        skip++;
      }
    } catch (e) {
      console.log('  FAIL', idTail, '-', e.message);
      fail++;
    }
  }

  console.log(`\nDone. Localized: ${dl}, skipped: ${skip}, failed: ${fail}`);
  process.exit(0);
}

run().catch((e) => {
  console.error('Error:', e.message);
  process.exit(1);
});
