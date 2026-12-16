const axios = require('axios');
const mongoose = require('mongoose');
const token = process.env.APIFY_TOKEN;
if (!token) {
  console.error('APIFY_TOKEN is required');
  process.exit(1);
}
const userId = '6a132f1b8dcc0db9c4fa04f1';
const igUsername = 'arashniknam4';

async function startRun(url, limit) {
  const r = await axios.post('https://api.apify.com/v2/acts/apify~instagram-scraper/runs',
    { directUrls: [url], resultsType: 'posts', resultsLimit: limit, addParentData: false },
    { params: { token }, timeout: 10000 }
  );
  return r.data?.data?.id;
}

async function waitRun(runId) {
  for (let i = 0; i < 36; i++) {
    await new Promise(r => setTimeout(r, 5000));
    const r = await axios.get('https://api.apify.com/v2/actor-runs/' + runId, { params: { token }, timeout: 5000 });
    const s = r.data?.data?.status;
    process.stdout.write('.');
    if (s === 'SUCCEEDED') return r.data.data.defaultDatasetId;
    if (s === 'FAILED' || s === 'ABORTED') return null;
  }
  return null;
}

async function getItems(datasetId, limit) {
  const r = await axios.get('https://api.apify.com/v2/datasets/' + datasetId + '/items',
    { params: { token, limit }, timeout: 10000 }
  );
  return r.data || [];
}

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('DB connected');

  // Try user's account first
  console.log('Fetching @' + igUsername + '...');
  let runId = await startRun('https://www.instagram.com/' + igUsername + '/', 10);
  console.log('Run:', runId);
  let dsId = await waitRun(runId);
  let posts = dsId ? await getItems(dsId, 10) : [];
  console.log('\nPosts from @' + igUsername + ':', posts.length);

  // If empty (private/no posts), use demo data
  if (!posts.length) {
    console.log('Profile empty/private. Using @instagram as demo...');
    runId = await startRun('https://www.instagram.com/instagram/', 5);
    console.log('Demo run:', runId);
    dsId = await waitRun(runId);
    posts = dsId ? await getItems(dsId, 5) : [];
    console.log('\nDemo posts:', posts.length);
  }

  if (!posts.length) { console.log('No posts available'); process.exit(0); }

  const col = mongoose.connection.db.collection('content');
  let imported = 0, skipped = 0;

  for (const post of posts) {
    const instagramId = post.id || post.shortCode;
    if (!instagramId) continue;
    const existing = await col.findOne({ 'sourceMetadata.instagramId': instagramId });
    if (existing) { skipped++; continue; }

    await col.insertOne({
      userId: new mongoose.Types.ObjectId(userId),
      type: post.type === 'Video' ? 'video' : 'image',
      title: (post.caption || ('پست اینستاگرام @' + igUsername)).slice(0, 100).replace(/\n/g, ' '),
      description: post.caption || '',
      caption: post.caption || '',
      source: 'instagram',
      sourceMetadata: {
        instagramUrl: post.url || ('https://www.instagram.com/p/' + post.shortCode + '/'),
        instagramId: instagramId,
        originalCaption: post.caption,
        originalDate: post.timestamp ? new Date(post.timestamp) : new Date()
      },
      media: {
        original: { url: post.displayUrl || post.videoUrl || '', cdnUrl: post.displayUrl || post.videoUrl || '', size: 0 },
        thumbnail: post.displayUrl || ''
      },
      metadata: {
        duration: post.videoDuration,
        resolution: { width: 1080, height: 1080 },
        size: 0,
        format: post.type === 'Video' ? 'mp4' : 'jpg'
      },
      products: [],
      tags: (post.caption || '').match(/#[\w\u0600-\u06FF]+/g)?.map(t => t.slice(1)) || [],
      status: 'ready',
      visibility: 'public',
      analytics: { views: post.likesCount || 0, uniqueViews: 0 },
      publishedAt: post.timestamp ? new Date(post.timestamp) : new Date(),
      createdAt: new Date(),
      updatedAt: new Date()
    });
    imported++;
    console.log('✓', post.shortCode, '|', post.type, '|', (post.caption || '').slice(0, 50));
  }

  console.log('\n✅ Done! imported:', imported, 'skipped:', skipped);
  process.exit(0);
}

run().catch(e => { console.error('Error:', e.message); process.exit(1); });
