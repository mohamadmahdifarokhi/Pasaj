import Link from 'next/link';

import { LogoMark } from '../../components/Logo';

/**
 * Custom 404 page for storefront not found
 * Requirements: 6.1 - Handle non-existent storefront URLs gracefully
 *
 * Uses the colorful dark Pasaj shell (bg-[#0a0a12] + ambient glow +
 * gradient text) for visual consistency with the rest of the app.
 */
export default function StorefrontNotFound() {
  return (
    <main className="relative min-h-screen flex items-center justify-center bg-[#0a0a12] overflow-x-hidden px-4" dir="rtl">
      {/* Flat dark background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-0 bg-[#0a0a12]" />

      <div className="relative z-10 text-center max-w-md">
        {/* Brand mark */}
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 rounded-2xl shadow-lg shadow-fuchsia-900/30">
            <LogoMark size={64} className="w-full h-full" />
          </div>
        </div>

        <h1 className="text-6xl sm:text-7xl font-black font-iransans text-gradient-insta mb-3">۴۰۴</h1>
        <h2 className="text-xl sm:text-2xl font-bold font-iransans text-white mb-3">
          فروشگاه یافت نشد
        </h2>
        <p className="text-gray-400 font-vazir text-sm leading-relaxed mb-8">
          متأسفانه فروشگاه مورد نظر شما یافت نشد. لطفاً آدرس را بررسی کنید یا به
          صفحه اصلی بازگردید.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 btn-insta text-white px-6 py-3 rounded-xl font-vazir font-bold shadow-lg shadow-pink-500/30"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
          بازگشت به صفحه اصلی
        </Link>
      </div>
    </main>
  );
}
