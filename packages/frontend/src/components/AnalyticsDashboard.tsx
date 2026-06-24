'use client';

import { useState, useEffect, useCallback } from 'react';

import { Icon } from './ui/Icon';

interface AnalyticsSummary {
  totalViews: number;
  uniqueViews: number;
  totalClicks: number;
  totalShares: number;
  totalSaves: number;
  productClicks: number;
  engagementRate: number;
}

interface DailyStats {
  date: string;
  views: number;
  uniqueViews: number;
  engagements: number;
}

interface TrafficSource {
  source: 'direct' | 'instagram' | 'telegram' | 'google' | 'other';
  count: number;
  percentage: number;
}

type Period = 7 | 30 | 365;

function formatNumber(n: number): string {
  return new Intl.NumberFormat('fa-IR').format(n);
}

function sourceLabel(source: TrafficSource['source']): string {
  return { direct: 'مستقیم', instagram: 'اینستاگرام', telegram: 'تلگرام', google: 'گوگل', other: 'سایر' }[source];
}

function sourceColor(source: TrafficSource['source']): string {
  return { instagram: 'bg-pink-500', telegram: 'bg-sky-500', google: 'bg-amber-500', direct: 'bg-gray-500', other: 'bg-emerald-500' }[source];
}

interface AnalyticsDashboardProps {
  userId: string;
}

export default function AnalyticsDashboard({ userId }: AnalyticsDashboardProps) {
  const [period, setPeriod] = useState<Period>(30);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [daily, setDaily] = useState<DailyStats[]>([]);
  const [trafficSources, setTrafficSources] = useState<TrafficSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    if (!userId) { setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
      const base = `${apiUrl}/analytics/${userId}`;
      const params = `?days=${period}`;

      const [summaryRes, dailyRes, trafficRes] = await Promise.all([
        fetch(`${base}/summary${params}`, { credentials: 'include' }),
        fetch(`${base}/daily${params}`, { credentials: 'include' }),
        fetch(`${base}/traffic-sources${params}`, { credentials: 'include' }),
      ]);

      // If any endpoint returns 404/401/500, show empty state instead of error
      if (!summaryRes.ok) {
        setSummary({ totalViews: 0, uniqueViews: 0, totalClicks: 0, totalShares: 0, totalSaves: 0, productClicks: 0, engagementRate: 0 });
        setDaily([]);
        setTrafficSources([]);
        return;
      }

      const [summaryData, dailyData, trafficData] = await Promise.all([
        summaryRes.json(),
        dailyRes.ok ? dailyRes.json() : [],
        trafficRes.ok ? trafficRes.json() : [],
      ]);

      setSummary(summaryData);
      setDaily(Array.isArray(dailyData) ? dailyData : []);
      setTrafficSources(Array.isArray(trafficData) ? trafficData : []);
    } catch {
      setError('خطا در دریافت آمار. لطفاً دوباره تلاش کنید.');
    } finally {
      setLoading(false);
    }
  }, [userId, period]);

  useEffect(() => { void fetchAll(); }, [fetchAll]);

  const periodOptions: { label: string; value: Period }[] = [
    { label: '۷ روز', value: 7 },
    { label: '۳۰ روز', value: 30 },
    { label: 'همه زمان‌ها', value: 365 },
  ];

  const stats = summary ? [
    { label: 'کل بازدید', value: formatNumber(summary.totalViews), icon: '👁', color: 'text-sky-400' },
    { label: 'بازدید منحصر', value: formatNumber(summary.uniqueViews), icon: '👤', color: 'text-emerald-400' },
    { label: 'کلیک محصول', value: formatNumber(summary.productClicks), icon: '🛒', color: 'text-amber-400' },
    { label: 'اشتراک‌گذاری', value: formatNumber(summary.totalShares), icon: '📤', color: 'text-violet-400' },
  ] : [];

  const maxViews = Math.max(...daily.map(d => d.views), 1);

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header + period selector */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-xl font-black text-white font-iransans">آمار و گزارش‌ها</h2>
        <div className="flex gap-1.5">
          {periodOptions.map(opt => (
            <button
              key={opt.value}
              onClick={() => setPeriod(opt.value)}
              className={`px-3 py-1.5 rounded-lg text-sm font-vazir transition-colors ${
                period === opt.value
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'bg-white/5 text-gray-400 border border-white/10 hover:text-white hover:bg-white/10'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 text-red-400 text-sm font-vazir flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => fetchAll()} className="text-red-300 hover:text-white underline text-xs">تلاش مجدد</button>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => (
            <div key={i} className="bg-white/5 rounded-2xl h-24 animate-pulse border border-white/[0.06]" />
          ))}
        </div>
      )}

      {/* Stat cards */}
      {!loading && summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {stats.map(s => (
            <div key={s.label} className="bg-[#0c1826] border border-white/[0.07] rounded-2xl p-4">
              <div className="text-2xl mb-1">{s.icon}</div>
              <div className={`text-xl font-black font-iransans ${s.color}`}>{s.value}</div>
              <div className="text-xs text-gray-500 font-vazir mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Daily chart */}
      {!loading && daily.length > 0 && (
        <div className="bg-[#0c1826] border border-white/[0.07] rounded-2xl p-5">
          <h3 className="text-sm font-bold text-white font-iransans mb-4">روند بازدید</h3>
          <div className="overflow-x-auto">
            <div className="flex items-end gap-1 min-w-max pb-2" style={{ height: '100px' }}>
              {daily.map(day => {
                const h = Math.max(4, (day.views / maxViews) * 100);
                return (
                  <div key={day.date} className="relative group flex flex-col items-center" style={{ width: '20px' }}>
                    <div
                      className="bg-gradient-to-t from-fuchsia-600 via-pink-500 to-amber-400 hover:from-fuchsia-500 hover:to-amber-300 rounded-t transition-all w-full"
                      style={{ height: `${h}%` }}
                      title={`${day.date}: ${day.views} بازدید`}
                    />
                    <div className="absolute bottom-full mb-1 hidden group-hover:block bg-[#0c1826] border border-white/10 text-white text-xs rounded px-2 py-1 whitespace-nowrap z-10">
                      {day.date.slice(5)}: {formatNumber(day.views)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Traffic sources */}
      {!loading && trafficSources.length > 0 && (
        <div className="bg-[#0c1826] border border-white/[0.07] rounded-2xl p-5">
          <h3 className="text-sm font-bold text-white font-iransans mb-4">منابع ترافیک</h3>
          <div className="space-y-3">
            {trafficSources.map(src => (
              <div key={src.source}>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-gray-300 font-vazir">{sourceLabel(src.source)}</span>
                  <span className="text-gray-500">{src.percentage}٪</span>
                </div>
                <div className="w-full bg-white/5 rounded-full h-2">
                  <div className={`${sourceColor(src.source)} h-2 rounded-full transition-all`} style={{ width: `${src.percentage}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && (summary?.totalViews === 0 || !summary) && (
        <div className="bg-[#0c1826] border border-white/[0.07] rounded-2xl p-10 text-center">
          <div className="text-4xl mb-3"><Icon name="BarChart3" aria-hidden /></div>
          <p className="text-gray-400 font-vazir text-sm">هنوز آماری ثبت نشده است.</p>
          <p className="text-gray-600 font-vazir text-xs mt-1">پس از اولین بازدید از فروشگاه شما، آمار اینجا نمایش داده می‌شود.</p>
        </div>
      )}
    </div>
  );
}
