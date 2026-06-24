'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import BrandingCustomizer from '../../../components/BrandingCustomizer';

export default function BrandingPage() {
  const router = useRouter();

  useEffect(() => {
    if (!sessionStorage.getItem('loggedIn')) {
      router.push('/login');
    }
  }, [router]);

  return (
    <div className="mx-auto max-w-7xl">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 font-vazir mb-6">
        <a href="/dashboard" className="hover:text-pink-400 transition-colors">داشبورد</a>
        <span>›</span>
        <span className="text-gray-300">سفارشی‌سازی برند</span>
      </nav>

      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-black font-iransans text-gradient-candy">سفارشی‌سازی برند</h1>
        <p className="mt-1 text-gray-400 font-vazir text-sm">
          لوگو، رنگ‌ها و ظاهر فروشگاه خود را شخصی‌سازی کنید
        </p>
      </div>

      <div className="glass-card rounded-2xl p-6">
        <BrandingCustomizer />
      </div>
    </div>
  );
}
