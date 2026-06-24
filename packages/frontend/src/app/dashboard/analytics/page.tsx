'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import AnalyticsDashboard from '../../../components/AnalyticsDashboard';

export default function AnalyticsPage() {
  const router = useRouter();
  const [userId, setUserId] = useState('');

  useEffect(() => {
    if (!sessionStorage.getItem('loggedIn')) {
      router.push('/login');
      return;
    }
    const id = sessionStorage.getItem('userId') ?? '';
    setUserId(id);
  }, [router]);

  return (
    <div className="mx-auto max-w-7xl">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 font-vazir mb-2">
        <a href="/dashboard" className="hover:text-pink-400 transition-colors">داشبورد</a>
        <span>›</span>
        <span className="text-gray-300">آمار و گزارش‌ها</span>
      </nav>

      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-black font-iransans text-gradient-candy">آمار و گزارش‌ها</h1>
        <p className="mt-1 text-gray-400 font-vazir text-sm">
          عملکرد فروشگاه و محتوای خود را دنبال کنید
        </p>
      </div>

      <div className="glass-card rounded-2xl p-6">
        <AnalyticsDashboard userId={userId} />
      </div>
    </div>
  );
}
