'use client';

import { useState, useEffect, useCallback } from 'react';

import { Icon } from './ui/Icon';

export interface BrandingConfig {
  logo: string;
  coverImage: string;
  favicon: string;
  customFont: string;
  brandPrimaryColor: string;
  brandSecondaryColor: string;
  showPoweredBy: boolean;
}

const DEFAULT_BRANDING: BrandingConfig = {
  logo: '',
  coverImage: '',
  favicon: '',
  customFont: '',
  brandPrimaryColor: '#0ea5e9',
  brandSecondaryColor: '#10b981',
  showPoweredBy: true,
};

const FONT_OPTIONS = [
  { value: '', label: 'پیش‌فرض (وزیر)' },
  { value: 'Vazir', label: 'وزیر' },
  { value: 'IRANSans', label: 'ایران سنس' },
  { value: 'Yekan', label: 'یکان' },
  { value: 'Samim', label: 'صمیم' },
  { value: 'Shabnam', label: 'شبنم' },
];

export default function BrandingCustomizer() {
  const [branding, setBranding] = useState<BrandingConfig>(DEFAULT_BRANDING);
  const [savedBranding, setSavedBranding] = useState<BrandingConfig>(DEFAULT_BRANDING);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);
  const [uploading, setUploading] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
    fetch(`${apiUrl}/storefronts/me`, { credentials: 'include' })
      .then(res => {
        if (!res.ok) throw new Error('not_found');
        return res.json();
      })
      .then(data => {
        const b: BrandingConfig = {
          logo: data.branding?.logo || '',
          coverImage: data.branding?.coverImage || '',
          favicon: data.branding?.favicon || '',
          customFont: data.branding?.customFont || '',
          brandPrimaryColor: data.branding?.brandPrimaryColor || '#0ea5e9',
          brandSecondaryColor: data.branding?.brandSecondaryColor || '#10b981',
          showPoweredBy: data.branding?.showPoweredBy ?? true,
        };
        setBranding(b);
        setSavedBranding(b);
      })
      .catch(() => {
        // Storefront doesn't exist yet — use defaults, no error shown
        setBranding(DEFAULT_BRANDING);
        setSavedBranding(DEFAULT_BRANDING);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setHasChanges(JSON.stringify(branding) !== JSON.stringify(savedBranding));
  }, [branding, savedBranding]);

  const updateField = <K extends keyof BrandingConfig>(field: K, value: BrandingConfig[K]) => {
    setBranding(prev => ({ ...prev, [field]: value }));
  };

  // Upload a branding image file (logo / cover / favicon) to the backend.
  // The backend optimizes + stores it and returns a public URL, which we
  // also persist immediately so the change survives without a manual save.
  const uploadImage = async (
    field: 'logo' | 'coverImage' | 'favicon',
    type: 'logo' | 'cover' | 'favicon',
    file: File,
  ) => {
    setError(null);
    setSuccess(null);
    setUploading(prev => ({ ...prev, [field]: true }));
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
      const csrf = document.cookie.split('; ').find(r => r.startsWith('csrf_token='))?.split('=')[1] || '';
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch(`${apiUrl}/storefronts/me/branding/upload?type=${type}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'x-csrf-token': csrf },
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'خطا در آپلود تصویر');
      }

      // Reflect the new URL in both the working and saved state (it's persisted server-side already)
      setBranding(prev => ({ ...prev, [field]: data.url }));
      setSavedBranding(prev => ({ ...prev, [field]: data.url }));
      setSuccess('تصویر با موفقیت آپلود شد');
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در آپلود تصویر');
    } finally {
      setUploading(prev => ({ ...prev, [field]: false }));
    }
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
      const res = await fetch(`${apiUrl}/storefronts/me/branding`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(branding),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        if (res.status === 403) throw new Error('برای مخفی کردن «ساخته شده با پاساژ» به اشتراک Enterprise نیاز دارید');
        throw new Error(d.message || 'خطا در ذخیره تنظیمات');
      }
      setSavedBranding({ ...branding });
      setSuccess('تنظیمات برندینگ با موفقیت ذخیره شد');
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در ذخیره تنظیمات');
    } finally {
      setSaving(false);
    }
  };

  const reset = useCallback(() => {
    setBranding({ ...savedBranding });
    setError(null);
    setSuccess(null);
  }, [savedBranding]);

  const isValidHex = (c: string) => /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(c);

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        {[1,2,3].map(i => (
          <div key={i} className="bg-white/5 rounded-2xl h-32 border border-white/[0.06]" />
        ))}
      </div>
    );
  }

  const inputClass = 'w-full bg-[#141e2e] border border-white/10 rounded-xl px-3 py-2.5 text-white placeholder-gray-600 text-sm font-vazir focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/50 transition-colors';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8" dir="rtl">
      {/* Form */}
      <div className="space-y-5">
        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-xl text-sm font-vazir">
            {error}
          </div>
        )}
        {success && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 px-4 py-3 rounded-xl text-sm font-vazir">
            {success}
          </div>
        )}

        {/* Images */}
        <div className="bg-[#0c1826] border border-white/[0.07] rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-bold text-white font-iransans">لوگو و تصاویر</h3>
          {[
            { field: 'logo' as keyof BrandingConfig, type: 'logo' as const, label: 'لوگو', placeholder: 'https://example.com/logo.png', hint: 'PNG، JPG یا WebP — حداکثر ۸ مگابایت' },
            { field: 'coverImage' as keyof BrandingConfig, type: 'cover' as const, label: 'تصویر کاور', placeholder: 'https://example.com/cover.jpg', hint: 'نسبت ۳:۱ پیشنهاد می‌شود' },
            { field: 'favicon' as keyof BrandingConfig, type: 'favicon' as const, label: 'فاوآیکون', placeholder: 'https://example.com/favicon.ico', hint: '۶۴×۶۴ پیکسل' },
          ].map(({ field, type, label, placeholder, hint }) => {
            const value = branding[field] as string;
            const isUploading = !!uploading[field as string];
            return (
              <div key={field}>
                <label className="block text-sm text-gray-400 mb-1.5 font-vazir">{label}</label>
                <div className="flex items-center gap-3">
                  {/* Preview */}
                  {value ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={value}
                      alt={label}
                      className={`flex-none border border-white/10 bg-white/5 object-cover ${type === 'cover' ? 'w-20 h-12 rounded-lg' : 'w-12 h-12 rounded-xl'}`}
                    />
                  ) : (
                    <div className={`flex-none border border-dashed border-white/10 bg-white/[0.03] flex items-center justify-center text-gray-600 ${type === 'cover' ? 'w-20 h-12 rounded-lg' : 'w-12 h-12 rounded-xl'}`}>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                  )}

                  {/* Upload button */}
                  <label className={`flex-none cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-vazir transition-colors ${isUploading ? 'bg-white/5 text-gray-500 cursor-wait' : 'bg-sky-600 hover:bg-sky-500 text-white'}`}>
                    {isUploading ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        در حال آپلود...
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                        </svg>
                        آپلود فایل
                      </>
                    )}
                    <input
                      type="file"
                      accept={type === 'favicon' ? 'image/png,image/x-icon,image/vnd.microsoft.icon,image/*' : 'image/png,image/jpeg,image/webp'}
                      className="hidden"
                      disabled={isUploading}
                      onChange={e => {
                        const f = e.target.files?.[0];
                        if (f) uploadImage(field as 'logo' | 'coverImage' | 'favicon', type, f);
                        e.target.value = '';
                      }}
                    />
                  </label>

                  {value && (
                    <button
                      type="button"
                      onClick={() => updateField(field, '' as any)}
                      className="flex-none text-xs text-red-400 hover:text-red-300 font-vazir transition-colors"
                    >
                      حذف
                    </button>
                  )}
                </div>

                {/* Manual URL fallback */}
                <input
                  type="url"
                  value={value}
                  onChange={e => updateField(field, e.target.value)}
                  placeholder={placeholder}
                  dir="ltr"
                  className={`${inputClass} text-left mt-2`}
                />
                <p className="text-xs text-gray-600 mt-1 font-vazir">{hint} — می‌توانید فایل آپلود کنید یا آدرس را وارد کنید</p>
              </div>
            );
          })}
        </div>

        {/* Colors */}
        <div className="bg-[#0c1826] border border-white/[0.07] rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-bold text-white font-iransans">رنگ‌های برند</h3>
          {[
            { field: 'brandPrimaryColor' as keyof BrandingConfig, label: 'رنگ اصلی' },
            { field: 'brandSecondaryColor' as keyof BrandingConfig, label: 'رنگ ثانویه' },
          ].map(({ field, label }) => (
            <div key={field}>
              <label className="block text-sm text-gray-400 mb-1.5 font-vazir">{label}</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={branding[field] as string}
                  onChange={e => updateField(field, e.target.value)}
                  className="w-11 h-10 rounded-lg border border-white/10 cursor-pointer bg-transparent"
                />
                <input
                  type="text"
                  value={branding[field] as string}
                  onChange={e => {
                    const v = e.target.value;
                    if (v.startsWith('#') && v.length <= 7) updateField(field, v);
                  }}
                  placeholder="#0ea5e9"
                  dir="ltr"
                  className={`flex-1 ${inputClass} text-left ${!isValidHex(branding[field] as string) && (branding[field] as string).length > 1 ? 'border-red-500/50' : ''}`}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Font & display */}
        <div className="bg-[#0c1826] border border-white/[0.07] rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-bold text-white font-iransans">فونت و نمایش</h3>
          <div>
            <label className="block text-sm text-gray-400 mb-1.5 font-vazir">فونت سفارشی</label>
            <select
              value={branding.customFont}
              onChange={e => updateField('customFont', e.target.value)}
              className="w-full bg-[#141e2e] border border-white/10 rounded-xl px-3 py-2.5 text-white text-sm font-vazir focus:outline-none focus:border-sky-500 transition-colors"
            >
              {FONT_OPTIONS.map(f => (
                <option key={f.value} value={f.value} className="bg-[#0c1826]">{f.label}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-300 font-vazir">نمایش «ساخته شده با پاساژ»</p>
              <p className="text-xs text-gray-600 font-vazir mt-0.5">فقط پلن Enterprise می‌تواند غیرفعال کند</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={branding.showPoweredBy}
              onClick={() => updateField('showPoweredBy', !branding.showPoweredBy)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${branding.showPoweredBy ? 'bg-sky-500' : 'bg-white/10'}`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${branding.showPoweredBy ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={save}
            disabled={saving || !hasChanges}
            className="flex-1 py-3 rounded-xl font-bold font-iransans bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-all flex items-center justify-center shadow-lg shadow-sky-500/20"
          >
            {saving
              ? <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              : 'ذخیره تغییرات'}
          </button>
          <button
            onClick={reset}
            disabled={!hasChanges || saving}
            className="px-6 py-3 rounded-xl font-bold font-iransans border border-white/10 text-gray-300 hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            بازنشانی
          </button>
        </div>

        {hasChanges && (
          <p className="text-xs text-amber-400 font-vazir flex items-center gap-1.5">
            <span><Icon name="AlertTriangle" aria-hidden /></span> تغییرات ذخیره نشده دارید
          </p>
        )}
      </div>

      {/* Preview */}
      <div className="lg:sticky lg:top-8 lg:self-start">
        <div className="bg-[#0c1826] border border-white/[0.07] rounded-2xl p-5">
          <h3 className="text-base font-bold text-white font-iransans mb-4">پیش‌نمایش فروشگاه</h3>
          <div className="rounded-xl overflow-hidden border border-white/10" style={{ fontFamily: branding.customFont || 'Vazir, sans-serif' }}>
            {/* Mock storefront preview */}
            <div className="h-20 relative" style={{ backgroundColor: branding.brandPrimaryColor + '33' }}>
              {branding.coverImage
                ? <img src={branding.coverImage} alt="cover" className="w-full h-full object-cover" />
                : <div className="w-full h-full" style={{ background: `linear-gradient(135deg, ${branding.brandPrimaryColor}44, ${branding.brandSecondaryColor}22)` }} />
              }
            </div>
            <div className="bg-[#070f1f] p-4">
              <div className="flex items-center gap-3 mb-4">
                {branding.logo
                  ? <img src={branding.logo} alt="logo" className="w-10 h-10 rounded-xl object-contain bg-white/10 p-1" />
                  : <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-xs" style={{ background: branding.brandPrimaryColor }}>LOGO</div>
                }
                <div>
                  <p className="text-white font-bold text-sm">نام فروشگاه</p>
                  <p className="text-gray-400 text-xs">@username</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[1,2,3,4].map(i => (
                  <div key={i} className="bg-white/5 rounded-lg aspect-square flex items-center justify-center">
                    <span className="text-2xl"><Icon name="Image" aria-hidden /></span>
                  </div>
                ))}
              </div>
              {branding.showPoweredBy && (
                <p className="text-center text-gray-600 text-xs mt-3 font-vazir">
                  ساخته شده با <span style={{ color: branding.brandPrimaryColor }}>پاساژ</span>
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
