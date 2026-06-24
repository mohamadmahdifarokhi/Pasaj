'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface ReferralStats {
  code: string;
  shareUrl: string;
  signupCount: number;
  qualifiedCount: number;
  totalRewardIRR: number;
}

export default function ReferralPage() {
  const router = useRouter();
  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!sessionStorage.getItem('loggedIn')) {
      router.push('/login');
      return;
    }
    (async () => {
      try {
        const res = await fetch(`${API}/marketing/referral/me`, { credentials: 'include' });
        if (res.ok) setStats(await res.json());
      } catch {
        /* silent */
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  const copyLink = async () => {
    if (!stats) return;
    try {
      await navigator.clipboard.writeText(stats.shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  };

  const shareMessage = stats
    ? `سلام 👋 من فروشگاه آنلاینم رو با «پاساژ» ساختم، خیلی راحته. با این لینک ثبت‌نام کنی هر دومون اعتبار هدیه می‌گیریم:\n${stats.shareUrl}`
    : '';

  const fmt = (n: number) => n.toLocaleString('fa-IR');

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-black font-iransans mb-1">
        <span className="text-gradient-candy">دعوت دوستان</span>
      </h1>
      <p className="text-gray-400 text-sm font-vazir mb-6">
        هر فروشنده‌ای که با کد تو فروشگاهش رو فعال کنه، هر دوتون اعتبار هدیه می‌گیرید.
      </p>

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-2 border-white/20 border-t-pink-500 rounded-full animate-spin" />
          </div>
        ) : !stats ? (
          <p className="text-gray-400 font-vazir">خطا در بارگذاری اطلاعات دعوت.</p>
        ) : (
          <>
            {/* Stats */}
            <div className="grid grid-cols-3 gap-3 mb-6">
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 text-center">
                <p className="text-2xl font-black text-white">{fmt(stats.signupCount)}</p>
                <p className="text-gray-500 text-xs font-vazir mt-1">ثبت‌نام</p>
              </div>
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 text-center">
                <p className="text-2xl font-black text-emerald-400">{fmt(stats.qualifiedCount)}</p>
                <p className="text-gray-500 text-xs font-vazir mt-1">فعال‌شده</p>
              </div>
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 text-center">
                <p className="text-2xl font-black text-amber-400">{fmt(stats.totalRewardIRR)}</p>
                <p className="text-gray-500 text-xs font-vazir mt-1">ریال پاداش</p>
              </div>
            </div>

            {/* Code + link */}
            <div className="rounded-3xl bg-white/[0.04] border border-white/10 p-6 mb-4">
              <p className="text-gray-400 text-sm font-vazir mb-2">کد دعوت شما</p>
              <div className="text-3xl font-black tracking-[0.3em] text-gradient-insta mb-5" dir="ltr">
                {stats.code}
              </div>

              <p className="text-gray-400 text-sm font-vazir mb-2">لینک دعوت</p>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={stats.shareUrl}
                  dir="ltr"
                  className="flex-1 bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2.5 text-gray-300 text-sm font-mono text-left focus:outline-none"
                />
                <button
                  onClick={copyLink}
                  className="shrink-0 px-4 py-2.5 rounded-xl bg-pink-500/20 border border-pink-500/40 text-pink-300 text-sm font-bold font-vazir hover:bg-pink-500/30 transition-colors"
                >
                  {copied ? 'کپی شد ✓' : 'کپی'}
                </button>
              </div>

              <div className="flex flex-wrap gap-2 mt-4">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(shareMessage)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-sm font-vazir hover:bg-emerald-500/25 transition-colors"
                >
                  واتساپ
                </a>
                <a
                  href={`https://t.me/share/url?url=${encodeURIComponent(stats.shareUrl)}&text=${encodeURIComponent(shareMessage)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 text-sm font-vazir hover:bg-sky-500/25 transition-colors"
                >
                  تلگرام
                </a>
              </div>
            </div>

            <p className="text-gray-600 text-xs font-vazir leading-6">
              پاداش زمانی به کیف پول واریز می‌شود که دوستِ دعوت‌شده فروشگاهش را فعال کند.
            </p>
          </>
        )}
    </div>
  );
}
