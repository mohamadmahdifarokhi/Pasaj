'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

import { Aurora, SpotlightCard, ShimmerButton } from '../../../components/ui';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // If already logged in as admin, redirect
  useEffect(() => {
    if (sessionStorage.getItem('isAdmin') === '1') {
      router.replace('/admin');
    }
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
        credentials: 'include',
      });

      const data = await res.json();

      if (!res.ok) {
        const msg = Array.isArray(data.message) ? data.message[0] : data.message;
        setError(msg || 'ایمیل یا رمز عبور نادرست است');
        return;
      }

      if (!data.user?.isAdmin) {
        setError('شما دسترسی ادمین ندارید. برای ورود به داشبورد کاربری از صفحه ورود اصلی استفاده کنید.');
        return;
      }

      // Store session
      sessionStorage.setItem('user', JSON.stringify(data.user));
      sessionStorage.setItem('loggedIn', '1');
      sessionStorage.setItem('isAdmin', '1');
      if (data.user.username) sessionStorage.setItem('username', data.user.username);
      if (data.user.id) sessionStorage.setItem('userId', data.user.id);

      router.push('/admin');
    } catch {
      setError('خطا در اتصال به سرور. لطفاً دوباره تلاش کنید.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#0a0a12] flex items-center justify-center px-4 overflow-hidden" dir="rtl">
      {/* Animated aurora + colorful ambient blobs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <Aurora />
      </div>

      <div className="relative z-10 w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-insta-gradient-tr flex items-center justify-center mx-auto mb-3 shadow-glow-pink">
            <svg className="w-7 h-7 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 3c1.93 0 3.5 1.57 3.5 3.5S13.93 13 12 13s-3.5-1.57-3.5-3.5S10.07 6 12 6zm7 13H5v-.23c0-.62.28-1.2.76-1.58C7.47 15.82 9.64 15 12 15s4.53.82 6.24 2.19c.48.38.76.97.76 1.58V19z" />
            </svg>
          </div>
          <h1 className="text-2xl font-black font-iransans text-gradient-insta">پاساژ</h1>
          <p className="text-gray-500 text-sm font-vazir mt-1">ورود به پنل مدیریت</p>
        </div>

        {/* Card */}
        <SpotlightCard className="rounded-3xl p-8 shadow-2xl shadow-purple-900/20">
          {/* Admin badge */}
          <div className="flex items-center justify-center gap-2 mb-6 px-4 py-2 bg-red-500/10 border border-red-500/20 rounded-xl">
            <svg className="w-4 h-4 text-red-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z" />
            </svg>
            <span className="text-red-400 text-xs font-vazir font-bold">دسترسی محدود — فقط ادمین</span>
          </div>

          {error && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm font-vazir text-center">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm text-pink-300 mb-1.5 font-vazir">ایمیل ادمین</label>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="admin@pasaj.ir"
                dir="ltr"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm font-vazir focus:outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500/40 transition-all text-left"
              />
            </div>

            <div>
              <label className="block text-sm text-purple-300 mb-1.5 font-vazir">رمز عبور</label>
              <input
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm font-vazir focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/40 transition-all"
              />
            </div>

            <ShimmerButton type="submit" disabled={loading} className="w-full mt-2 min-h-[48px]">
              {loading
                ? <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                : 'ورود به پنل مدیریت'}
            </ShimmerButton>
          </form>
        </SpotlightCard>

        <p className="text-center text-xs text-gray-600 mt-5 font-vazir">
          کاربر عادی هستید؟{' '}
          <a href="/login" className="text-gradient-aurora font-bold hover:opacity-80 transition-opacity">ورود به داشبورد</a>
        </p>
      </div>
    </div>
  );
}
