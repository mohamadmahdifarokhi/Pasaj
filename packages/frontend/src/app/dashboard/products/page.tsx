'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect, useCallback } from 'react';

import { Reveal } from '../../../components/ui';
import { Icon } from '../../../components/ui/Icon';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  category: string;
  status: string;
  images: string[];
  createdAt: string;
}

export default function ProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState({ name: '', description: '', price: '', category: '', status: 'active' as 'active' | 'draft' });

  useEffect(() => {
    if (!sessionStorage.getItem('loggedIn')) { router.push('/login'); return; }
    loadProducts();
  }, [router]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/products`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products || []);
      }
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setSuccess(''); setSaving(true);
    try {
      const csrfToken = document.cookie.split(';').find(c => c.trim().startsWith('csrf_token='))?.split('=')?.[1] || '';
      const res = await fetch(`${API}/products`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
        body: JSON.stringify({
          name: form.name,
          description: form.description,
          price: parseFloat(form.price) || 0,
          category: form.category,
          status: form.status,
          currency: 'IRR',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = Array.isArray(data.message) ? data.message[0] : data.message;
        setError(msg || 'خطا در ایجاد محصول');
      } else {
        setSuccess('محصول با موفقیت ایجاد شد');
        setForm({ name: '', description: '', price: '', category: '', status: 'active' });
        setShowForm(false);
        loadProducts();
      }
    } catch { setError('خطا در اتصال به سرور'); }
    finally { setSaving(false); }
  };

  const deleteProduct = async (id: string) => {
    if (!confirm('آیا مطمئن هستید؟')) return;
    const csrfToken = document.cookie.split(';').find(c => c.trim().startsWith('csrf_token='))?.split('=')?.[1] || '';
    await fetch(`${API}/products/${id}`, { method: 'DELETE', credentials: 'include', headers: { 'X-CSRF-Token': csrfToken } });
    loadProducts();
  };

  const inputClass = 'w-full bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2.5 text-white placeholder-gray-600 text-sm font-vazir focus:outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500/40 transition-all';

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-black font-iransans text-gradient-candy">محصولات</h1>
            <p className="text-gray-400 text-sm font-vazir mt-1">مدیریت محصولات فروشگاه</p>
          </div>
          <button onClick={() => { setShowForm(!showForm); setError(''); setSuccess(''); }} className="px-5 py-2.5 rounded-xl btn-insta text-white font-bold font-iransans text-sm shadow-lg shadow-pink-500/30">
            {showForm ? 'انصراف' : '+ افزودن محصول'}
          </button>
        </div>

        {/* Create form */}
        {showForm && (
          <div className="glass-card rounded-2xl p-6 mb-6">
            <h2 className="text-base font-bold font-iransans mb-4 text-gradient-aurora">محصول جدید</h2>
            {error && <div className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm font-vazir">{error}</div>}
            {success && <div className="mb-4 px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm font-vazir">{success}</div>}
            <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-gray-400 mb-1.5 font-vazir">نام محصول <span className="text-red-400">*</span></label>
                <input required value={form.name} onChange={e => setForm(p => ({...p, name: e.target.value}))} placeholder="مثلاً: پیراهن مردانه" className={inputClass} />
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-1.5 font-vazir">دسته‌بندی <span className="text-red-400">*</span></label>
                <input required value={form.category} onChange={e => setForm(p => ({...p, category: e.target.value}))} placeholder="مثلاً: پوشاک" className={inputClass} />
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-1.5 font-vazir">قیمت (ریال) <span className="text-red-400">*</span></label>
                <input required type="number" min="0" value={form.price} onChange={e => setForm(p => ({...p, price: e.target.value}))} placeholder="مثلاً: 1500000" className={`${inputClass} text-left`} dir="ltr" />
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-1.5 font-vazir">وضعیت</label>
                <select value={form.status} onChange={e => setForm(p => ({...p, status: e.target.value as 'active' | 'draft'}))} className={`${inputClass}`}>
                  <option value="active" className="bg-[#0c1826]">فعال</option>
                  <option value="draft" className="bg-[#0c1826]">پیش‌نویس</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm text-gray-400 mb-1.5 font-vazir">توضیحات <span className="text-red-400">*</span></label>
                <textarea required rows={3} value={form.description} onChange={e => setForm(p => ({...p, description: e.target.value}))} placeholder="توضیح کوتاهی درباره محصول" className={`${inputClass} resize-none`} />
              </div>
              <div className="sm:col-span-2 flex gap-3">
                <button type="submit" disabled={saving} className="px-6 py-2.5 rounded-xl btn-insta text-white font-bold font-iransans text-sm disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-pink-500/30">
                  {saving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : null}
                  {saving ? 'در حال ذخیره...' : 'ذخیره محصول'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Products list */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1,2,3].map(i => <div key={i} className="glass-card rounded-2xl h-32 animate-pulse" />)}
          </div>
        ) : products.length === 0 ? (
          <div className="glass-card rounded-2xl p-12 text-center">
            <div className="text-5xl mb-4"><Icon name="Package" aria-hidden /></div>
            <p className="text-gray-400 font-vazir">هنوز محصولی اضافه نکرده‌اید</p>
            <button onClick={() => setShowForm(true)} className="mt-4 px-5 py-2.5 rounded-xl btn-insta text-white text-sm font-vazir shadow-lg shadow-pink-500/30">+ افزودن اولین محصول</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map((p, i) => (
              <Reveal key={p.id} direction="up" delay={Math.min(i * 0.05, 0.4)}>
                <div className="glass-card rounded-2xl p-5 hover:ring-2 hover:ring-pink-500/40 transition-all h-full">
                  <div className="flex items-start justify-between mb-3">
                    <h3 className="font-bold text-white font-iransans text-sm leading-tight">{p.name}</h3>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-vazir ${p.status === 'active' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-gray-500/20 text-gray-400'}`}>
                      {p.status === 'active' ? 'فعال' : 'پیش‌نویس'}
                    </span>
                  </div>
                  <p className="text-gray-500 text-xs font-vazir mb-3 line-clamp-2">{p.description}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-gradient-candy font-black font-iransans text-sm">{p.price.toLocaleString('fa-IR')} ریال</span>
                    <button onClick={() => deleteProduct(p.id)} className="text-xs text-red-400 hover:text-red-300 font-vazir transition-colors">حذف</button>
                  </div>
                  <p className="text-gray-600 text-xs font-vazir mt-2">{p.category}</p>
                </div>
              </Reveal>
            ))}
          </div>
        )}
    </div>
  );
}
