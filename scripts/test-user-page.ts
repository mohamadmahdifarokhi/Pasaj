#!/usr/bin/env ts-node
/**
 * test-user-page.ts
 *
 * Test script to verify that a user's posts are displaying correctly.
 *
 * Usage:
 *   npx ts-node scripts/test-user-page.ts <userId>
 *   npx ts-node scripts/test-user-page.ts <userId> --verbose
 *   npx ts-node scripts/test-user-page.ts <userId> --username myuser
 *
 * Examples:
 *   npx ts-node scripts/test-user-page.ts 507f1f77bcf86cd799439011
 *   npx ts-node scripts/test-user-page.ts 507f1f77bcf86cd799439011 --verbose
 */

import axios, { AxiosError } from 'axios';

const API_URL = process.env.API_URL || 'http://localhost:3001/api';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

interface TestResult {
  name: string;
  passed: boolean;
  message: string;
  data?: any;
}

const results: TestResult[] = [];
const verbose = process.argv.includes('--verbose');
const usernameFlag = process.argv.indexOf('--username');
let overrideUsername: string | null = usernameFlag !== -1 ? process.argv[usernameFlag + 1] : null;

function pass(name: string, message: string, data?: any) {
  results.push({ name, passed: true, message, data });
  console.log(`  ✅ ${name}: ${message}`);
  if (verbose && data) console.log('     Data:', JSON.stringify(data, null, 2));
}

function fail(name: string, message: string, data?: any) {
  results.push({ name, passed: false, message, data });
  console.log(`  ❌ ${name}: ${message}`);
  if (data) console.log('     Error:', JSON.stringify(data, null, 2));
}

function warn(name: string, message: string) {
  console.log(`  ⚠️  ${name}: ${message}`);
}

async function runTests(userId: string) {
  console.log('\n═══════════════════════════════════════════════════');
  console.log('  پاساژ — تست صفحه کاربر');
  console.log('═══════════════════════════════════════════════════');
  console.log(`  User ID: ${userId}`);
  console.log(`  API: ${API_URL}`);
  console.log(`  Frontend: ${FRONTEND_URL}`);
  console.log('───────────────────────────────────────────────────\n');

  // ─── 1. Fetch user info ────────────────────────────────────────────────────
  console.log('📋 Step 1: Fetching user info...');
  let username = overrideUsername;
  let user: any = null;

  try {
    const res = await axios.get(`${API_URL}/auth/me`, { withCredentials: true });
    user = res.data;
    if (!username) username = user.username;
    pass('User Info', `Found user: @${username} (${user.email || 'no email'})`);
  } catch (err: any) {
    if (!username) {
      fail('User Info', 'Could not fetch user — provide --username flag or ensure auth cookie is set', err.message);
      // Try to look up by userId via admin endpoint
      try {
        const res = await axios.get(`${API_URL}/admin/users/${userId}`, { withCredentials: true });
        user = res.data;
        username = user.username;
        pass('User Info (admin)', `Found user via admin: @${username}`);
      } catch {
        fail('User Info (admin)', 'Could not fetch user via admin endpoint either');
        console.log('\n  ℹ️  Tip: Run with --username <username> to skip auth requirement\n');
        process.exit(1);
      }
    } else {
      warn('User Info', `Using provided username: @${username}`);
    }
  }

  // ─── 2. Storefront ────────────────────────────────────────────────────────
  console.log('\n📋 Step 2: Checking storefront...');
  try {
    const res = await axios.get(`${API_URL}/storefronts/${username}`);
    const sf = res.data;
    pass('Storefront Exists', `Slug: ${sf.slug}, Layout: ${sf.theme?.layout}`);
    if (verbose) {
      pass('Storefront Theme', `Primary: ${sf.theme?.primaryColor}, Columns: ${sf.theme?.gridColumns}`);
      pass('Storefront Settings', `Search: ${sf.settings?.enableSearch}, Filters: ${sf.settings?.enableFilters}`);
    }
  } catch (err: any) {
    if (err.response?.status === 404) {
      fail('Storefront Exists', 'Storefront not found — user may not have set one up');
    } else {
      fail('Storefront Exists', `HTTP ${err.response?.status}: ${err.message}`);
    }
  }

  // ─── 3. Content list ──────────────────────────────────────────────────────
  console.log('\n📋 Step 3: Fetching content...');
  let contentItems: any[] = [];
  try {
    const res = await axios.get(`${API_URL}/content/user/${username}?page=1&limit=20&visibility=public&status=ready`);
    const data = res.data;
    contentItems = data.content || data.items || [];
    const total = data.total || contentItems.length;

    if (contentItems.length === 0) {
      warn('Content List', 'No public/ready content found');
    } else {
      pass('Content List', `Found ${contentItems.length} items (total: ${total})`);
    }
  } catch (err: any) {
    fail('Content List', `HTTP ${err.response?.status}: ${err.message}`);
  }

  // ─── 4. Content quality checks ────────────────────────────────────────────
  if (contentItems.length > 0) {
    console.log('\n📋 Step 4: Content quality checks...');

    const withThumbnail = contentItems.filter(i => i.media?.thumbnail || i.media?.original?.cdnUrl);
    const withProducts = contentItems.filter(i => i.products && i.products.length > 0);
    const unlinked = contentItems.filter(i => !i.products || i.products.length === 0);
    const ready = contentItems.filter(i => i.status === 'ready');
    const processing = contentItems.filter(i => i.status === 'processing');
    const failed = contentItems.filter(i => i.status === 'failed');

    pass('Thumbnails', `${withThumbnail.length}/${contentItems.length} items have thumbnails`);
    pass('Product Links', `${withProducts.length}/${contentItems.length} items linked to products`);

    if (unlinked.length > 0) {
      warn('Unlinked Content', `${unlinked.length} items not linked to any product`);
      if (verbose) {
        unlinked.slice(0, 3).forEach(i => console.log(`     - ${i._id}: "${i.title || 'untitled'}"`));
      }
    }

    if (ready.length > 0) pass('Ready Status', `${ready.length} items are ready`);
    if (processing.length > 0) warn('Processing', `${processing.length} items still processing`);
    if (failed.length > 0) fail('Failed Items', `${failed.length} items failed processing`);

    // Check media URLs are accessible
    console.log('\n📋 Step 5: Checking media accessibility...');
    const sample = contentItems.slice(0, 3);
    for (const item of sample) {
      const url = item.media?.thumbnail || item.media?.original?.cdnUrl;
      if (!url) { warn(`Media [${item._id}]`, 'No URL found'); continue; }
      try {
        const res = await axios.head(url, { timeout: 5000 });
        pass(`Media [${item._id.slice(-6)}]`, `${res.status} — ${url.slice(0, 60)}...`);
      } catch (err: any) {
        fail(`Media [${item._id.slice(-6)}]`, `${err.response?.status || 'NETWORK ERROR'} — ${url.slice(0, 60)}...`);
      }
    }
  }

  // ─── 5. Products ──────────────────────────────────────────────────────────
  console.log('\n📋 Step 6: Checking products...');
  try {
    const res = await axios.get(`${API_URL}/products?limit=10`, { withCredentials: true });
    const data = res.data;
    const products = data.products || data.items || [];
    if (products.length === 0) {
      warn('Products', 'No products found');
    } else {
      pass('Products', `Found ${products.length} products`);
      const active = products.filter((p: any) => p.status === 'active');
      pass('Active Products', `${active.length}/${products.length} active`);
    }
  } catch (err: any) {
    if (err.response?.status === 401) {
      warn('Products', 'Auth required — skipping product check');
    } else {
      fail('Products', `HTTP ${err.response?.status}: ${err.message}`);
    }
  }

  // ─── 6. Search ────────────────────────────────────────────────────────────
  console.log('\n📋 Step 7: Testing search...');
  try {
    const start = Date.now();
    const res = await axios.post(`${API_URL}/search`, {
      query: '*',
      type: 'all',
      filters: { userId },
      page: 1,
      perPage: 5,
    });
    const ms = Date.now() - start;
    const total = (res.data.content?.totalHits || 0) + (res.data.products?.totalHits || 0);
    if (ms <= 200) {
      pass('Search Speed', `${ms}ms (target: ≤200ms) — ${total} total hits`);
    } else {
      warn('Search Speed', `${ms}ms (target: ≤200ms) — ${total} total hits`);
    }
  } catch (err: any) {
    fail('Search', `HTTP ${err.response?.status}: ${err.message}`);
  }

  // ─── 7. Wallet ────────────────────────────────────────────────────────────
  console.log('\n📋 Step 8: Checking wallet...');
  try {
    const res = await axios.get(`${API_URL}/wallet`, { withCredentials: true });
    pass('Wallet', `Balance: ${res.data.balance?.toLocaleString('fa-IR')} IRR`);
  } catch (err: any) {
    if (err.response?.status === 401) {
      warn('Wallet', 'Auth required — skipping wallet check');
    } else {
      fail('Wallet', `HTTP ${err.response?.status}: ${err.message}`);
    }
  }

  // ─── 8. Frontend page ─────────────────────────────────────────────────────
  console.log('\n📋 Step 9: Checking frontend page...');
  if (username) {
    try {
      const start = Date.now();
      const res = await axios.get(`${FRONTEND_URL}/${username}`, { timeout: 10000 });
      const ms = Date.now() - start;
      if (res.status === 200) {
        pass('Frontend Page', `Loaded in ${ms}ms — HTTP ${res.status}`);
        if (ms > 2000) warn('Frontend Speed', `${ms}ms exceeds 2s target for 3G`);
      } else {
        fail('Frontend Page', `HTTP ${res.status}`);
      }
    } catch (err: any) {
      fail('Frontend Page', `${err.message}`);
    }
  }

  // ─── Summary ──────────────────────────────────────────────────────────────
  const passed = results.filter(r => r.passed).length;
  const failed_count = results.filter(r => !r.passed).length;

  console.log('\n═══════════════════════════════════════════════════');
  console.log('  نتیجه تست');
  console.log('═══════════════════════════════════════════════════');
  console.log(`  ✅ موفق: ${passed}`);
  console.log(`  ❌ ناموفق: ${failed_count}`);
  console.log(`  مجموع: ${results.length}`);
  console.log('───────────────────────────────────────────────────');

  if (failed_count > 0) {
    console.log('\n  موارد ناموفق:');
    results.filter(r => !r.passed).forEach(r => {
      console.log(`  • ${r.name}: ${r.message}`);
    });
  }

  if (contentItems.length > 0) {
    const unlinkedCount = contentItems.filter(i => !i.products || i.products.length === 0).length;
    if (unlinkedCount > 0) {
      console.log(`\n  ⚠️  توجه: ${unlinkedCount} محتوا به محصولی لینک نشده‌اند.`);
      console.log(`     برای لینک کردن به داشبورد بروید: ${FRONTEND_URL}/dashboard/content`);
    }
  }

  console.log('\n  لینک صفحه کاربر:');
  console.log(`  ${FRONTEND_URL}/${username}`);
  console.log('═══════════════════════════════════════════════════\n');

  process.exit(failed_count > 0 ? 1 : 0);
}

// ─── Entry point ─────────────────────────────────────────────────────────────
const userId = process.argv[2];
if (!userId || userId.startsWith('--')) {
  console.error('\n  استفاده: npx ts-node scripts/test-user-page.ts <userId> [--verbose] [--username <username>]');
  console.error('  مثال:    npx ts-node scripts/test-user-page.ts 507f1f77bcf86cd799439011\n');
  process.exit(1);
}

runTests(userId).catch(err => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
