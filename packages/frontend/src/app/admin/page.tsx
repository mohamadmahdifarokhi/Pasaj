import type { Metadata } from 'next';

import AdminDashboardCards from '../../components/admin/AdminDashboardCards';

export const metadata: Metadata = {
  title: 'داشبورد مدیریت | پاساژ',
};

/**
 * Admin Dashboard Page
 *
 * Overview of platform moderation tools — dark, colorful Instagram-inspired theme.
 * Only links to routes that actually exist.
 */

const CARDS = [
  {
    href: '/admin/instagram-verify',
    title: 'تایید اینستاگرام',
    subtitle: 'بررسی و تایید دستی DM‌ها',
    desc: 'تایید دستی درخواست‌های اتصال اینستاگرام کاربران از طریق بررسی DM ارسالی.',
    cta: 'مشاهده درخواست‌ها ←',
    gradient: 'from-pink-500 via-fuchsia-500 to-purple-600',
    glow: 'group-hover:shadow-glow-pink',
    icon: (
      <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
      </svg>
    ),
  },
  {
    href: '/admin/moderation',
    title: 'مدیریت محتوا',
    subtitle: 'بررسی محتوای گزارش‌شده',
    desc: 'بررسی و مدیریت محتوایی که توسط کاربران گزارش شده است. تأیید یا حذف محتوا و رسیدگی به درخواست‌های تجدیدنظر.',
    cta: 'مشاهده محتوای گزارش‌شده ←',
    gradient: 'from-red-500 via-rose-500 to-orange-500',
    glow: 'group-hover:shadow-glow-orange',
    icon: (
      <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    ),
  },
  {
    href: '/admin/pricing',
    title: 'قیمت‌گذاری',
    subtitle: 'تنظیم هزینه‌های اینتگریشن',
    desc: 'تعریف تیرهای قیمت‌گذاری برای آپلود از طریق اینتگریشن بر اساس حجم فایل.',
    cta: 'مدیریت قیمت‌گذاری ←',
    gradient: 'from-amber-400 via-orange-500 to-yellow-500',
    glow: 'group-hover:shadow-glow-orange',
    icon: (
      <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
];

export default function AdminDashboardPage() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-8" dir="rtl">
      <div className="mb-8">
        <h1 className="text-3xl font-black font-iransans text-gradient-insta">داشبورد مدیریت</h1>
        <p className="mt-2 text-gray-400 font-vazir">مدیریت محتوا و بررسی گزارش‌های کاربران</p>
      </div>

      <AdminDashboardCards cards={CARDS} />
    </div>
  );
}
