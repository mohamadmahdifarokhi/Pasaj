'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

import { Icon } from '../../../components/ui/Icon';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

type Step = 'enter_username' | 'send_dm' | 'pending' | 'verified' | 'rejected';

interface VerificationState {
  step: Step;
  instagramUsername: string;
  code: string;
  requestId?: string;
  submittedAt?: string;
  rejectionReason?: string;
}

// Generate a deterministic 6-char code from username + timestamp
function generateCode(username: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let hash = 0;
  const seed = username + Date.now().toString().slice(-6);
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash) + seed.charCodeAt(i);
    hash |= 0;
  }
  let code = '';
  let h = Math.abs(hash);
  for (let i = 0; i < 6; i++) {
    code += chars[h % chars.length];
    h = Math.floor(h / chars.length) + (i * 7919);
  }
  return code;
}

const LS_KEY = 'ig_verification';

export default function InstagramVerificationPage() {
  const router = useRouter();
  const [state, setState] = useState<VerificationState>({
    step: 'enter_username',
    instagramUsername: '',
    code: '',
  });
  const [inputUsername, setInputUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!sessionStorage.getItem('loggedIn')) { router.push('/login'); return; }

    // First restore local state for immediate UI
    const saved = localStorage.getItem(LS_KEY);
    if (saved) {
      try { setState(JSON.parse(saved)); } catch {}
    }

    // Then check real status from API (authoritative)
    checkRealStatus();
  }, [router]);

  const checkRealStatus = async () => {
    try {
      const res = await fetch(`${API}/auth/verification/active`, { credentials: 'include' });
      if (!res.ok) return;
      const data = await res.json();
      const req = data.verificationRequest;

      if (!req) {
        // No active request — check if user's instagram is already verified
        const meRes = await fetch(`${API}/auth/me`, { credentials: 'include' });
        if (meRes.ok) {
          const me = await meRes.json();
          if (me.instagram?.verified) {
            // Already verified — update state
            const saved = localStorage.getItem(LS_KEY);
            const current = saved ? JSON.parse(saved) : {};
            saveState({ ...current, step: 'verified' });
          }
        }
        return;
      }

      // Map DB status to UI step
      const dbStatus = req.status;
      const igUsername = req.instagramUsername;
      const code = req.verificationCode || '';

      let step: VerificationState['step'] = 'pending';
      if (dbStatus === 'completed') step = 'verified';
      else if (dbStatus === 'failed') step = 'rejected';
      else if (dbStatus === 'pending' || dbStatus === 'in_progress') step = 'pending';

      // Only update if status changed (don't overwrite send_dm step)
      const saved = localStorage.getItem(LS_KEY);
      const current: VerificationState = saved ? JSON.parse(saved) : { step: 'enter_username', instagramUsername: '', code: '' };

      // If user was in send_dm and now it's in DB as in_progress → move to pending
      if (current.step === 'send_dm' && (dbStatus === 'in_progress' || dbStatus === 'pending')) {
        step = 'pending';
      }

      // Always sync verified/rejected from DB
      if (step === 'verified' || step === 'rejected') {
        saveState({
          step,
          instagramUsername: igUsername,
          code,
          requestId: req.id,
          rejectionReason: req.failureReason,
        });
      } else if (step === 'pending' && current.step !== 'send_dm') {
        saveState({
          step: 'pending',
          instagramUsername: igUsername,
          code,
          requestId: req.id,
          submittedAt: req.createdAt,
        });
      }
    } catch { /* silent — use localStorage fallback */ }
  };

  const saveState = (s: VerificationState) => {
    setState(s);
    localStorage.setItem(LS_KEY, JSON.stringify(s));
  };

  // Auto-poll every 30 seconds when pending
  useEffect(() => {
    if (state.step !== 'pending') return;
    const interval = setInterval(checkRealStatus, 30000);
    return () => clearInterval(interval);
  }, [state.step]);

  const handleRequestCode = async () => {
    const ig = inputUsername.replace('@', '').trim();
    if (!ig) { setError('لطفاً نام کاربری اینستاگرام را وارد کنید'); return; }
    setLoading(true);
    setError('');
    try {
      // Get CSRF token from cookie
      const csrf = document.cookie.split('; ').find(r => r.startsWith('csrf_token='))?.split('=')[1] || '';

      // Call real API — initiateVerification with manual_review method
      const res = await fetch(`${API}/auth/verification/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf },
        credentials: 'include',
        body: JSON.stringify({ instagramUsername: ig, method: 'manual_review' }),
      });

      if (res.ok) {
        const data = await res.json();
        saveState({
          step: 'send_dm',
          instagramUsername: ig,
          code: data.verificationCode || data.code || generateCode(ig),
          requestId: data.id || data.requestId,
        });
      } else {
        const err = await res.json().catch(() => ({}));
        // If conflict (already has pending request), fetch the active one
        if (res.status === 409) {
          const activeRes = await fetch(`${API}/auth/verification/active`, { credentials: 'include' });
          if (activeRes.ok) {
            const activeData = await activeRes.json();
            const req = activeData.verificationRequest;
            if (req) {
              saveState({
                step: req.status === 'pending' || req.status === 'in_progress' ? 'send_dm' : 'pending',
                instagramUsername: req.instagramUsername,
                code: req.verificationCode || generateCode(ig),
                requestId: req.id,
              });
              return;
            }
          }
        }
        // Fallback: generate code locally
        saveState({ step: 'send_dm', instagramUsername: ig, code: generateCode(ig) });
      }
    } catch {
      saveState({ step: 'send_dm', instagramUsername: ig, code: generateCode(ig) });
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmSent = async () => {
    setLoading(true);
    const submittedAt = new Date().toISOString();
    const csrf = document.cookie.split('; ').find(r => r.startsWith('csrf_token='))?.split('=')[1] || '';

    try {
      // Call dm-confirm endpoint — saves to DB, moves to in_progress
      await fetch(`${API}/auth/verification/dm-confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf },
        credentials: 'include',
        body: JSON.stringify({
          requestId: state.requestId,
          instagramUsername: state.instagramUsername,
          code: state.code,
        }),
      });
    } catch { /* network error — still move to pending UI */ }

    saveState({ ...state, step: 'pending', submittedAt });
    setLoading(false);
  };

  const copyCode = () => {
    navigator.clipboard.writeText(state.code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const copyDmText = () => {
    const text = `کد تایید پاساژ: ${state.code}`;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const reset = () => {
    localStorage.removeItem(LS_KEY);
    saveState({ step: 'enter_username', instagramUsername: '', code: '' });
    setInputUsername('');
  };

  return (
    <div className="mx-auto max-w-2xl">
      {/* Header */}
      <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-pink-500 via-purple-500 to-orange-400 flex items-center justify-center mx-auto mb-4 shadow-2xl">
            <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
            </svg>
          </div>
          <h1 className="text-2xl font-black text-white font-iransans">اتصال اینستاگرام</h1>
          <p className="text-gray-400 font-vazir text-sm mt-2">
            حساب اینستاگرام خود را تایید کنید تا بتوانید پست‌ها را سینک کنید
          </p>
        </div>

        {/* Step indicator */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {[
            { id: 'enter_username', label: '۱. نام کاربری' },
            { id: 'send_dm', label: '۲. ارسال DM' },
            { id: 'pending', label: '۳. تایید ادمین' },
          ].map((s, i) => {
            const steps: Step[] = ['enter_username', 'send_dm', 'pending', 'verified'];
            const currentIdx = steps.indexOf(state.step);
            const stepIdx = steps.indexOf(s.id as Step);
            const isDone = currentIdx > stepIdx;
            const isActive = currentIdx === stepIdx;
            return (
              <div key={s.id} className="flex items-center gap-2">
                <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-vazir transition-all ${
                  isDone ? 'bg-emerald-500/20 text-emerald-400' :
                  isActive ? 'bg-pink-500/20 text-pink-300 border border-pink-500/30' :
                  'bg-white/5 text-gray-600'
                }`}>
                  {isDone ? '✓' : `${i + 1}`} {s.label}
                </div>
                {i < 2 && <div className="w-4 h-px bg-white/10" />}
              </div>
            );
          })}
        </div>

        {/* ── STEP 1: Enter username ── */}
        {state.step === 'enter_username' && (
          <div className="bg-[#0c1826] border border-white/[0.07] rounded-2xl p-6">
            <h2 className="text-base font-bold text-white font-iransans mb-1">نام کاربری اینستاگرام</h2>
            <p className="text-gray-500 text-xs font-vazir mb-5">
              نام کاربری اینستاگرام خود را وارد کنید. یک کد تایید برای شما صادر می‌شود.
            </p>
            <div className="flex gap-3">
              <div className="flex-1 flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus-within:border-pink-500/60 transition-colors">
                <span className="text-gray-500 font-bold">@</span>
                <input
                  type="text"
                  value={inputUsername}
                  onChange={e => setInputUsername(e.target.value.replace('@', ''))}
                  onKeyDown={e => { if (e.key === 'Enter') handleRequestCode(); }}
                  placeholder="username"
                  className="flex-1 bg-transparent text-white font-vazir text-sm outline-none placeholder-gray-600"
                  dir="ltr"
                />
              </div>
              <button
                onClick={handleRequestCode}
                disabled={loading || !inputUsername.trim()}
                className="px-5 py-3 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white rounded-xl font-vazir text-sm font-bold transition-all disabled:opacity-50"
              >
                {loading ? '...' : 'دریافت کد'}
              </button>
            </div>
            {error && <p className="text-red-400 text-xs font-vazir mt-3">{error}</p>}
          </div>
        )}

        {/* ── STEP 2: Send DM ── */}
        {state.step === 'send_dm' && (
          <div className="space-y-4">
            <div className="bg-[#0c1826] border border-white/[0.07] rounded-2xl p-6">
              <h2 className="text-base font-bold text-white font-iransans mb-1">کد تایید شما</h2>
              <p className="text-gray-500 text-xs font-vazir mb-5">
                این کد را در یک دایرکت (DM) به اکانت{' '}
                <a href="https://instagram.com/pasaj" target="_blank" rel="noopener noreferrer"
                  className="text-pink-400 font-bold hover:underline">@pasaj</a>
                {' '}در اینستاگرام ارسال کنید.
              </p>

              {/* Code display */}
              <div className="flex items-center gap-3 mb-5">
                <div className="flex-1 bg-black/40 border border-white/10 rounded-xl px-5 py-4 text-center">
                  <p className="text-3xl font-black text-white tracking-[0.3em] font-mono">{state.code}</p>
                </div>
                <button onClick={copyCode}
                  className={`px-4 py-4 rounded-xl text-sm font-vazir transition-all ${copied ? 'bg-emerald-600 text-white' : 'bg-white/5 hover:bg-white/10 text-gray-300'}`}>
                  {copied ? '✓ کپی شد' : 'کپی'}
                </button>
              </div>

              {/* Step-by-step instructions */}
              <div className="space-y-3 mb-6">
                {[
                  { n: '۱', text: `اینستاگرام را باز کنید و به پروفایل @pasaj بروید`, action: null },
                  { n: '۲', text: 'روی دکمه "Message" یا "پیام" کلیک کنید', action: null },
                  {
                    n: '۳',
                    text: `این متن را بفرستید:`,
                    action: (
                      <button onClick={copyDmText}
                        className="mt-2 w-full flex items-center justify-between bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-right hover:border-pink-500/40 transition-colors group">
                        <span className="text-white text-sm font-vazir">کد تایید پاساژ: <strong className="text-pink-300">{state.code}</strong></span>
                        <span className="text-gray-500 group-hover:text-pink-400 text-xs font-vazir transition-colors">کپی متن</span>
                      </button>
                    ),
                  },
                  { n: '۴', text: 'پس از ارسال، دکمه "تایید ارسال" را بزنید', action: null },
                ].map(step => (
                  <div key={step.n} className="flex gap-3">
                    <div className="w-6 h-6 rounded-full bg-pink-500/20 text-pink-400 flex items-center justify-center text-xs font-bold flex-none mt-0.5">
                      {step.n}
                    </div>
                    <div className="flex-1">
                      <p className="text-gray-300 text-sm font-vazir">{step.text}</p>
                      {step.action}
                    </div>
                  </div>
                ))}
              </div>

              {/* Open Instagram button */}
              <a
                href={`https://ig.me/m/pasaj`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full py-3 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white rounded-xl font-vazir text-sm font-bold transition-all mb-3"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                </svg>
                باز کردن اینستاگرام — DM به @pasaj
              </a>

              <button
                onClick={handleConfirmSent}
                disabled={loading}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-vazir text-sm font-bold transition-colors disabled:opacity-50"
              >
                {loading ? 'در حال ثبت...' : '✓ DM را ارسال کردم'}
              </button>

              <button onClick={reset} className="w-full mt-2 py-2 text-gray-500 hover:text-gray-300 text-xs font-vazir transition-colors">
                تغییر نام کاربری
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: Pending ── */}
        {state.step === 'pending' && (
          <div className="bg-[#0c1826] border border-amber-500/20 rounded-2xl p-8 text-center">
            <div className="text-5xl mb-4"><Icon name="Hourglass" aria-hidden /></div>
            <h2 className="text-xl font-black text-white font-iransans mb-2">در انتظار تایید ادمین</h2>
            <p className="text-gray-400 font-vazir text-sm leading-relaxed mb-4">
              درخواست تایید اینستاگرام <strong className="text-white">@{state.instagramUsername}</strong> ثبت شد.
              ادمین پاساژ DM شما را بررسی می‌کند و معمولاً ظرف ۲۴ ساعت تایید می‌شود.
            </p>
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 mb-6 text-right">
              <p className="text-amber-300 text-xs font-vazir">
                کد ارسال‌شده: <strong className="font-mono tracking-widest">{state.code}</strong>
              </p>
              {state.submittedAt && (
                <p className="text-gray-500 text-xs font-vazir mt-1">
                  زمان ثبت: {new Date(state.submittedAt).toLocaleString('fa-IR')}
                </p>
              )}
            </div>
            <div className="flex gap-3 mb-3">
              {/* Check status button — polls API immediately */}
              <button
                onClick={checkRealStatus}
                disabled={loading}
                className="flex-1 py-2.5 bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/30 text-sky-300 rounded-xl font-vazir text-sm transition-colors flex items-center justify-center gap-2"
              >
                <svg className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                بررسی وضعیت
              </button>
            </div>
            <div className="flex gap-3">
              <a href="/dashboard" className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-vazir text-sm transition-colors text-center">
                برگشت به داشبورد
              </a>
              <button onClick={reset} className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-vazir text-sm transition-colors">
                شروع مجدد
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 4: Verified ── */}
        {state.step === 'verified' && (
          <div className="bg-[#0c1826] border border-emerald-500/20 rounded-2xl p-8 text-center">
            <div className="text-5xl mb-4"><Icon name="CircleCheck" aria-hidden /></div>
            <h2 className="text-xl font-black text-white font-iransans mb-2">اینستاگرام تایید شد!</h2>
            <p className="text-gray-400 font-vazir text-sm mb-6">
              حساب <strong className="text-white">@{state.instagramUsername}</strong> با موفقیت تایید شد.
              اکنون می‌توانید پست‌های خود را سینک کنید.
            </p>
            <a href="/dashboard/content"
              className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-pink-600 to-purple-600 text-white rounded-xl font-vazir text-sm font-bold transition-all hover:from-pink-500 hover:to-purple-500">
              رفتن به بخش محتوا و سینک
            </a>
          </div>
        )}

        {/* ── STEP: Rejected ── */}
        {state.step === 'rejected' && (
          <div className="bg-[#0c1826] border border-red-500/20 rounded-2xl p-8 text-center">
            <div className="text-5xl mb-4"><Icon name="CircleX" aria-hidden /></div>
            <h2 className="text-xl font-black text-white font-iransans mb-2">تایید رد شد</h2>
            <p className="text-gray-400 font-vazir text-sm mb-2">
              {state.rejectionReason || 'درخواست تایید رد شد. لطفاً دوباره تلاش کنید.'}
            </p>
            <button onClick={reset}
              className="mt-4 px-6 py-2.5 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-vazir text-sm transition-colors">
              تلاش مجدد
            </button>
          </div>
        )}

        {/* Info box */}
        {state.step === 'enter_username' && (
          <div className="mt-6 bg-white/[0.03] border border-white/[0.06] rounded-2xl p-5">
            <h3 className="text-white text-sm font-bold font-iransans mb-3">چرا باید اینستاگرام را تایید کنم؟</h3>
            <ul className="space-y-2">
              {[
                'سینک خودکار پست‌های اینستاگرام به فروشگاه',
                'نمایش محتوای اینستاگرام در صفحه فروشگاه شما',
                'اعتبارسنجی هویت فروشنده برای اعتماد مشتریان',
                'دسترسی به ابزارهای پیشرفته مدیریت محتوا',
              ].map((item, i) => (
                <li key={i} className="flex items-start gap-2 text-gray-400 text-xs font-vazir">
                  <span className="text-pink-400 mt-0.5"><Icon name="Check" aria-hidden /></span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        )}
    </div>
  );
}
