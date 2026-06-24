'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

import BrandLoader from '../../../components/BrandLoader';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface ShopSettings {
  seo: { title: string; description: string; keywords: string[] };
  settings: {
    showProductPrices: boolean;
    showViewCounts: boolean;
    enableSearch: boolean;
    enableFilters: boolean;
    contactInfo: { email: string; phone: string; address: string };
  };
  socialLinks: { instagram: string; telegram: string; whatsapp: string; bale: string; website: string };
  slug: string;
}

export default function ShopSettingsPage() {
  const router = useRouter();
  const [data, setData] = useState<ShopSettings>({
    seo: { title: '', description: '', keywords: [] },
    settings: {
      showProductPrices: true, showViewCounts: true, enableSearch: true, enableFilters: true,
      contactInfo: { email: '', phone: '', address: '' },
    },
    socialLinks: { instagram: '', telegram: '', whatsapp: '', bale: '', website: '' },
    slug: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [username, setUsername] = useState('');
  // Username change
  const [newSlug, setNewSlug] = useState('');
  const [savingUsername, setSavingUsername] = useState(false);
  const [usernameError, setUsernameError] = useState('');
  const [usernameSuccess, setUsernameSuccess] = useState('');

  useEffect(() => {
    if (!sessionStorage.getItem('loggedIn')) { router.push('/login'); return; }
    const user = JSON.parse(sessionStorage.getItem('user') || '{}');
    setUsername(user.username || '');
    loadSettings();
  }, [router]);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/storefronts/me`, { credentials: 'include' });
      if (res.ok) {
        const d = await res.json();
        setData({
          seo: d.seo || { title: '', description: '', keywords: [] },
          settings: d.settings || { showProductPrices: true, showViewCounts: true, enableSearch: true, enableFilters: true, contactInfo: { email: '', phone: '', address: '' } },
          socialLinks: d.socialLinks || { instagram: '', telegram: '', whatsapp: '', bale: '', website: '' },
          slug: d.slug || '',
        });
        setNewSlug(d.slug || '');
      }
    } catch { /* silent */ }
    finally { setLoading(false); }
  };

  const handleChangeUsername = async () => {
    if (!newSlug || newSlug === (data.slug || username)) return;
    setSavingUsername(true);
    setUsernameError('');
    setUsernameSuccess('');
    try {
      const csrf = document.cookie.split('; ').find(r => r.startsWith('csrf_token='))?.split('=')[1] || '';
      // Update username via auth/me or a dedicated endpoint
      const res = await fetch(`${API}/auth/update-username`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf },
        credentials: 'include',
        body: JSON.stringify({ username: newSlug }),
      });
      if (res.ok) {
        setUsernameSuccess('یوزرنیم با موفقیت تغییر کرد!');
        setUsername(newSlug);
        sessionStorage.setItem('username', newSlug);
        const user = JSON.parse(sessionStorage.getItem('user') || '{}');
        user.username = newSlug;
        sessionStorage.setItem('user', JSON.stringify(user));
        setData(d => ({ ...d, slug: newSlug }));
        setTimeout(() => setUsernameSuccess(''), 3000);
      } else {
        const d = await res.json().catch(() => ({}));
        setUsernameError(d.message || 'این یوزرنیم قبلاً استفاده شده یا نامعتبر است');
      }
    } catch (err: any) {
      setUsernameError(err.message || 'خطا');
    } finally {
      setSavingUsername(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const csrf = document.cookie.split('; ').find(r => r.startsWith('csrf_token='))?.split('=')[1] || '';
      const headers = { 'Content-Type': 'application/json', 'x-csrf-token': csrf };

      // Save SEO (title, description)
      await fetch(`${API}/storefronts/me/seo`, {
        method: 'PATCH', headers, credentials: 'include',
        body: JSON.stringify(data.seo),
      });

      // Save settings (contact info, display options)
      await fetch(`${API}/storefronts/me/settings`, {
        method: 'PATCH', headers, credentials: 'include',
        body: JSON.stringify(data.settings),
      });

      // Save social links
      await fetch(`${API}/storefronts/me/social-links`, {
        method: 'PATCH', headers, credentials: 'include',
        body: JSON.stringify(data.socialLinks),
      });

      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err: any) {
      setError(err.message || 'خطا در ذخیره');
    } finally {
      setSaving(false);
    }
  };

  const inputClass = 'w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-gray-600 font-vazir text-sm outline-none focus:border-sky-500 transition-colors';

  if (loading) {
    return <BrandLoader label="در حال بارگذاری تنظیمات..." fullscreen={false} className="min-h-[60vh]" />;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Page action bar (title lives in the shell top bar / sidebar) */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <a href="/dashboard" className="text-gray-400 hover:text-pink-400 text-sm font-vazir transition-colors">← داشبورد</a>
          <span className="text-gray-600 mx-1">›</span>
          <h1 className="text-lg font-black font-iransans text-gradient-candy">تنظیمات فروشگاه</h1>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="btn-insta text-white px-5 py-2 rounded-xl font-vazir text-sm transition-colors disabled:opacity-50 shadow-lg shadow-pink-500/30"
        >
          {saving ? 'ذخیره...' : saved ? '✓ ذخیره شد' : 'ذخیره تغییرات'}
        </button>
      </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-red-400 font-vazir text-sm">{error}</div>
        )}

        {/* Shop URL + Username */}
        <div className="glass-card rounded-2xl p-5">
          <h2 className="text-base font-bold font-iransans mb-1 text-gradient-aurora">آدرس فروشگاه</h2>
          <p className="text-gray-500 text-xs font-vazir mb-3">یوزرنیم شما آدرس فروشگاهتان در پاساژ است</p>
          <div className="flex items-center gap-2">
            <div className="flex-1 flex items-center gap-2 bg-black/30 border border-white/10 rounded-xl px-4 py-3 focus-within:border-sky-500 transition-colors">
              <span className="text-gray-500 text-sm font-vazir">pasaj.ir/</span>
              <input
                type="text"
                value={newSlug}
                onChange={e => setNewSlug(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                placeholder={username}
                dir="ltr"
                className="flex-1 bg-transparent text-sky-400 font-bold text-sm font-iransans outline-none placeholder-gray-600"
              />
            </div>
            {newSlug && newSlug !== (data.slug || username) && (
              <button
                onClick={handleChangeUsername}
                disabled={savingUsername}
                className="px-4 py-3 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-vazir text-xs font-bold transition-colors disabled:opacity-50"
              >
                {savingUsername ? '...' : 'تغییر'}
              </button>
            )}
          </div>
          {usernameError && <p className="text-red-400 text-xs font-vazir mt-2">{usernameError}</p>}
          {usernameSuccess && <p className="text-emerald-400 text-xs font-vazir mt-2">{usernameSuccess}</p>}
          <p className="text-gray-600 text-[10px] font-vazir mt-2">
            فقط حروف انگلیسی کوچک، اعداد و _ مجاز است
          </p>
        </div>

        {/* Shop Name & Description */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-bold font-iransans text-gradient-candy">اطلاعات فروشگاه</h2>

          <div>
            <label className="block text-xs text-gray-400 font-vazir mb-2">نام فروشگاه</label>
            <input
              type="text"
              value={data.seo.title}
              onChange={e => setData(d => ({ ...d, seo: { ...d.seo, title: e.target.value } }))}
              placeholder="مثلاً: فروشگاه مد و پوشاک آرش"
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs text-gray-400 font-vazir mb-2">توضیحات فروشگاه</label>
            <textarea
              value={data.seo.description}
              onChange={e => setData(d => ({ ...d, seo: { ...d.seo, description: e.target.value } }))}
              placeholder="توضیح کوتاه درباره فروشگاه شما..."
              rows={3}
              className={`${inputClass} resize-none`}
            />
          </div>

          <div>
            <label className="block text-xs text-gray-400 font-vazir mb-2">کلمات کلیدی (با کاما جدا کنید)</label>
            <input
              type="text"
              value={data.seo.keywords.join(', ')}
              onChange={e => setData(d => ({ ...d, seo: { ...d.seo, keywords: e.target.value.split(',').map(k => k.trim()).filter(Boolean) } }))}
              placeholder="پوشاک، مد، لباس زنانه..."
              className={inputClass}
            />
          </div>
        </div>

        {/* Contact Info */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-bold font-iransans text-gradient-aurora">اطلاعات تماس</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-400 font-vazir mb-2">ایمیل</label>
              <input
                type="email"
                value={data.settings.contactInfo.email}
                onChange={e => setData(d => ({ ...d, settings: { ...d.settings, contactInfo: { ...d.settings.contactInfo, email: e.target.value } } }))}
                placeholder="shop@example.com"
                dir="ltr"
                className={`${inputClass} text-left`}
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 font-vazir mb-2">تلفن</label>
              <input
                type="tel"
                value={data.settings.contactInfo.phone}
                onChange={e => setData(d => ({ ...d, settings: { ...d.settings, contactInfo: { ...d.settings.contactInfo, phone: e.target.value } } }))}
                placeholder="+98 912 345 6789"
                dir="ltr"
                className={`${inputClass} text-left`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-gray-400 font-vazir mb-2">آدرس</label>
            <input
              type="text"
              value={data.settings.contactInfo.address}
              onChange={e => setData(d => ({ ...d, settings: { ...d.settings, contactInfo: { ...d.settings.contactInfo, address: e.target.value } } }))}
              placeholder="تهران، خیابان ولیعصر..."
              className={inputClass}
            />
          </div>
        </div>

        {/* Social Links */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-bold font-iransans text-gradient-candy">شبکه‌های اجتماعی</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-400 font-vazir mb-2">اینستاگرام</label>
              <input
                type="url"
                value={data.socialLinks.instagram}
                onChange={e => setData(d => ({ ...d, socialLinks: { ...d.socialLinks, instagram: e.target.value } }))}
                placeholder="https://instagram.com/username"
                dir="ltr"
                className={`${inputClass} text-left`}
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 font-vazir mb-2">تلگرام</label>
              <input
                type="url"
                value={data.socialLinks.telegram}
                onChange={e => setData(d => ({ ...d, socialLinks: { ...d.socialLinks, telegram: e.target.value } }))}
                placeholder="https://t.me/username"
                dir="ltr"
                className={`${inputClass} text-left`}
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 font-vazir mb-2">واتساپ</label>
              <input
                type="url"
                value={data.socialLinks.whatsapp}
                onChange={e => setData(d => ({ ...d, socialLinks: { ...d.socialLinks, whatsapp: e.target.value } }))}
                placeholder="https://wa.me/989123456789"
                dir="ltr"
                className={`${inputClass} text-left`}
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 font-vazir mb-2">بله</label>
              <input
                type="url"
                value={data.socialLinks.bale}
                onChange={e => setData(d => ({ ...d, socialLinks: { ...d.socialLinks, bale: e.target.value } }))}
                placeholder="https://ble.ir/username"
                dir="ltr"
                className={`${inputClass} text-left`}
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 font-vazir mb-2">وبسایت</label>
              <input
                type="url"
                value={data.socialLinks.website}
                onChange={e => setData(d => ({ ...d, socialLinks: { ...d.socialLinks, website: e.target.value } }))}
                placeholder="https://myshop.ir"
                dir="ltr"
                className={`${inputClass} text-left`}
              />
            </div>
          </div>
        </div>

        {/* Display Options */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-bold font-iransans text-gradient-aurora">تنظیمات نمایش</h2>

          {[
            { key: 'showProductPrices', label: 'نمایش قیمت محصولات', desc: 'قیمت محصولات در صفحه فروشگاه نمایش داده شود' },
            { key: 'showViewCounts', label: 'نمایش تعداد بازدید', desc: 'تعداد بازدید هر محتوا نمایش داده شود' },
            { key: 'enableSearch', label: 'فعال بودن جستجو', desc: 'نوار جستجو در صفحه فروشگاه نمایش داده شود' },
            { key: 'enableFilters', label: 'فعال بودن فیلترها', desc: 'فیلتر نوع محتوا در صفحه فروشگاه نمایش داده شود' },
          ].map(opt => (
            <div key={opt.key} className="flex items-center justify-between py-2">
              <div>
                <p className="text-sm text-white font-vazir">{opt.label}</p>
                <p className="text-xs text-gray-600 font-vazir mt-0.5">{opt.desc}</p>
              </div>
              <button
                onClick={() => setData(d => ({ ...d, settings: { ...d.settings, [opt.key]: !(d.settings as any)[opt.key] } }))}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${(data.settings as any)[opt.key] ? 'bg-sky-500' : 'bg-white/10'}`}
              >
                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${(data.settings as any)[opt.key] ? 'translate-x-6' : 'translate-x-1'}`} />
              </button>
            </div>
          ))}
        </div>

        {/* Quick links */}
        <div className="flex gap-3 flex-wrap">
          <a href="/dashboard/branding" className="flex items-center gap-2 px-4 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-gray-300 text-xs font-vazir transition-colors">
            🎨 سفارشی‌سازی برند (لوگو و رنگ‌ها)
          </a>
          <a href={`/${data.slug || username}`} target="_blank" className="flex items-center gap-2 px-4 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-gray-300 text-xs font-vazir transition-colors">
            🏬 مشاهده فروشگاه
          </a>
        </div>
    </div>
  );
}
