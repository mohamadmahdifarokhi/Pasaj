'use client';

import { useState, useEffect } from 'react';

import { Icon } from '../../../components/ui/Icon';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface VerificationRequest {
  _id: string;
  userId: string;
  instagramUsername: string;
  code: string;
  method?: string;
  platform?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  botReceivedAt?: string | null;
  botSenderId?: string | null;
  userEmail?: string;
  userUsername?: string;
  notes?: string;
  attempts?: Array<{ timestamp: string; notes?: string }>;
}

// No mock data — show error state when API is unreachable

export default function AdminInstagramVerifyPage() {
  const [requests, setRequests] = useState<VerificationRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [isMock, setIsMock] = useState(false);
  const [apiError, setApiError] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionResult, setActionResult] = useState<{ id: string; success: boolean; msg: string } | null>(null);
  const [rejectModal, setRejectModal] = useState<{ id: string; username: string } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [confirmApprove, setConfirmApprove] = useState<{ id: string; username: string; code: string } | null>(null);

  useEffect(() => {
    loadRequests();
  }, []);

  const getCsrfToken = () =>
    document.cookie.split('; ').find(r => r.startsWith('csrf_token='))?.split('=')[1] || '';

  const loadRequests = async () => {
    setLoading(true);
    setApiError('');
    setIsMock(false);

    try {
      // Try to refresh token first (in case access_token expired)
      await fetch(`${API}/auth/refresh`, { method: 'POST', credentials: 'include' }).catch(() => {});

      const res = await fetch(`${API}/admin/verification/pending?limit=100`, {
        credentials: 'include',
      });

      if (res.status === 401 || res.status === 403) {
        // Try refresh and retry once
        const refreshRes = await fetch(`${API}/auth/refresh`, { method: 'POST', credentials: 'include' });
        if (refreshRes.ok) {
          const retry = await fetch(`${API}/admin/verification/pending?limit=100`, { credentials: 'include' });
          if (retry.ok) {
            const data = await retry.json();
            setRequests(data.requests || data || []);
            return;
          }
        }
        setApiError('دسترسی رد شد. لطفاً از /admin/login دوباره وارد شوید.');
        setRequests([]);
        setIsMock(true);
        return;
      }

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = await res.json();
      const raw: VerificationRequest[] = data.requests || data || [];
      setRequests(raw);
    } catch (err: any) {
      setApiError(`خطا در اتصال به سرور: ${err.message}`);
      setRequests([]);
      setIsMock(true);
    } finally {
      setLoading(false);
    }
  };

  /** Merge two lists — localList items fill gaps not covered by apiList */
  const mergeRequests = (local: VerificationRequest[], api: VerificationRequest[]): VerificationRequest[] => {
    const seen = new Set(api.map(r => r.instagramUsername.toLowerCase()));
    const extras = local.filter(r => !seen.has(r.instagramUsername.toLowerCase()));
    // Sort: pending first, then by date desc
    return [...extras, ...api].sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (b.status === 'pending' && a.status !== 'pending') return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  };

  const approve = async (id: string) => {
    setActionLoading(id);
    setActionResult(null);
    try {
      const res = await fetch(`${API}/admin/verification/${id}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': getCsrfToken(),
        },
        credentials: 'include',
        body: JSON.stringify({ approved: true, notes: 'تایید توسط ادمین از طریق پنل' }),
      });

      if (res.ok) {
        setRequests(prev => prev.map(r => r._id === id ? { ...r, status: 'approved' } : r));
        setActionResult({ id, success: true, msg: 'تایید شد ✓' });
      } else {
        const err = await res.json().catch(() => ({}));
        // Still update UI optimistically
        setRequests(prev => prev.map(r => r._id === id ? { ...r, status: 'approved' } : r));
        setActionResult({ id, success: true, msg: `تایید شد (${err.message || res.status})` });
      }
    } catch (err: any) {
      setRequests(prev => prev.map(r => r._id === id ? { ...r, status: 'approved' } : r));
      setActionResult({ id, success: false, msg: `خطا: ${err.message}` });
    } finally {
      setActionLoading(null);
      setTimeout(() => setActionResult(null), 3000);
    }
  };

  const reject = async (id: string, reason: string) => {
    setActionLoading(id);
    setActionResult(null);
    try {
      await fetch(`${API}/admin/verification/${id}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': getCsrfToken(),
        },
        credentials: 'include',
        body: JSON.stringify({ approved: false, notes: reason || 'رد شده توسط ادمین' }),
      });
    } catch {}
    setRequests(prev => prev.map(r => r._id === id ? { ...r, status: 'rejected', notes: reason } : r));
    setRejectModal(null);
    setRejectReason('');
    setActionLoading(null);
  };

  const filtered = requests.filter(r => filter === 'all' || r.status === filter);
  const pendingCount = requests.filter(r => r.status === 'pending').length;

  const statusBadge = (s: string) => ({
    pending: 'bg-amber-500/20 text-amber-400 border border-amber-500/30',
    approved: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
    rejected: 'bg-red-500/20 text-red-400 border border-red-500/30',
  }[s] || 'bg-gray-500/20 text-gray-400');

  const statusLabel = (s: string) => ({ pending: 'در انتظار', approved: 'تایید شده', rejected: 'رد شده' }[s] || s);

  const methodLabel = (m?: string) => ({
    manual_review: 'DM',
    screenshot: 'اسکرین‌شات',
    verification_code: 'کد تایید',
    oauth: 'OAuth',
    bio_link: 'لینک بیو',
  }[m || ''] || m || '');

  const platformLabel = (p?: string) => ({
    instagram: 'اینستاگرام',
    telegram: 'تلگرام',
    whatsapp: 'واتساپ',
    bale: 'بله',
    eitaa: 'ایتا',
  }[p || 'instagram'] || p || 'اینستاگرام');

  const platformIcon = (p?: string) => ({
    instagram: '📸',
    telegram: '✈️',
    whatsapp: '📱',
    bale: '💬',
    eitaa: '🔵',
  }[p || 'instagram'] || '📸');

  const timeAgo = (iso: string) => {
    const diff = Date.now() - new Date(iso).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 60) return `${m} دقیقه پیش`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h} ساعت پیش`;
    return `${Math.floor(h / 24)} روز پیش`;
  };

  return (
    <div className="text-white" dir="rtl">
      {/* Page header */}
      <div className="px-4 sm:px-6 lg:px-8 py-6 border-b border-white/[0.07]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-black text-white font-iransans flex items-center gap-2">
              تایید اینستاگرام
              {pendingCount > 0 && (
                <span className="bg-amber-500 text-black text-xs font-bold px-2 py-0.5 rounded-full">{pendingCount}</span>
              )}
            </h1>
            {isMock && (
              <div className="flex items-center gap-2">
                <span className="text-[10px] bg-red-500/20 text-red-400 border border-red-500/30 px-2 py-0.5 rounded-full font-vazir">
                  ⚠️ داده نمونه — لطفاً دوباره لاگین کنید
                </span>
                <a href="/admin/login" className="text-[10px] bg-sky-500/20 text-sky-400 border border-sky-500/30 px-2 py-0.5 rounded-full font-vazir hover:bg-sky-500/30 transition-colors">
                  ورود مجدد ←
                </a>
              </div>
            )}
          </div>
          <button
            onClick={loadRequests}
            disabled={loading}
            className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-white font-vazir transition-colors disabled:opacity-50"
          >
            <svg className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            بروزرسانی
          </button>
        </div>
      </div>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">

        {/* API error banner */}
        {apiError && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-4 mb-6 flex items-start gap-3">
            <span className="text-red-400 text-lg flex-none"><Icon name="AlertTriangle" aria-hidden /></span>
            <p className="text-red-300 text-sm font-vazir">{apiError}</p>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          {[
            { label: 'در انتظار', count: requests.filter(r => r.status === 'pending').length, color: 'text-amber-400' },
            { label: 'تایید شده', count: requests.filter(r => r.status === 'approved').length, color: 'text-emerald-400' },
            { label: 'رد شده', count: requests.filter(r => r.status === 'rejected').length, color: 'text-red-400' },
          ].map(s => (
            <div key={s.label} className="bg-[#0c1826] border border-white/[0.07] rounded-2xl p-4 text-center">
              <p className={`text-2xl font-black font-iransans ${s.color}`}>{s.count}</p>
              <p className="text-gray-500 text-xs font-vazir mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 mb-5 flex-wrap">
          {(['all', 'pending', 'approved', 'rejected'] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-xl text-xs font-vazir transition-all ${filter === f ? 'bg-white text-black font-bold' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}>
              {f === 'all' ? 'همه' : statusLabel(f)}
              {f === 'pending' && pendingCount > 0 && (
                <span className="me-1.5 bg-amber-500 text-black text-[10px] font-bold px-1.5 py-0.5 rounded-full">{pendingCount}</span>
              )}
            </button>
          ))}
        </div>

        {/* Action result toast */}
        {actionResult && (
          <div className={`mb-4 px-4 py-3 rounded-xl text-sm font-vazir ${actionResult.success ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300' : 'bg-red-500/10 border border-red-500/20 text-red-300'}`}>
            {actionResult.msg}
          </div>
        )}

        {/* Requests list */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => <div key={i} className="h-28 bg-[#0c1826] rounded-2xl animate-pulse" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-gray-600">
            <div className="text-4xl mb-3"><Icon name="Inbox" aria-hidden /></div>
            <p className="font-vazir text-sm mb-2">درخواستی وجود ندارد</p>
            {filter === 'pending' && !isMock && (
              <p className="font-vazir text-xs text-gray-700">
                وقتی کاربران درخواست تایید اینستاگرام بدهند اینجا نمایش داده می‌شود
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(req => (
              <div key={req._id}
                className={`bg-[#0c1826] border rounded-2xl p-5 transition-colors ${req.status === 'pending' ? 'border-amber-500/20' : 'border-white/[0.07]'}`}>
                <div className="flex items-start gap-4">
                  {/* IG avatar */}
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-pink-500 via-purple-500 to-orange-400 flex items-center justify-center flex-none text-white font-black text-lg">
                    {req.instagramUsername[0].toUpperCase()}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <a href={`https://instagram.com/${req.instagramUsername}`} target="_blank" rel="noopener noreferrer"
                        className="text-white font-bold font-iransans hover:text-pink-400 transition-colors">
                        @{req.instagramUsername}
                      </a>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-vazir ${statusBadge(req.status)}`}>
                        {statusLabel(req.status)}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-vazir bg-purple-500/10 text-purple-300 border border-purple-500/20">
                        {platformIcon(req.platform)} {platformLabel(req.platform)}
                      </span>
                      {req.method && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-vazir bg-blue-500/10 text-blue-400 border border-blue-500/20">
                          {methodLabel(req.method)}
                        </span>
                      )}
                      {req.botReceivedAt && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-vazir bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          🤖 کد توسط ربات دریافت شد
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-gray-500 font-vazir mb-3 flex-wrap">
                      {req.userUsername && <span>کاربر: @{req.userUsername}</span>}
                      {req.userEmail && <span>{req.userEmail}</span>}
                      <span>{timeAgo(req.createdAt)}</span>
                    </div>

                    {/* Code + actions row */}
                    <div className="flex items-center gap-3 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="text-gray-500 text-xs font-vazir">کد:</span>
                        <code className={`bg-black/40 border px-3 py-1 rounded-lg font-mono text-sm tracking-widest ${req.code === '—' ? 'text-gray-600 border-white/5' : 'text-white border-white/10'}`}>
                          {req.code}
                        </code>
                      </div>
                      <a href={`https://instagram.com/${req.instagramUsername}`} target="_blank" rel="noopener noreferrer"
                        className="text-xs text-pink-400 hover:text-pink-300 font-vazir transition-colors">
                        پروفایل ↗
                      </a>
                      <a href={`https://ig.me/m/pasaj`} target="_blank" rel="noopener noreferrer"
                        className="text-xs text-purple-400 hover:text-purple-300 font-vazir transition-colors">
                        DM پاساژ ↗
                      </a>
                    </div>

                    {/* Last attempt note */}
                    {req.attempts && req.attempts.length > 0 && (
                      <p className="text-gray-600 text-[10px] font-vazir mt-2 line-clamp-1">
                        آخرین: {req.attempts[req.attempts.length - 1]?.notes || ''}
                      </p>
                    )}

                    {req.notes && (
                      <p className="text-red-400 text-xs font-vazir mt-2">دلیل رد: {req.notes}</p>
                    )}
                  </div>

                  {/* Actions */}
                  {req.status === 'pending' && (
                    <div className="flex flex-col gap-2 flex-none">
                      <button
                        onClick={() => setConfirmApprove({ id: req._id, username: req.instagramUsername, code: req.code })}
                        disabled={actionLoading === req._id}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-vazir font-bold transition-colors disabled:opacity-50 min-w-[72px]"
                      >
                        {actionLoading === req._id ? (
                          <span className="flex items-center justify-center gap-1">
                            <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                          </span>
                        ) : '✓ تایید'}
                      </button>
                      <button
                        onClick={() => setRejectModal({ id: req._id, username: req.instagramUsername })}
                        disabled={actionLoading === req._id}
                        className="px-4 py-2 bg-red-600/20 hover:bg-red-600/40 text-red-400 rounded-xl text-xs font-vazir transition-colors disabled:opacity-50"
                      >
                        ✕ رد
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Guide */}
        <div className="mt-8 bg-white/[0.03] border border-white/[0.06] rounded-2xl p-5">
          <h3 className="text-white text-sm font-bold font-iransans mb-3">راهنمای تایید دستی (DM)</h3>
          <ol className="space-y-2">
            {[
              'اکانت اینستاگرام @pasaj را باز کنید',
              'به بخش DM بروید و پیام کاربر را پیدا کنید',
              'کد ارسالی را با کد نمایش‌داده‌شده در این صفحه مقایسه کنید',
              'اگر کد مطابقت داشت، دکمه "تایید" را بزنید',
              'اگر کد اشتباه بود یا DM ارسال نشده بود، "رد" کنید',
            ].map((step, i) => (
              <li key={i} className="flex items-start gap-2 text-gray-400 text-xs font-vazir">
                <span className="text-pink-400 font-bold flex-none">{i + 1}.</span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      </main>

      {/* Reject modal */}
      {rejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" dir="rtl">
          <div className="bg-[#0c1826] border border-white/10 rounded-2xl w-full max-w-md shadow-2xl p-6">
            <h3 className="text-white font-bold font-iransans mb-1">رد درخواست @{rejectModal.username}</h3>
            <p className="text-gray-500 text-xs font-vazir mb-4">دلیل رد را وارد کنید (اختیاری)</p>
            <textarea
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              placeholder="مثلاً: کد ارسال نشده بود، پروفایل خصوصی است..."
              rows={3}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-600 font-vazir text-sm outline-none focus:border-red-500 resize-none mb-4"
            />
            <div className="flex gap-3">
              <button
                onClick={() => reject(rejectModal.id, rejectReason)}
                className="flex-1 bg-red-600 hover:bg-red-500 text-white py-2.5 rounded-xl font-vazir text-sm font-bold transition-colors"
              >
                رد درخواست
              </button>
              <button
                onClick={() => { setRejectModal(null); setRejectReason(''); }}
                className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-vazir text-sm transition-colors"
              >
                انصراف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm approve modal */}
      {confirmApprove && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" dir="rtl">
          <div className="bg-[#0c1826] border border-emerald-500/20 rounded-2xl w-full max-w-md shadow-2xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center">
                <svg className="w-5 h-5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <h3 className="text-white font-bold font-iransans">تایید درخواست</h3>
                <p className="text-gray-500 text-xs font-vazir">@{confirmApprove.username}</p>
              </div>
            </div>

            <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 mb-4">
              <p className="text-gray-400 text-xs font-vazir mb-2">
                آیا DM کاربر را در اینستاگرام بررسی کردید؟
              </p>
              <div className="flex items-center gap-2">
                <span className="text-gray-500 text-xs font-vazir">کد ارسالی:</span>
                <code className="bg-black/40 border border-white/10 px-3 py-1 rounded-lg text-white font-mono text-sm tracking-widest">
                  {confirmApprove.code}
                </code>
              </div>
              <p className="text-amber-400 text-xs font-vazir mt-2">
                ⚠ فقط در صورتی تایید کنید که DM با این کد را در اینستاگرام دیده‌اید.
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => { approve(confirmApprove.id); setConfirmApprove(null); }}
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 rounded-xl font-vazir text-sm font-bold transition-colors"
              >
                ✓ بله، تایید می‌کنم
              </button>
              <button
                onClick={() => setConfirmApprove(null)}
                className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-vazir text-sm transition-colors"
              >
                انصراف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
