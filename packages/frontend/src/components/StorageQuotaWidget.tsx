'use client';

import { useEffect, useState } from 'react';

interface StorageStats {
  usedGB: number;
  quotaGB: number;
  percentageUsed: number;
  remainingGB: number;
  isUnlimited: boolean;
}

export default function StorageQuotaWidget() {
  const [stats, setStats] = useState<StorageStats>({
    usedGB: 0,
    quotaGB: 5,
    percentageUsed: 0,
    remainingGB: 5,
    isUnlimited: false,
  });
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
      const res = await fetch(`${apiUrl}/storage/usage`, { credentials: 'include' });
      if (!res.ok) throw new Error('not_found');
      const data = await res.json();
      setStats({
        usedGB: data.usedGB ?? 0,
        quotaGB: data.quotaGB ?? 5,
        percentageUsed: data.percentageUsed ?? 0,
        remainingGB: data.remainingGB ?? 5,
        isUnlimited: data.isUnlimited ?? false,
      });
    } catch {
      // Use mock/default data if API not available
      setStats({ usedGB: 0, quotaGB: 5, percentageUsed: 0, remainingGB: 5, isUnlimited: false });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const t = setInterval(fetchData, 60000);
    return () => clearInterval(t);
  }, []);

  const { usedGB, quotaGB, percentageUsed, remainingGB, isUnlimited } = stats;

  const barColor =
    isUnlimited ? 'bg-sky-500' :
    percentageUsed >= 90 ? 'bg-red-500' :
    percentageUsed >= 80 ? 'bg-amber-500' :
    'bg-emerald-500';

  if (loading) {
    return (
      <div className="animate-pulse space-y-3">
        <div className="h-4 bg-white/10 rounded w-2/3" />
        <div className="h-3 bg-white/5 rounded-full" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-12 bg-white/5 rounded-xl" />
          <div className="h-12 bg-white/5 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Usage bar */}
      <div>
        <div className="flex justify-between text-xs mb-2">
          <span className="text-gray-400 font-vazir">
            {isUnlimited ? 'نامحدود' : `${percentageUsed.toFixed(0)}٪ استفاده شده`}
          </span>
          <span className="text-gray-500 font-vazir">
            {usedGB.toFixed(1)} از {isUnlimited ? '∞' : quotaGB.toFixed(0)} GB
          </span>
        </div>
        <div className="w-full bg-white/5 rounded-full h-2.5">
          <div
            className={`${barColor} h-2.5 rounded-full transition-all duration-700`}
            style={{ width: isUnlimited ? '100%' : `${Math.min(percentageUsed, 100)}%` }}
          />
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white/[0.04] rounded-xl p-3 border border-white/[0.06]">
          <p className="text-xs text-gray-500 font-vazir mb-1">استفاده شده</p>
          <p className="text-lg font-black text-white font-iransans">{usedGB.toFixed(1)} <span className="text-xs text-gray-500 font-normal">GB</span></p>
        </div>
        <div className="bg-white/[0.04] rounded-xl p-3 border border-white/[0.06]">
          <p className="text-xs text-gray-500 font-vazir mb-1">{isUnlimited ? 'سهمیه' : 'باقی‌مانده'}</p>
          <p className="text-lg font-black text-white font-iransans">
            {isUnlimited ? '∞' : `${remainingGB.toFixed(1)}`} <span className="text-xs text-gray-500 font-normal">{isUnlimited ? '' : 'GB'}</span>
          </p>
        </div>
      </div>

      {/* Upgrade if near quota */}
      {!isUnlimited && percentageUsed >= 80 && (
        <a
          href="/dashboard/pricing"
          className="block w-full text-center py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-sm font-bold font-iransans hover:from-amber-400 hover:to-orange-400 transition-all"
        >
          ارتقای پلن اشتراک
        </a>
      )}

      <p className="text-xs text-gray-600 font-vazir text-center">
        آخرین به‌روزرسانی: {new Date().toLocaleTimeString('fa-IR')}
      </p>
    </div>
  );
}
