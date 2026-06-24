const { MongoClient, ObjectId } = require('mongodb');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const userId = '6a132f1b8dcc0db9c4fa04f1';
const uploadDir = '/app/uploads';
const mongoUri = 'mongodb://pasaj_admin:pasaj_dev_password@mongodb:27017/pasaj_dev?authSource=admin';

async function run() {
  const client = await MongoClient.connect(mongoUri);
  const col = client.db('pasaj_dev').collection('content');
  const docs = await col.find({ userId: new ObjectId(userId) }).toArray();
  console.log('Posts:', docs.length);

  const userDir = path.join(uploadDir, userId);
  if (!fs.existsSync(userDir)) fs.mkdirSync(userDir, { recursive: true });

  let downloaded = 0, failed = 0, skipped = 0;

  for (const doc of docs) {
    const url = doc.media?.original?.url || '';
    const thumbUrl = doc.media?.thumbnail || '';

    if (!url || url.startsWith('/api/uploads/')) {
      skipped++;
      continue;
    }

    try {
      const hash = crypto.createHash('md5').update(url).digest('hex').slice(0, 12);
      const ext = url.includes('.mp4') ? 'mp4' : 'jpg';
      const filename = doc._id.toString().slice(-8) + '_orig_' + hash + '.' + ext;
      const filepath = path.join(userDir, filename);

      if (!fs.existsSync(filepath)) {
        const r = await axios.get(url, { responseType: 'arraybuffer', timeout: 60000, headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.instagram.com/' } });
        fs.writeFileSync(filepath, Buffer.from(r.data));
        console.log('  DL:', filename, '(' + (r.data.byteLength / 1024 / 1024).toFixed(1) + ' MB)');
      } else {
        console.log('  EXISTS:', filename);
      }

      const localUrl = '/api/uploads/' + userId + '/' + filename;

      // Download thumbnail
      let localThumb = localUrl;
      if (thumbUrl && thumbUrl !== url && !thumbUrl.startsWith('/api/uploads/')) {
        const thash = crypto.createHash('md5').update(thumbUrl).digest('hex').slice(0, 12);
        const tfilename = doc._id.toString().slice(-8) + '_thumb_' + thash + '.jpg';
        const tfilepath = path.join(userDir, tfilename);
        if (!fs.existsSync(tfilepath)) {
          const tr = await axios.get(thumbUrl, { responseType: 'arraybuffer', timeout: 30000, headers: { 'User-Agent': 'Mozilla/5.0' } });
          fs.writeFileSync(tfilepath, Buffer.from(tr.data));
        }
        localThumb = '/api/uploads/' + userId + '/' + tfilename;
      }

      await col.updateOne({ _id: doc._id }, { $set: { 'media.original.url': localUrl, 'media.original.cdnUrl': localUrl, 'media.thumbnail': localThumb, updatedAt: new Date() } });
      downloaded++;
    } catch (e) {
      console.log('  FAIL:', (doc.title || '').slice(0, 30), '-', e.message?.slice(0, 60));
      failed++;
    }
  }

  console.log('\nDone! Downloaded:', downloaded, '| Failed:', failed, '| Skipped:', skipped);
  await client.close();
}

run().catch(e => { console.error(e.message); process.exit(1); });
