'use client';

import { useState, useEffect, useCallback } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
const BASE = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';

interface Lead {
  _id: string;
  instagramUsername: string;
  status: 'pending' | 'preview_ready' | 'contacted' | 'claimed' | 'rejected';
  storefrontSlug?: string;
  claimCode?: string;
  shortLinkCode?: string;
  previewContentCount: number;
  outreachMessage?: string;
  welcomeCreditIRR: number;
  profileSnapshot?: { fullName?: string; followerCount?: number };
  createdAt: string;
}

interface Funnel {
  pending: number;
  preview_ready: number;
  contacted: number;
  claimed: number;
  rejected: number;
  conversionRate: number;
}

const STATUS_LABEL: Record<string, string> = {
  pending: 'در انتظار',
  preview_ready: 'پیش‌نمایش آماده',
  contacted: 'پیام داده‌شده',
  claimed: 'فعال‌شده',
  rejected: 'رد‌شده',
};

export default function AdminMarketingPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [funnel, setFunnel] = useState<Funnel | null>(null);
  const [loading, setLoading] = useState(true);
  const [handle, setHandle] = useState('');
  const [building, setBuilding] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Lead | null>(null);

  const csrf = () =>
    document.cookie.split('; ').find((r) => r.startsWith('csrf_token='))?.split('=')[1] || '';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [leadsRes, funnelRes] = await Promise.allSettled([
        fetch(`${API}/marketing/admin/leads?page=1&limit=50`, { credentials: 'include' }),
        fetch(`${API}/marketing/admin/funnel`, { credentials: 'include' }),
      ]);
      if (leadsRes.status === 'fulfilled' && leadsRes.value.ok) {
        const d = await leadsRes.value.json();
        setLeads(d.leads || []);
      }
      if (funnelRes.status === 'fulfilled' && funnelRes.value.ok) {
        setFunnel(await funnelRes.value.json());
      }
    } catch {
      /* silent */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const buildPreview = async () => {
    const clean = handle.replace('@', '').trim();
    if (!clean) return;
    setBuilding(true);
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API}/marketing/admin/preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() },
        credentials: 'include',
        body: JSON.stringify({ instagramUsername: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(Array.isArray(data.message) ? data.message[0] : data.message || 'خطا در ساخت پیش‌نمایش');
        return;
      }
      setMessage(`پیش‌نمایش @${data.instagramUsername} ساخته شد (${data.previewContentCount} پست).`);
      setHandle('');
      load();
    } catch {
      setError('خطا در اتصال به سرور');
    } finally {
      setBuilding(false);
    }
  };

  const markContacted = async (lead: Lead, channel: string) => {
    await fetch(`${API}/marketing/admin/leads/${lead._id}/contacted`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() },
      credentials: 'include',
      body: JSON.stringify({ channel }),
    });
    load();
  };

  const claimLink = (lead: Lead) =>
    lead.shortLinkCode ? `${BASE}/${lead.shortLinkCode}` : `${BASE}/claim/${lead.claimCode}`;

  const fmt = (n?: number) => (n ?? 0).toLocaleString('fa-IR');

  return (
    <main dir="rtl" className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-black font-iransans text-white">بازاریابی و جذب فروشنده</h1>
        <p className="text-gray-400 text-sm font-vazir mt-1">
          از پیج اینستاگرام عمومی، پیش‌نمایش فروشگاه بساز و لینک ادعا را برای صاحبش بفرست.
        </p>
      </div>

      {/* Funnel */}
      {funnel && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {(['preview_ready', 'contacted', 'claimed', 'pending', 'rejected'] as const).map((k) => (
            <div key={k} className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 text-center">
              <p className="text-2xl font-black text-white">{fmt((funnel as any)[k])}</p>
              <p className="text-gray-500 text-xs font-vazir mt-1">{STATUS_LABEL[k]}</p>
            </div>
          ))}
        </div>
      )}
      {funnel && (
        <p className="text-sm text-gray-400 font-vazir">
          نرخ تبدیل (از پیام تا فعال‌سازی):{' '}
          <span className="text-emerald-400 font-bold">{fmt(funnel.conversionRate)}٪</span>
        </p>
      )}

      {/* Build preview */}
      <div className="rounded-3xl bg-white/[0.04] border border-white/10 p-5">
        <label className="block text-sm text-pink-300 mb-2 font-vazir">ساخت پیش‌نمایش از یک پیج اینستاگرام</label>
        <div className="flex gap-2">
          <input
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="username (بدون @)"
            dir="ltr"
            className="flex-1 bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm focus:outline-none focus:border-pink-500 text-left"
          />
          <button
            onClick={buildPreview}
            disabled={building}
            className="shrink-0 px-5 py-3 rounded-xl bg-pink-500/20 border border-pink-500/40 text-pink-300 text-sm font-bold font-vazir hover:bg-pink-500/30 transition-colors disabled:opacity-50"
          >
            {building ? 'در حال ساخت…' : 'بساز'}
          </button>
        </div>
        {message && <p className="text-emerald-400 text-sm mt-3 font-vazir">{message}</p>}
        {error && <p className="text-red-400 text-sm mt-3 font-vazir">{error}</p>}
      </div>

      {/* Leads */}
      <div className="rounded-3xl bg-white/[0.04] border border-white/10 overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10">
          <h2 className="text-white font-bold font-iransans">لیدها</h2>
        </div>
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-7 h-7 border-2 border-white/20 border-t-pink-500 rounded-full animate-spin" />
          </div>
        ) : leads.length === 0 ? (
          <p className="text-gray-500 text-sm font-vazir text-center py-12">هنوز لیدی ساخته نشده.</p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {leads.map((lead) => (
              <div key={lead._id} className="px-5 py-4 flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-white font-bold font-vazir truncate" dir="ltr">@{lead.instagramUsername}</p>
                  <p className="text-gray-500 text-xs font-vazir">
                    {lead.previewContentCount} پست · {STATUS_LABEL[lead.status]}
                    {lead.profileSnapshot?.followerCount
                      ? ` · ${fmt(lead.profileSnapshot.followerCount)} فالوور`
                      : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {lead.storefrontSlug && (
                    <a
                      href={`${BASE}/${lead.storefrontSlug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-white/5 text-gray-300 text-xs font-vazir hover:bg-white/10"
                    >
                      پیش‌نمایش
                    </a>
                  )}
                  <button
                    onClick={() => setSelected(lead)}
                    className="px-3 py-1.5 rounded-lg bg-pink-500/15 text-pink-300 text-xs font-vazir hover:bg-pink-500/25"
                  >
                    لینک و پیام
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Outreach modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-[#12121c] border border-white/10 rounded-3xl p-6 max-w-lg w-full max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
            dir="rtl"
          >
            <h3 className="text-white font-bold font-iransans mb-4" dir="ltr">@{selected.instagramUsername}</h3>

            <label className="block text-sm text-gray-400 mb-1.5 font-vazir">لینک ادعا</label>
            <div className="flex gap-2 mb-4">
              <input
                readOnly
                value={claimLink(selected)}
                dir="ltr"
                className="flex-1 bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2.5 text-gray-300 text-sm font-mono text-left"
              />
              <button
                onClick={() => navigator.clipboard.writeText(claimLink(selected))}
                className="shrink-0 px-4 rounded-xl bg-white/10 text-white text-sm font-vazir"
              >
                کپی
              </button>
            </div>

            <label className="block text-sm text-gray-400 mb-1.5 font-vazir">پیام آماده</label>
            <textarea
              readOnly
              value={selected.outreachMessage || ''}
              rows={9}
              className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2.5 text-gray-300 text-sm font-vazir leading-7 resize-none"
            />
            <button
              onClick={() => navigator.clipboard.writeText(selected.outreachMessage || '')}
              className="mt-2 w-full px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm font-vazir hover:bg-white/15"
            >
              کپی پیام
            </button>

            <div className="mt-5 pt-4 border-t border-white/10">
              <p className="text-sm text-gray-400 mb-2 font-vazir">ثبت کانال پیام‌رسانی:</p>
              <div className="flex flex-wrap gap-2">
                {[
                  ['instagram_dm', 'دایرکت اینستاگرام'],
                  ['whatsapp', 'واتساپ'],
                  ['telegram', 'تلگرام'],
                  ['manual', 'دستی'],
                ].map(([ch, label]) => (
                  <button
                    key={ch}
                    onClick={() => {
                      markContacted(selected, ch);
                      setSelected(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 text-xs font-vazir hover:bg-emerald-500/25"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
