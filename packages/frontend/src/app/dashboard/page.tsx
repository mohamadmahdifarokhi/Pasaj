'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import StorageQuotaWidget from '../../components/StorageQuotaWidget';
import { Reveal, TiltCard, NumberTicker } from '../../components/ui';
import { Icon } from '../../components/ui/Icon';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface DashStats {
  productCount: number;
  contentCount: number;
  monthlyViews: number;
  walletBalance: number;
  unlinkedContent: number;
  storageUsedGB: number;
  storageQuotaGB: number;
  plan: string;
}

interface RecentActivity {
  type: 'content' | 'product' | 'import';
  title: string;
  time: string;
  status?: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [stats, setStats] = useState<DashStats>({
    productCount: 0,
    contentCount: 0,
    monthlyViews: 0,
    walletBalance: 0,
    unlinkedContent: 0,
    storageUsedGB: 0,
    storageQuotaGB: 10,
    plan: 'free',
  });
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [showUnlinkedBanner, setShowUnlinkedBanner] = useState(false);

  useEffect(() => {
    if (!sessionStorage.getItem('loggedIn')) { router.push('/login'); return; }
    const user = JSON.parse(sessionStorage.getItem('user') || '{}');
    setUsername(user.username || 'کاربر');
    loadStats(user.username || '');
  }, [router]);

  const loadStats = async (uname: string) => {
    setLoading(true);
    try {
      const userId = sessionStorage.getItem('userId') || '';
      const [walletRes, storageRes, contentRes, productsRes, analyticsRes] = await Promise.allSettled([
        fetch(`${API}/wallet`, { credentials: 'include' }),
        fetch(`${API}/storage/usage`, { credentials: 'include' }),
        fetch(`${API}/content/user/${uname}?limit=5&status=ready`, { credentials: 'include' }),
        fetch(`${API}/products?limit=5`, { credentials: 'include' }),
        userId ? fetch(`${API}/analytics/${userId}/summary?days=30`, { credentials: 'include' }) : Promise.reject(),
      ]);

      const newStats = { ...stats };

      if (walletRes.status === 'fulfilled' && walletRes.value.ok) {
        const w = await walletRes.value.json();
        newStats.walletBalance = w.balance || 0;
      }

      if (storageRes.status === 'fulfilled' && storageRes.value.ok) {
        const s = await storageRes.value.json();
        newStats.storageUsedGB = s.usedGB || 0;
        newStats.storageQuotaGB = s.quotaGB || 10;
        newStats.plan = s.plan || 'free';
      }

      if (contentRes.status === 'fulfilled' && contentRes.value.ok) {
        const c = await contentRes.value.json();
        const items = c.content || c.items || [];
        newStats.contentCount = c.total || items.length;
        newStats.unlinkedContent = items.filter((i: any) => !i.products || i.products.length === 0).length;

        // Build recent activity from content
        const activity: RecentActivity[] = items.slice(0, 3).map((i: any) => ({
          type: 'content' as const,
          title: i.title || i.description || 'محتوای بدون عنوان',
          time: new Date(i.createdAt).toLocaleDateString('fa-IR'),
          status: i.status,
        }));
        setRecentActivity(activity);
      }

      if (productsRes.status === 'fulfilled' && productsRes.value.ok) {
        const p = await productsRes.value.json();
        newStats.productCount = p.total || (p.products || p.items || []).length;
      }

      // Real monthly views from analytics summary (was previously always 0)
      if (analyticsRes.status === 'fulfilled' && analyticsRes.value.ok) {
        const a = await analyticsRes.value.json();
        newStats.monthlyViews = a.totalViews ?? a.views ?? 0;
      }

      setStats(newStats);
      if (newStats.unlinkedContent > 0) setShowUnlinkedBanner(true);
    } catch { /* silent */ }
    finally { setLoading(false); }
  };

  const planLabel = (p: string) => ({ free: 'رایگان', starter: 'استارتر', growth: 'رشد', enterprise: 'سازمانی' }[p] || p);
  const planColor = (p: string) => ({ free: 'text-gray-400', starter: 'text-sky-400', growth: 'text-emerald-400', enterprise: 'text-violet-400' }[p] || 'text-gray-400');

  const quickActions = [
    { label: 'افزودن محصول', icon: '📦', color: 'from-emerald-500/20 to-emerald-600/10 border-emerald-500/30 text-emerald-300 hover:border-emerald-400/60', href: '/dashboard/products' },
    { label: 'آپلود محتوا', icon: '📱', color: 'from-sky-500/20 to-sky-600/10 border-sky-500/30 text-sky-300 hover:border-sky-400/60', href: '/dashboard/content' },
    { label: 'تنظیمات فروشگاه', icon: '⚙️', color: 'from-gray-500/20 to-gray-600/10 border-gray-500/30 text-gray-300 hover:border-gray-400/60', href: '/dashboard/shop-settings' },
    { label: 'اتصال اینستاگرام', icon: '📸', color: 'from-pink-500/20 to-purple-600/10 border-pink-500/30 text-pink-300 hover:border-pink-400/60', href: '/dashboard/instagram' },
    { label: 'تأیید حساب', icon: '✅', color: 'from-emerald-500/20 to-teal-600/10 border-emerald-500/30 text-emerald-300 hover:border-emerald-400/60', href: '/dashboard/verify' },
    { label: 'مشاهده فروشگاه', icon: '🏬', color: 'from-violet-500/20 to-violet-600/10 border-violet-500/30 text-violet-300 hover:border-violet-400/60', href: username ? `/${username}` : '#' },
  ];

  const statCards = [
    { label: 'محصولات فعال', value: stats.productCount, suffix: '', icon: '📦', gradient: 'from-sky-500 to-blue-600' },
    { label: 'محتوا', value: stats.contentCount, suffix: '', icon: '📱', gradient: 'from-emerald-500 to-teal-600' },
    { label: 'بازدید این ماه', value: stats.monthlyViews, suffix: '', icon: '👁', gradient: 'from-amber-500 to-orange-600' },
    { label: 'کیف پول', value: stats.walletBalance, suffix: ' ریال', icon: '💰', gradient: 'from-fuchsia-500 to-purple-600' },
  ];

  return (
    <div className="mx-auto max-w-7xl">
        {/* Welcome */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-2xl sm:text-3xl font-black text-white font-iransans">
              خوش آمدید، <span className="text-gradient-candy">{username}</span>
            </h1>
            <span className={`text-xs px-2 py-0.5 rounded-full border border-current font-vazir ${planColor(stats.plan)}`}>
              {planLabel(stats.plan)}
            </span>
          </div>
          <p className="text-gray-400 font-vazir text-sm">فروشگاه خود را از اینجا مدیریت کنید</p>
        </div>

        {/* Unlinked content banner */}
        {showUnlinkedBanner && stats.unlinkedContent > 0 && (
          <div className="bg-gradient-to-r from-amber-500/15 to-orange-500/10 border border-amber-500/25 rounded-2xl p-4 mb-6 flex items-start gap-4">
            <span className="text-2xl flex-shrink-0"><Icon name="AlertTriangle" aria-hidden /></span>
            <div className="flex-1">
              <p className="text-amber-300 font-bold font-iransans text-sm mb-1">
                {stats.unlinkedContent.toLocaleString('fa-IR')} محتوا به محصولی لینک نشده‌اند
              </p>
              <p className="text-gray-400 font-vazir text-xs">
                توصیه می‌شود هر محتوا را به یک محصول لینک کنید تا بازدیدکنندگان بتوانند محصولات را مستقیماً خریداری کنند.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <a href="/dashboard/content" className="text-xs text-amber-400 hover:text-amber-300 font-vazir whitespace-nowrap">لینک کردن ←</a>
              <button onClick={() => setShowUnlinkedBanner(false)} className="text-gray-500 hover:text-white text-sm">✕</button>
            </div>
          </div>
        )}

        {/* Stats row — colorful 3D tilt cards with animated counters */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {statCards.map((stat, i) => (
            <Reveal key={stat.label} direction="up" delay={i * 0.08}>
              <TiltCard>
                <div className={`relative overflow-hidden rounded-2xl p-4 bg-gradient-to-br ${stat.gradient} shadow-lg`}>
                  <div className="absolute -top-6 -start-6 w-20 h-20 rounded-full bg-white/10 blur-xl" />
                  <div className="relative z-10">
                    <div className="text-2xl mb-1">{stat.icon}</div>
                    <div className="text-xl font-black font-iransans text-white drop-shadow">
                      {loading ? '...' : <NumberTicker value={stat.value} suffix={stat.suffix} />}
                    </div>
                    <div className="text-xs text-white/80 font-vazir mt-0.5">{stat.label}</div>
                  </div>
                </div>
              </TiltCard>
            </Reveal>
          ))}
        </div>

        {/* Main grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Storage */}
          <div className="lg:col-span-1">
            <div className="glass-card rounded-2xl p-5">
              <h2 className="text-base font-bold font-iransans mb-4 text-gradient-aurora">فضای ذخیره‌سازی</h2>
              <StorageQuotaWidget />
              {/* Wallet */}
              <div className="mt-4 pt-4 border-t border-white/[0.05]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-gray-400 font-vazir">کیف پول</span>
                  <a href="/dashboard/wallet" className="text-xs text-pink-400 hover:text-pink-300 font-vazir">مشاهده</a>
                </div>
                <p className="text-lg font-black text-gradient-candy font-iransans">
                  {stats.walletBalance.toLocaleString('fa-IR')} <span className="text-xs font-normal text-gray-500">ریال</span>
                </p>
              </div>
            </div>
          </div>

          {/* Quick actions */}
          <div className="lg:col-span-1">
            <div className="glass-card rounded-2xl p-5">
              <h2 className="text-base font-bold font-iransans mb-4 text-gradient-candy">دسترسی سریع</h2>
              <div className="space-y-2">
                {quickActions.map(action => (
                  <a key={action.label} href={action.href} className={`flex items-center gap-3 w-full px-4 py-3 rounded-xl bg-gradient-to-l border transition-all duration-200 font-vazir text-sm ${action.color}`}>
                    <span>{action.icon}</span>
                    <span>{action.label}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Recent activity */}
          <div className="lg:col-span-1">
            <div className="glass-card rounded-2xl p-5">
              <h2 className="text-base font-bold font-iransans mb-4 text-gradient-aurora">فعالیت اخیر</h2>
              {recentActivity.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-gray-500">
                  <div className="text-4xl mb-3"><Icon name="Inbox" aria-hidden /></div>
                  <p className="text-sm font-vazir text-center">هنوز فعالیتی ثبت نشده</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {recentActivity.map((act, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 bg-white/[0.03] rounded-xl">
                      <span className="text-lg">{act.type === 'content' ? '📱' : act.type === 'product' ? '📦' : '🔄'}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-white text-xs font-iransans truncate">{act.title}</p>
                        <p className="text-gray-500 text-[10px] font-vazir mt-0.5">{act.time}</p>
                      </div>
                      {act.status && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-vazir flex-shrink-0 ${
                          act.status === 'ready' ? 'bg-emerald-500/20 text-emerald-400' :
                          act.status === 'processing' ? 'bg-amber-500/20 text-amber-400' :
                          'bg-red-500/20 text-red-400'
                        }`}>
                          {act.status === 'ready' ? 'آماده' : act.status === 'processing' ? 'پردازش' : 'خطا'}
                        </span>
                      )}
                    </div>
                  ))}
                  <a href="/dashboard/content" className="block text-center text-xs text-pink-400 hover:text-pink-300 font-vazir pt-1">
                    مشاهده همه ←
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sync status */}
        <div className="mt-6 glass-card rounded-2xl p-5">
          <h2 className="text-base font-bold font-iransans mb-3 text-gradient-candy">وضعیت همگام‌سازی</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { path: 1, label: 'مسیر اصلی (آروان)', icon: '☁️', desc: 'VPS خارجی → آروان → سرور داخلی' },
              { path: 2, label: 'مسیر پشتیبان (گیت‌هاب)', icon: '🐙', desc: 'VPS خارجی → گیت‌هاب → git pull' },
              { path: 3, label: 'مسیر اضطراری (دستی)', icon: '📤', desc: 'آپلود مستقیم از پنل' },
            ].map(p => (
              <div key={p.path} className="flex items-start gap-3 p-3 bg-white/[0.03] rounded-xl">
                <span className="text-xl">{p.icon}</span>
                <div>
                  <p className="text-white text-xs font-iransans font-bold">{p.label}</p>
                  <p className="text-gray-500 text-[10px] font-vazir mt-0.5">{p.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
    </div>
  );
}
