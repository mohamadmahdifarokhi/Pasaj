'use client';

import Link from 'next/link';

import { LogoMark } from '../Logo';

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="relative bg-[#08080f] border-t border-white/[0.06] overflow-hidden" dir="rtl">
      {/* Top rainbow hairline */}
      <div className="h-1 w-full bg-insta-gradient-tr" />
      {/* decorative glow */}
      <div className="pointer-events-none absolute -top-20 start-1/4 w-96 h-96 rounded-full bg-purple-700/10 blur-3xl" />

      {/* Main footer grid */}
      <div className="relative max-w-screen-xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-2 sm:grid-cols-4 gap-8">

        {/* Brand column */}
        <div className="col-span-2 sm:col-span-1">
          <Link href="/" className="flex items-center gap-2.5 mb-4 group">
            <div className="w-9 h-9 group-hover:scale-110 group-hover:rotate-3 transition-all">
              <LogoMark size={36} className="w-full h-full" />
            </div>
            <span className="font-black text-xl font-iransans text-gradient-insta">پاساژ</span>
          </Link>
          <p className="text-gray-400 text-xs font-vazir leading-relaxed mb-4">
            بازار آنلاین محتوا و محصول برای فروشگاه‌های اینستاگرامی ایرانی
          </p>
          {/* Social icons */}
          <div className="flex items-center gap-3">
            <a href="https://instagram.com/pasaj_ir" target="_blank" rel="noopener noreferrer"
              className="w-9 h-9 rounded-xl bg-insta-gradient flex items-center justify-center text-white hover:scale-110 transition-transform shadow-lg">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
              </svg>
            </a>
            <a href="https://t.me/pasaj_ir" target="_blank" rel="noopener noreferrer"
              className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center text-white hover:scale-110 transition-transform shadow-lg">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
              </svg>
            </a>
          </div>
        </div>

        {/* Platform links */}
        <div>
          <h3 className="text-sm font-bold font-iransans mb-4 text-gradient-candy">پلتفرم</h3>
          <ul className="space-y-2.5">
            {[
              { label: 'کشف فروشگاه‌ها', href: '/' },
              { label: 'ایجاد فروشگاه', href: '/register' },
              { label: 'ورود به حساب', href: '/login' },
              { label: 'داشبورد', href: '/dashboard' },
              { label: 'قیمت‌گذاری', href: '/pricing' },
            ].map(l => (
              <li key={l.href}>
                <Link href={l.href} className="text-gray-400 hover:text-pink-400 text-xs font-vazir transition-colors">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Support links */}
        <div>
          <h3 className="text-sm font-bold font-iransans mb-4 text-gradient-aurora">پشتیبانی</h3>
          <ul className="space-y-2.5">
            {[
              { label: 'راهنمای شروع', href: '/help' },
              { label: 'سوالات متداول', href: '/help#faq' },
              { label: 'تماس با ما', href: '/contact' },
              { label: 'گزارش مشکل', href: '/support' },
              { label: 'وضعیت سرویس', href: '/status' },
            ].map(l => (
              <li key={l.href}>
                <Link href={l.href} className="text-gray-400 hover:text-cyan-400 text-xs font-vazir transition-colors">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Legal links */}
        <div>
          <h3 className="text-sm font-bold font-iransans mb-4 bg-gradient-to-r from-amber-400 to-orange-500 bg-clip-text text-transparent">قوانین</h3>
          <ul className="space-y-2.5">
            {[
              { label: 'حریم خصوصی', href: '/privacy' },
              { label: 'شرایط استفاده', href: '/terms' },
              { label: 'قوانین محتوا', href: '/content-policy' },
              { label: 'کوکی‌ها', href: '/cookies' },
            ].map(l => (
              <li key={l.href}>
                <Link href={l.href} className="text-gray-400 hover:text-amber-400 text-xs font-vazir transition-colors">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>

          {/* App badges */}
          <div className="mt-5 space-y-2">
            <div className="flex items-center gap-2 px-3 py-2 bg-white/5 rounded-xl border border-white/[0.06] cursor-pointer hover:bg-white/10 transition-colors">
              <svg className="w-5 h-5 text-gray-400" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.7 9.05 7.4c1.42.07 2.41.74 3.24.8 1.23-.24 2.41-.93 3.72-.84 1.58.13 2.77.72 3.54 1.84-3.25 1.95-2.73 5.9.5 7.08-.57 1.5-1.32 2.99-3 4zm-3.22-17.6c.06 2.3-1.67 4.22-3.9 4.4-.27-2.18 1.67-4.28 3.9-4.4z" />
              </svg>
              <div>
                <p className="text-[9px] text-gray-500 font-vazir leading-none">دانلود از</p>
                <p className="text-xs text-white font-bold font-iransans leading-tight">App Store</p>
              </div>
            </div>
            <div className="flex items-center gap-2 px-3 py-2 bg-white/5 rounded-xl border border-white/[0.06] cursor-pointer hover:bg-white/10 transition-colors">
              <svg className="w-5 h-5 text-gray-400" viewBox="0 0 24 24" fill="currentColor">
                <path d="M3.18 23.76c.3.17.64.24.99.2l12.6-12.6-3.18-3.18L3.18 23.76zm16.4-10.2L16.7 12l2.88-2.88-2.88-2.88-2.88 2.88-3.18-3.18L22.82 1.8c.3-.17.64-.24.99-.2.35.04.67.2.9.46.23.26.35.6.33.95L20.58 13.56zm-16.4-9.32L13.59 14.64l-3.18 3.18L.78 5.22c-.23-.26-.35-.6-.33-.95.02-.35.14-.68.37-.94.23-.26.55-.42.9-.46.35-.04.69.03.99.2l.47.27z" />
              </svg>
              <div>
                <p className="text-[9px] text-gray-500 font-vazir leading-none">دانلود از</p>
                <p className="text-xs text-white font-bold font-iransans leading-tight">Google Play</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-white/[0.05] px-4 sm:px-6 py-4">
        <div className="max-w-screen-xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2" dir="rtl">
          <p className="text-gray-600 text-xs font-vazir">
            © {year} پاساژ — تمامی حقوق محفوظ است
          </p>
          <div className="flex items-center gap-4">
            <span className="text-gray-700 text-xs font-vazir">ساخته شده با ❤️ در ایران</span>
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-gray-600 text-[10px] font-vazir">سرویس فعال</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
