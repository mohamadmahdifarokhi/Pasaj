'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

const PLATFORMS = [
  { id: 'telegram', label: 'تلگرام', icon: '✈️', bot: '@pasaj_bot', placeholder: 'username', color: 'from-sky-500 to-blue-600' },
  { id: 'whatsapp', label: 'واتساپ', icon: '📱', bot: '09123456789', placeholder: '09xxxxxxxxx', color: 'from-green-500 to-emerald-600' },
  { id: 'bale', label: 'بله', icon: '💬', bot: '@pasaj_bot', placeholder: 'username یا شماره', color: 'from-blue-400 to-indigo-500' },
  { id: 'eitaa', label: 'ایتا', icon: '🔵', bot: '@pasaj', placeholder: 'username', color: 'from-blue-600 to-purple-600' },
];

interface VerificationState {
  platform: string;
  identifier: string;
  code: string;
  status: 'idle' | 'pending' | 'verified';
  requestId?: string;
}

export default function SocialVerificationPage() {
  const router = useRouter();
  const [verifications, setVerifications] = useState<Record<string, VerificationState>>({});
  const [activePlatform, setActivePlatform] = useState<string | null>(null);
  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!sessionStorage.getItem('loggedIn')) { router.push('/login'); return; }
    loadStatus();
  }, [router]);

  const loadStatus = async () => {
    try {
      const res = await fetch(`${API}/auth/me`, { credentials: 'include' });
      if (!res.ok) return;
      const me = await res.json();
      const sa = me.socialAccounts || {};
      const states: Record<string, VerificationState> = {};
      for (const p of PLATFORMS) {
        const acc = sa[p.id];
        if (acc?.verified) {
          states[p.id] = { platform: p.id, identifier: acc.username || acc.number || '', code: '', status: 'verified' };
        }
      }
      setVerifications(states);
    } catch {}
  };

  const getCsrfToken = () =>
    document.cookie.split('; ').find(r => r.startsWith('csrf_token='))?.split('=')[1] || '';

  const handleRequest = async (platformId: string) => {
    if (!identifier.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/verification/social-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': getCsrfToken() },
        credentials: 'include',
        body: JSON.stringify({ platform: platformId, identifier: identifier.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        setVerifications(prev => ({
          ...prev,
          [platformId]: { platform: platformId, identifier: identifier.trim(), code: data.code, status: 'pending', requestId: data.id },
        }));
        setActivePlatform(null);
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.message || 'خطا');
      }
    } catch { alert('خطا در اتصال'); }
    finally { setLoading(false); }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mx-auto max-w-2xl">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-black font-iransans text-gradient-animated">اتصال شبکه‌های اجتماعی</h1>
          <p className="text-gray-400 font-vazir text-sm mt-2">
            حساب‌های خود را تایید کنید تا در فروشگاه نمایش داده شوند
          </p>
        </div>

        <div className="space-y-4">
          {PLATFORMS.map(p => {
            const state = verifications[p.id];
            const isVerified = state?.status === 'verified';
            const isPending = state?.status === 'pending';

            return (
              <div key={p.id} className={`glass-card rounded-2xl p-5 transition-colors ${isVerified ? 'ring-1 ring-emerald-500/30' : isPending ? 'ring-1 ring-amber-500/30' : ''}`}>
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${p.color} flex items-center justify-center text-2xl`}>
                    {p.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-white font-bold font-iransans">{p.label}</p>
                      {isVerified && <span className="text-xs text-emerald-400 font-vazir">✓ تایید شده</span>}
                      {isPending && <span className="text-xs text-amber-400 font-vazir">⏳ در انتظار تایید</span>}
                    </div>
                    {isVerified && <p className="text-gray-400 text-xs font-vazir mt-0.5">@{state.identifier}</p>}
                    {isPending && (
                      <div className="mt-2">
                        <p className="text-gray-400 text-xs font-vazir mb-1">کد تایید را به {p.bot} بفرستید:</p>
                        <div className="flex items-center gap-2">
                          <code className="bg-black/40 border border-white/10 px-3 py-1 rounded-lg text-white font-mono text-sm tracking-widest">{state.code}</code>
                          <button onClick={() => copyCode(state.code)} className="text-xs text-sky-400 hover:text-sky-300 font-vazir">
                            {copied ? '✓' : 'کپی'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  {!isVerified && !isPending && (
                    <button onClick={() => { setActivePlatform(p.id); setIdentifier(''); }}
                      className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 rounded-xl text-xs font-vazir transition-colors">
                      اتصال
                    </button>
                  )}
                </div>

                {/* Input form when active */}
                {activePlatform === p.id && (
                  <div className="mt-4 pt-4 border-t border-white/[0.06]">
                    <p className="text-gray-400 text-xs font-vazir mb-2">شناسه {p.label} خود را وارد کنید:</p>
                    <div className="flex gap-2">
                      <input type="text" value={identifier} onChange={e => setIdentifier(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') handleRequest(p.id); }}
                        placeholder={p.placeholder} dir="ltr"
                        className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white text-sm font-vazir outline-none focus:border-sky-500 placeholder-gray-600" />
                      <button onClick={() => handleRequest(p.id)} disabled={loading || !identifier.trim()}
                        className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-vazir font-bold transition-colors disabled:opacity-50">
                        {loading ? '...' : 'دریافت کد'}
                      </button>
                    </div>
                    <p className="text-gray-600 text-[10px] font-vazir mt-2">
                      {p.id === 'bale'
                        ? `پس از دریافت کد، آن را به ${p.bot} در بله ارسال کنید. ربات به‌صورت خودکار کد را تشخیص می‌دهد و سپس ادمین تأیید نهایی را انجام می‌دهد.`
                        : `پس از دریافت کد، آن را به ${p.bot} در ${p.label} ارسال کنید. ادمین تایید خواهد کرد.`}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Info */}
        <div className="mt-8 glass-card rounded-2xl p-5">
          <h3 className="text-sm font-bold font-iransans mb-3 text-gradient-aurora">نحوه تایید</h3>
          <ol className="space-y-2">
            {[
              'روی "اتصال" کلیک کنید و شناسه خود را وارد کنید',
              'یک کد ۶ رقمی دریافت می‌کنید',
              'کد را به بات/اکانت ما در آن پلتفرم ارسال کنید',
              'ادمین DM شما را بررسی و تایید می‌کند',
            ].map((step, i) => (
              <li key={i} className="flex items-start gap-2 text-gray-400 text-xs font-vazir">
                <span className="text-pink-400 font-bold flex-none">{i + 1}.</span>
                {step}
              </li>
            ))}
          </ol>
        </div>
    </div>
  );
}
