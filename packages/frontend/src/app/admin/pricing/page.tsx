'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

import BrandLoader from '../../../components/BrandLoader';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface PricingTier {
  label: string;
  minSizeMB: number;
  maxSizeMB?: number;
  pricePerMB: number;
}

interface PricingConfig {
  integrationPricingTiers: PricingTier[];
  minimumChargeIRR: number;
  freeMonthlyUploadMB: number;
  integrationBillingEnabled: boolean;
  overageRatePerGBIRR: number;
}

export default function AdminPricingPage() {
  const router = useRouter();
  const [config, setConfig] = useState<PricingConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadConfig();
  }, []);

  const loadConfig = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/wallet/pricing`, { credentials: 'include' });
      if (res.ok) setConfig(await res.json());
      else setError('خطا در بارگذاری تنظیمات');
    } catch {
      setError('خطا در اتصال به سرور');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!config) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`${API}/wallet/admin/pricing`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(config),
      });
      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
      } else {
        const data = await res.json();
        setError(data.message || 'خطا در ذخیره');
      }
    } catch {
      setError('خطا در اتصال به سرور');
    } finally {
      setSaving(false);
    }
  };

  const updateTier = (index: number, field: keyof PricingTier, value: any) => {
    if (!config) return;
    const tiers = [...config.integrationPricingTiers];
    tiers[index] = { ...tiers[index], [field]: value };
    setConfig({ ...config, integrationPricingTiers: tiers });
  };

  const addTier = () => {
    if (!config) return;
    setConfig({
      ...config,
      integrationPricingTiers: [
        ...config.integrationPricingTiers,
        { label: 'تیر جدید', minSizeMB: 0, pricePerMB: 100 },
      ],
    });
  };

  const removeTier = (index: number) => {
    if (!config) return;
    setConfig({
      ...config,
      integrationPricingTiers: config.integrationPricingTiers.filter((_, i) => i !== index),
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a12]">
        <BrandLoader label="در حال بارگذاری قیمت‌گذاری..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a12] text-white" dir="rtl">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#0a0a12]/90 backdrop-blur-xl border-b border-white/[0.07]">
        <div className="h-0.5 w-full bg-insta-gradient-tr" />
        <div className="max-w-5xl mx-auto flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button onClick={() => router.back()} className="text-gray-400 hover:text-pink-400 transition-colors">
              ← برگشت
            </button>
            <h1 className="text-lg font-black font-iransans text-gradient-candy">تنظیمات قیمت‌گذاری</h1>
          </div>
          <button
            onClick={handleSave}
            disabled={saving}
            className="btn-insta text-white px-5 py-2 rounded-xl font-vazir text-sm transition-colors disabled:opacity-50 shadow-lg shadow-pink-500/30"
          >
            {saving ? 'در حال ذخیره...' : saved ? '✓ ذخیره شد' : 'ذخیره تغییرات'}
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-red-400 font-vazir text-sm">
            {error}
          </div>
        )}

        {config && (
          <>
            {/* Global settings */}
            <div className="glass-card rounded-2xl p-6">
              <h2 className="text-base font-bold font-iransans mb-5 text-gradient-aurora">تنظیمات کلی</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs text-gray-400 font-vazir mb-2">
                    فعال بودن صورت‌حساب اینتگریشن
                  </label>
                  <button
                    onClick={() => setConfig({ ...config, integrationBillingEnabled: !config.integrationBillingEnabled })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      config.integrationBillingEnabled ? 'bg-sky-600' : 'bg-gray-700'
                    }`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      config.integrationBillingEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`} />
                  </button>
                  <span className="me-3 text-sm text-gray-300 font-vazir">
                    {config.integrationBillingEnabled ? 'فعال' : 'غیرفعال'}
                  </span>
                </div>

                <div>
                  <label className="block text-xs text-gray-400 font-vazir mb-2">
                    حداقل هزینه هر فایل (ریال)
                  </label>
                  <input
                    type="number"
                    value={config.minimumChargeIRR}
                    onChange={e => setConfig({ ...config, minimumChargeIRR: Number(e.target.value) })}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white font-vazir text-sm outline-none focus:border-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-xs text-gray-400 font-vazir mb-2">
                    سهمیه آپلود رایگان ماهانه (MB)
                  </label>
                  <input
                    type="number"
                    value={config.freeMonthlyUploadMB}
                    onChange={e => setConfig({ ...config, freeMonthlyUploadMB: Number(e.target.value) })}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white font-vazir text-sm outline-none focus:border-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-xs text-gray-400 font-vazir mb-2">
                    نرخ اضافه‌مصرف فضا (ریال/GB/ماه)
                  </label>
                  <input
                    type="number"
                    value={config.overageRatePerGBIRR}
                    onChange={e => setConfig({ ...config, overageRatePerGBIRR: Number(e.target.value) })}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white font-vazir text-sm outline-none focus:border-sky-500"
                  />
                </div>
              </div>
            </div>

            {/* Pricing tiers */}
            <div className="glass-card rounded-2xl p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-base font-bold font-iransans text-gradient-candy">تیرهای قیمت‌گذاری اینتگریشن</h2>
                <button
                  onClick={addTier}
                  className="text-sm text-pink-400 hover:text-pink-300 font-vazir transition-colors"
                >
                  + افزودن تیر
                </button>
              </div>

              <div className="space-y-4">
                {config.integrationPricingTiers.map((tier, i) => (
                  <div key={i} className="bg-white/[0.03] border border-white/[0.05] rounded-xl p-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="col-span-2 sm:col-span-1">
                        <label className="block text-[10px] text-gray-500 font-vazir mb-1">برچسب</label>
                        <input
                          type="text"
                          value={tier.label}
                          onChange={e => updateTier(i, 'label', e.target.value)}
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white font-vazir text-xs outline-none focus:border-sky-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-gray-500 font-vazir mb-1">از (MB)</label>
                        <input
                          type="number"
                          value={tier.minSizeMB}
                          onChange={e => updateTier(i, 'minSizeMB', Number(e.target.value))}
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white font-vazir text-xs outline-none focus:border-sky-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-gray-500 font-vazir mb-1">تا (MB، خالی = نامحدود)</label>
                        <input
                          type="number"
                          value={tier.maxSizeMB ?? ''}
                          onChange={e => updateTier(i, 'maxSizeMB', e.target.value ? Number(e.target.value) : undefined)}
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white font-vazir text-xs outline-none focus:border-sky-500"
                          placeholder="نامحدود"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-gray-500 font-vazir mb-1">قیمت هر MB (ریال)</label>
                        <input
                          type="number"
                          value={tier.pricePerMB}
                          onChange={e => updateTier(i, 'pricePerMB', Number(e.target.value))}
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white font-vazir text-xs outline-none focus:border-sky-500"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end mt-2">
                      <button
                        onClick={() => removeTier(i)}
                        className="text-xs text-red-400 hover:text-red-300 font-vazir transition-colors"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Preview table */}
              <div className="mt-6 bg-white/[0.02] rounded-xl p-4">
                <h3 className="text-xs font-bold text-gray-400 font-iransans mb-3">پیش‌نمایش هزینه‌ها</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs font-vazir">
                    <thead>
                      <tr className="text-gray-500 border-b border-white/[0.05]">
                        <th className="text-right pb-2">حجم فایل</th>
                        <th className="text-right pb-2">تیر</th>
                        <th className="text-right pb-2">هزینه تخمینی</th>
                      </tr>
                    </thead>
                    <tbody className="text-gray-300">
                      {[1, 5, 10, 50, 100, 200, 500].map(mb => {
                        const tier = config.integrationPricingTiers.find(
                          t => mb >= t.minSizeMB && (t.maxSizeMB === undefined || mb < t.maxSizeMB)
                        );
                        const cost = tier ? Math.max(Math.ceil(mb * tier.pricePerMB), config.minimumChargeIRR) : config.minimumChargeIRR;
                        return (
                          <tr key={mb} className="border-b border-white/[0.03]">
                            <td className="py-1.5">{mb} MB</td>
                            <td className="py-1.5">{tier?.label || '—'}</td>
                            <td className="py-1.5 text-sky-400">{cost.toLocaleString('fa-IR')} ریال</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
