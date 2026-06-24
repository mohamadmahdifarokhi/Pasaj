#!/usr/bin/env ts-node
/**
 * seed-and-sync-pages.ts
 *
 * For each Instagram page below:
 *   1. Creates (or refreshes) a dedicated user account (verified IG handle).
 *   2. Creates a storefront for that user.
 *   3. Fetches the last 5 posts via Apify and inserts them as Content docs.
 *
 * Also (re)creates the admin account.
 *
 * Usage (inside backend container — APIFY_TOKEN + MONGODB_URI already set):
 *   npx ts-node src/scripts/seed-and-sync-pages.ts
 */

import { connect, connection, Connection, Types } from 'mongoose';
import * as bcrypt from 'bcrypt';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import axios from 'axios';

const BCRYPT_COST = 12;
const POSTS_PER_PAGE = 10;
const APIFY_BASE = 'https://api.apify.com/v2';
const APIFY_TOKEN = process.env.APIFY_TOKEN || '';
const UPLOAD_DIR = process.env.UPLOAD_DIR || '/app/uploads';

const now = () => new Date();
const daysFromNow = (d: number) => new Date(Date.now() + d * 24 * 60 * 60 * 1000);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const IG_HEADERS = {
  Referer: 'https://www.instagram.com/',
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
};

/**
 * Download an Instagram CDN file into local /uploads so the URL never expires.
 * Returns a stable local path (/api/uploads/...) or '' on failure.
 */
async function downloadMedia(url: string, userId: string, contentId: string, suffix: string, forceExt?: string): Promise<string> {
  if (!url || !/^https?:\/\//.test(url)) return '';
  try {
    const userDir = path.join(UPLOAD_DIR, userId);
    if (!fs.existsSync(userDir)) fs.mkdirSync(userDir, { recursive: true });

    const hash = crypto.createHash('md5').update(url).digest('hex').slice(0, 12);
    const noQuery = url.split('?')[0];
    const ext = forceExt || (noQuery.includes('.mp4') ? 'mp4' : noQuery.includes('.png') ? 'png' : noQuery.includes('.webp') ? 'webp' : 'jpg');
    const filename = `${contentId.slice(-8)}_${suffix}_${hash}.${ext}`;
    const filepath = path.join(userDir, filename);

    if (fs.existsSync(filepath) && fs.statSync(filepath).size > 0) {
      return `/api/uploads/${userId}/${filename}`;
    }

    const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 45000, headers: IG_HEADERS });
    if (res.status !== 200 || !res.data) return '';
    fs.writeFileSync(filepath, Buffer.from(res.data));
    return `/api/uploads/${userId}/${filename}`;
  } catch (err: any) {
    console.warn(`      ⚠ download failed (${suffix}): ${err.message}`);
    return '';
  }
}

// ── Pages → users ─────────────────────────────────────────────────────────────
interface PageSpec {
  handle: string;       // Instagram handle (without @)
  username: string;     // platform username / storefront slug (sanitized)
  displayName: string;
}

const PAGES: PageSpec[] = [
  { handle: 'arayeshi.loreal',   username: 'arayeshi_loreal',   displayName: 'آرایشی لورال' },
  { handle: 'lalehrokhstore',    username: 'lalehrokhstore',    displayName: 'فروشگاه لاله‌رخ' },
  { handle: 'niama.beauty',      username: 'niama_beauty',      displayName: 'نیما بیوتی' },
  { handle: 'arayeshichanel20',  username: 'arayeshichanel20',  displayName: 'آرایشی شنل' },
  { handle: 'applechiii.ir',     username: 'applechiii_ir',     displayName: 'اپلچی' },
];

const ADMIN = {
  email: 'admin@pasaj.ir',
  password: 'Admin@Pasaj1403',
  username: 'admin',
  displayName: 'مدیر سیستم',
  phone: '+989000000000',
};

// Per-user password derived from the handle for easy testing.
function passwordFor(username: string): string {
  return `Pasaj@${username.replace(/[^a-zA-Z0-9]/g, '')}1403`.slice(0, 40);
}
function emailFor(username: string): string {
  return `${username}@pasaj.ir`;
}

// ── Apify fetch ─────────────────────────────────────────────────────────────
interface IgComment {
  username: string;
  text: string;
  likes: number;
  timestamp: string;
  source: string;
}
interface NormalizedPost {
  instagramId: string;
  shortCode: string;
  type: 'image' | 'video';
  url: string;
  displayUrl: string;
  videoUrl?: string;
  caption: string;
  timestamp: Date;
  likesCount: number;
  commentsCount: number;
  viewsCount: number;
  comments: IgComment[];
  sidecarImages: string[];
}

function mapComments(raw: any[]): IgComment[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((c) => c && (c.text || c.ownerUsername))
    .map((c) => ({
      username: c.ownerUsername || c.username || 'instagram_user',
      text: c.text || '',
      likes: c.likesCount || c.likes || 0,
      timestamp: c.timestamp || '',
      source: 'instagram',
    }));
}

async function fetchPosts(handle: string, max: number): Promise<NormalizedPost[]> {
  if (!APIFY_TOKEN) {
    console.warn('   ⚠ APIFY_TOKEN not set — skipping post fetch');
    return [];
  }
  try {
    const runRes = await axios.post(
      `${APIFY_BASE}/acts/apify~instagram-scraper/runs`,
      {
        directUrls: [`https://www.instagram.com/${handle}/`],
        resultsType: 'posts',
        resultsLimit: max,
        addParentData: false,
      },
      { params: { token: APIFY_TOKEN }, timeout: 15000 },
    );
    const runId = runRes.data?.data?.id;
    if (!runId) throw new Error('no run id');

    // Poll up to 3 min
    const deadline = Date.now() + 180_000;
    let datasetId: string | null = null;
    while (Date.now() < deadline) {
      await sleep(5000);
      const st = await axios.get(`${APIFY_BASE}/actor-runs/${runId}`, {
        params: { token: APIFY_TOKEN }, timeout: 30000,
      });
      const status = st.data?.data?.status;
      if (status === 'SUCCEEDED') { datasetId = st.data.data.defaultDatasetId; break; }
      if (status === 'FAILED' || status === 'ABORTED') throw new Error(`run ${status}`);
    }
    if (!datasetId) throw new Error('run timed out');

    const dataRes = await axios.get(`${APIFY_BASE}/datasets/${datasetId}/items`, {
      params: { token: APIFY_TOKEN, limit: max }, timeout: 20000,
    });
    const items: any[] = dataRes.data || [];
    return items.slice(0, max).map((item) => {
      // Apify's `posts` result already includes latestComments (+ firstComment)
      // with text/username — no extra request/cost needed.
      const comments = mapComments(item.latestComments || []);
      if (comments.length === 0 && item.firstComment) {
        comments.push({ username: item.ownerUsername || handle, text: item.firstComment, likes: 0, timestamp: item.timestamp || '', source: 'instagram' });
      }
      return {
        instagramId: item.id || item.shortCode,
        shortCode: item.shortCode,
        type: item.type === 'Video' ? 'video' : 'image',
        url: item.url || `https://www.instagram.com/p/${item.shortCode}/`,
        displayUrl: item.displayUrl || item.thumbnailUrl || '',
        videoUrl: item.videoUrl,
        caption: item.caption || '',
        timestamp: item.timestamp ? new Date(item.timestamp) : new Date(),
        likesCount: item.likesCount || 0,
        commentsCount: item.commentsCount || 0,
        viewsCount: item.videoViewCount || item.videoPlayCount || 0,
        comments,
        sidecarImages: Array.isArray(item.images) ? item.images.filter(Boolean) : [],
      };
    });
  } catch (err: any) {
    console.warn(`   ⚠ Apify fetch failed for @${handle}: ${err.message}`);
    return [];
  }
}

function extractHashtags(caption: string): string[] {
  if (!caption) return [];
  return (caption.match(/#[\w\u0600-\u06FF]+/g) || []).map((t) => t.slice(1)).slice(0, 20);
}

// ── Seed ────────────────────────────────────────────────────────────────────
async function upsertUser(
  conn: Connection,
  spec: { email: string; username: string; displayName: string; phone: string; password: string; isAdmin: boolean; igHandle?: string },
): Promise<Types.ObjectId> {
  const users = conn.collection('users');
  const passwordHash = await bcrypt.hash(spec.password, BCRYPT_COST);

  const existing = await users.findOne({ email: spec.email });
  const _id = existing?._id ?? new Types.ObjectId();

  const doc = {
    email: spec.email,
    username: spec.username,
    phone: spec.phone,
    phoneVerified: true,
    emailVerified: true,
    passwordHash,
    profile: { displayName: spec.displayName, bio: spec.igHandle ? `پیج اینستاگرام @${spec.igHandle}` : 'مدیر سیستم پاساژ' },
    instagram: spec.igHandle
      ? { username: spec.igHandle, verified: true, verifiedAt: now() }
      : { verified: false },
    subscription: {
      plan: spec.isAdmin ? 'enterprise' : 'pro',
      status: 'active',
      currentPeriodEnd: spec.isAdmin ? daysFromNow(365 * 100) : daysFromNow(365),
    },
    settings: { language: 'fa', timezone: 'Asia/Tehran', notifications: { email: true, push: true, sms: false } },
    isAdmin: spec.isAdmin,
    lastLoginAt: now(),
    updatedAt: now(),
    ...(existing ? {} : { createdAt: now() }),
  };

  await users.updateOne({ _id }, { $set: doc }, { upsert: true });
  return _id;
}

async function upsertStorefront(conn: Connection, ownerId: Types.ObjectId, spec: PageSpec, email: string, phone: string) {
  const storefronts = conn.collection('storefronts');
  await storefronts.updateOne(
    { userId: ownerId },
    {
      $set: {
        userId: ownerId,
        slug: spec.username,
        theme: {
          primaryColor: '#EC4899', secondaryColor: '#A855F7', backgroundColor: '#0a0a12',
          textColor: '#F9FAFB', fontFamily: 'Vazir', layout: 'grid', gridColumns: 3,
        },
        branding: { showPoweredBy: true },
        seo: {
          title: spec.displayName,
          description: `فروشگاه ${spec.displayName} — پیج @${spec.handle}`,
          keywords: ['پاساژ', 'فروشگاه', spec.displayName],
        },
        socialLinks: { instagram: `https://instagram.com/${spec.handle}` },
        settings: {
          showProductPrices: true, showViewCounts: true, enableSearch: true, enableFilters: true,
          contactInfo: { email, phone },
        },
        analytics: { totalViews: 0, uniqueVisitors: 0, averageSessionDuration: 0 },
        updatedAt: now(),
      },
      $setOnInsert: { createdAt: now() },
    },
    { upsert: true },
  );
}

async function syncPosts(conn: Connection, ownerId: Types.ObjectId, spec: PageSpec): Promise<{ imported: number; updated: number }> {
  const content = conn.collection('content');
  const ownerStr = ownerId.toString();

  const posts = await fetchPosts(spec.handle, POSTS_PER_PAGE);
  let imported = 0;
  let updated = 0;

  for (const post of posts) {
    const existing = await content.findOne({ userId: ownerId, 'sourceMetadata.instagramId': post.instagramId });
    const contentId = (existing?._id || new Types.ObjectId()).toString();

    // Download media locally so URLs never expire (fixes video playback).
    const localThumb = await downloadMedia(post.displayUrl, ownerStr, contentId, 'thumb');
    let localVideo = '';
    if (post.type === 'video' && post.videoUrl) {
      localVideo = await downloadMedia(post.videoUrl, ownerStr, contentId, 'video', 'mp4');
    }
    const localOriginal = post.type === 'video' ? (localVideo || localThumb) : localThumb;

    const sourceMetadata = {
      instagramUrl: post.url,
      instagramId: post.instagramId,
      originalCaption: post.caption,
      originalDate: post.timestamp,
      instagramLikes: post.likesCount,
      instagramComments: Math.max(post.commentsCount, post.comments.length),
      instagramViews: post.viewsCount,
      instagramSaves: 0,
      videoUrl: localVideo || post.videoUrl || undefined,
      instagramCommentsData: post.comments,
    };

    const media = {
      original: { url: localOriginal || post.displayUrl, cdnUrl: localOriginal || post.displayUrl, size: 0 },
      thumbnail: localThumb || post.displayUrl || '',
    };

    if (existing) {
      // Re-sync: refresh media URLs + comments + engagement so data is complete.
      await content.updateOne(
        { _id: existing._id },
        {
          $set: {
            caption: post.caption || existing.caption,
            sourceMetadata,
            media,
            tags: extractHashtags(post.caption),
            publishedAt: post.timestamp,
            status: 'ready',
            updatedAt: now(),
          },
        },
      );
      updated++;
    } else {
      await content.insertOne({
        _id: new Types.ObjectId(contentId),
        userId: ownerId,
        type: post.type,
        title: post.caption ? post.caption.slice(0, 100).replace(/\n/g, ' ') : `پست اینستاگرام @${spec.handle}`,
        description: post.caption || '',
        caption: post.caption || '',
        source: 'instagram',
        sourceMetadata,
        media,
        metadata: { resolution: { width: 1080, height: 1080 }, size: 0, format: post.type === 'video' ? 'mp4' : 'jpg' },
        products: [],
        tags: extractHashtags(post.caption),
        status: 'ready',
        visibility: 'public',
        analytics: { views: post.viewsCount || 0, uniqueViews: 0, likes: 0, comments: 0, saves: 0, shares: 0 },
        publishedAt: post.timestamp,
        createdAt: now(),
        updatedAt: now(),
      });
      imported++;
    }
  }
  return { imported, updated };
}

async function main() {
  const uri =
    process.env.MONGODB_URI ||
    'mongodb://pasaj_admin:pasaj_dev_password@localhost:27019/pasaj_dev?authSource=admin';

  console.log('\n══════════════════════════════════════════════════');
  console.log('  پاساژ — ساخت یوزرها + سینک ۵ پست آخر هر پیج');
  console.log('══════════════════════════════════════════════════');
  console.log(`  MongoDB: ${uri}`);
  console.log(`  Apify:   ${APIFY_TOKEN ? 'configured ✓' : 'NOT configured ✗'}\n`);

  await connect(uri);
  const conn = connection;

  // Admin
  await upsertUser(conn, { ...ADMIN, isAdmin: true });
  console.log('✅ ادمین ساخته/آپدیت شد\n');

  const credentials: { page: string; email: string; password: string; storefront: string; synced: number }[] = [];

  for (let i = 0; i < PAGES.length; i++) {
    const spec = PAGES[i];
    const email = emailFor(spec.username);
    const password = passwordFor(spec.username);
    const phone = `+98912000${String(1000 + i).slice(-4)}`;

    console.log(`▶ @${spec.handle}`);
    const ownerId = await upsertUser(conn, {
      email, username: spec.username, displayName: spec.displayName, phone, password,
      isAdmin: false, igHandle: spec.handle,
    });
    await upsertStorefront(conn, ownerId, spec, email, phone);
    const { imported, updated } = await syncPosts(conn, ownerId, spec);
    console.log(`   ✓ user + storefront + ${imported} پست جدید، ${updated} آپدیت\n`);

    credentials.push({ page: spec.handle, email, password, storefront: `/${spec.username}`, synced: imported + updated });
  }

  // ── Report ──
  console.log('══════════════════════════════════════════════════');
  console.log('  حساب‌های تست (ورود با ایمیل + پسورد):');
  console.log('══════════════════════════════════════════════════\n');
  console.log(`  ادمین → ${ADMIN.email}  /  ${ADMIN.password}`);
  console.log('  (ورود ادمین: /admin/login)\n');
  for (const c of credentials) {
    console.log(`  پیج @${c.page}`);
    console.log(`     ایمیل:     ${c.email}`);
    console.log(`     پسورد:     ${c.password}`);
    console.log(`     فروشگاه:   ${c.storefront}`);
    console.log(`     پست‌های سینک‌شده: ${c.synced}\n`);
  }

  await conn.close();
  console.log('🔌 اتصال بسته شد.\n');
}

main().catch((err) => {
  console.error('\n❌ خطا:', err?.message || err);
  process.exit(1);
});
