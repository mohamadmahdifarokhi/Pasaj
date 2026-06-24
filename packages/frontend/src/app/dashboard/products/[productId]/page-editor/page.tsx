'use client';

import { useRouter, useParams } from 'next/navigation';
import { useState, useEffect, useCallback } from 'react';

import BrandLoader from '../../../../../components/BrandLoader';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface PageData {
  body: string;
  specs: Array<{ key: string; value: string }>;
  faqs: Array<{ question: string; answer: string }>;
  images: string[];
  seo: { title: string; description: string; keywords: string[] };
  status: 'draft' | 'published';
}

export default function ProductPageEditor() {
  const router = useRouter();
  const params = useParams();
  const productId = params.productId as string;

  const [data, setData] = useState<PageData>({
    body: '',
    specs: [],
    faqs: [],
    images: [],
    seo: { title: '', description: '', keywords: [] },
    status: 'draft',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [activeTab, setActiveTab] = useState<'content' | 'specs' | 'faqs' | 'seo'>('content');

  useEffect(() => {
    if (!sessionStorage.getItem('loggedIn')) { router.push('/login'); return; }
    loadPage();
  }, [productId]);

  const loadPage = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/products/${productId}/page`, { credentials: 'include' });
      if (res.ok) {
        const d = await res.json();
        if (d.page) {
          setData({
            body: d.page.body || '',
            specs: d.page.specs || [],
            faqs: d.page.faqs || [],
            images: d.page.images || [],
            seo: d.page.seo || { title: '', description: '', keywords: [] },
            status: d.page.status || 'draft',
          });
        }
      }
    } catch { /* silent */ }
    finally { setLoading(false); }
  };

  const handleSave = async (publish = false) => {
    setSaving(true);
    try {
      const payload = { ...data, status: publish ? 'published' : data.status };
      const res = await fetch(`${API}/products/${productId}/page`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setData(prev => ({ ...prev, status: payload.status as any }));
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
      }
    } catch { /* silent */ }
    finally { setSaving(false); }
  };

  const addSpec = () => setData(d => ({ ...d, specs: [...d.specs, { key: '', value: '' }] }));
  const removeSpec = (i: number) => setData(d => ({ ...d, specs: d.specs.filter((_, idx) => idx !== i) }));
  const updateSpec = (i: number, field: 'key' | 'value', val: string) =>
    setData(d => { const s = [...d.specs]; s[i] = { ...s[i], [field]: val }; return { ...d, specs: s }; });

  const addFaq = () => setData(d => ({ ...d, faqs: [...d.faqs, { question: '', answer: '' }] }));
  const removeFaq = (i: number) => setData(d => ({ ...d, faqs: d.faqs.filter((_, idx) => idx !== i) }));
  const updateFaq = (i: number, field: 'question' | 'answer', val: string) =>
    setData(d => { const f = [...d.faqs]; f[i] = { ...f[i], [field]: val }; return { ...d, faqs: f }; });

  const tabs = [
    { id: 'content', label: 'محتوا' },
    { id: 'specs', label: 'مشخصات' },
    { id: 'faqs', label: 'سوالات' },
    { id: 'seo', label: 'سئو' },
  ] as const;

  if (loading) {
    return <BrandLoader label="در حال بارگذاری..." fullscreen={false} className="min-h-[60vh]" />;
  }

  return (
    <div className="mx-auto max-w-4xl">
      {/* Page action bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap mb-6">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="text-gray-400 hover:text-pink-400 text-sm font-vazir transition-colors">← برگشت</button>
          <h1 className="text-base font-black font-iransans text-gradient-candy">ویرایش صفحه محصول</h1>
          <span className={`text-xs px-2 py-0.5 rounded-full font-vazir ${data.status === 'published' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-gray-500/20 text-gray-400'}`}>
            {data.status === 'published' ? 'منتشر شده' : 'پیش‌نویس'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleSave(false)}
            disabled={saving}
            className="px-4 py-2 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-vazir text-sm transition-colors disabled:opacity-50"
          >
            {saving ? '...' : 'ذخیره پیش‌نویس'}
          </button>
          <button
            onClick={() => handleSave(true)}
            disabled={saving}
            className="px-4 py-2 btn-insta text-white rounded-xl font-vazir text-sm transition-colors disabled:opacity-50 shadow-lg shadow-pink-500/30"
          >
            {saved ? '✓ منتشر شد' : 'انتشار'}
          </button>
        </div>
      </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-white/[0.03] rounded-xl p-1 mb-6">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-2 rounded-lg text-sm font-vazir transition-all ${
                activeTab === tab.id ? 'bg-insta-gradient-tr text-white font-bold' : 'text-gray-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content tab */}
        {activeTab === 'content' && (
          <div className="space-y-4">
            <div className="glass-card rounded-2xl p-5">
              <label className="block text-xs text-gray-400 font-vazir mb-2">توضیحات کامل محصول</label>
              <textarea
                value={data.body}
                onChange={e => setData(d => ({ ...d, body: e.target.value }))}
                rows={12}
                placeholder="توضیحات کامل، ویژگی‌ها، نحوه استفاده و هر اطلاعات مفیدی درباره محصول..."
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-600 font-vazir text-sm outline-none focus:border-sky-500 resize-none leading-relaxed"
              />
              <p className="text-xs text-gray-600 font-vazir mt-2">
                {data.body.length} کاراکتر
              </p>
            </div>
          </div>
        )}

        {/* Specs tab */}
        {activeTab === 'specs' && (
          <div className="space-y-3">
            {data.specs.map((spec, i) => (
              <div key={i} className="glass-card rounded-xl p-4 flex gap-3 items-start">
                <div className="flex-1 grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={spec.key}
                    onChange={e => updateSpec(i, 'key', e.target.value)}
                    placeholder="ویژگی (مثلاً: رنگ)"
                    className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white placeholder-gray-600 font-vazir text-sm outline-none focus:border-sky-500"
                  />
                  <input
                    type="text"
                    value={spec.value}
                    onChange={e => updateSpec(i, 'value', e.target.value)}
                    placeholder="مقدار (مثلاً: مشکی)"
                    className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white placeholder-gray-600 font-vazir text-sm outline-none focus:border-sky-500"
                  />
                </div>
                <button onClick={() => removeSpec(i)} className="text-red-400 hover:text-red-300 mt-2 text-sm">✕</button>
              </div>
            ))}
            <button
              onClick={addSpec}
              className="w-full py-3 border-2 border-dashed border-white/10 hover:border-sky-500/50 rounded-xl text-gray-400 hover:text-sky-400 font-vazir text-sm transition-colors"
            >
              + افزودن مشخصه
            </button>
          </div>
        )}

        {/* FAQs tab */}
        {activeTab === 'faqs' && (
          <div className="space-y-3">
            {data.faqs.map((faq, i) => (
              <div key={i} className="glass-card rounded-xl p-4">
                <div className="flex items-start gap-3 mb-3">
                  <input
                    type="text"
                    value={faq.question}
                    onChange={e => updateFaq(i, 'question', e.target.value)}
                    placeholder="سوال..."
                    className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white placeholder-gray-600 font-vazir text-sm outline-none focus:border-sky-500"
                  />
                  <button onClick={() => removeFaq(i)} className="text-red-400 hover:text-red-300 text-sm mt-2">✕</button>
                </div>
                <textarea
                  value={faq.answer}
                  onChange={e => updateFaq(i, 'answer', e.target.value)}
                  rows={3}
                  placeholder="پاسخ..."
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white placeholder-gray-600 font-vazir text-sm outline-none focus:border-sky-500 resize-none"
                />
              </div>
            ))}
            <button
              onClick={addFaq}
              className="w-full py-3 border-2 border-dashed border-white/10 hover:border-sky-500/50 rounded-xl text-gray-400 hover:text-sky-400 font-vazir text-sm transition-colors"
            >
              + افزودن سوال
            </button>
          </div>
        )}

        {/* SEO tab */}
        {activeTab === 'seo' && (
          <div className="glass-card rounded-2xl p-5 space-y-4">
            <div>
              <label className="block text-xs text-gray-400 font-vazir mb-2">عنوان سئو</label>
              <input
                type="text"
                value={data.seo.title}
                onChange={e => setData(d => ({ ...d, seo: { ...d.seo, title: e.target.value } }))}
                placeholder="عنوان برای موتورهای جستجو..."
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-gray-600 font-vazir text-sm outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 font-vazir mb-2">توضیحات متا</label>
              <textarea
                value={data.seo.description}
                onChange={e => setData(d => ({ ...d, seo: { ...d.seo, description: e.target.value } }))}
                rows={3}
                placeholder="توضیحات کوتاه برای موتورهای جستجو..."
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-gray-600 font-vazir text-sm outline-none focus:border-sky-500 resize-none"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 font-vazir mb-2">کلمات کلیدی (با کاما جدا کنید)</label>
              <input
                type="text"
                value={data.seo.keywords.join(', ')}
                onChange={e => setData(d => ({ ...d, seo: { ...d.seo, keywords: e.target.value.split(',').map(k => k.trim()).filter(Boolean) } }))}
                placeholder="کفش، اسپرت، نایک..."
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-gray-600 font-vazir text-sm outline-none focus:border-sky-500"
              />
            </div>
          </div>
        )}
    </div>
  );
}
