'use client';

import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

import { Aurora } from '../../components/ui';
import BrandLoader from '../../components/BrandLoader';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

const NAV_LINKS = [
  { href: '/admin', label: 'داشبورد', exact: true },
  { href: '/admin/marketing', label: 'بازاریابی' },
  { href: '/admin/instagram-verify', label: 'تایید اینستاگرام' },
  { href: '/admin/moderation', label: 'مدیریت محتوا' },
  { href: '/admin/pricing', label: 'قیمت‌گذاری' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);
  const [adminName, setAdminName] = useState('ادمین');

  const isLoginRoute = pathname === '/admin/login';

  useEffect(() => {
    if (isLoginRoute) {
      setChecking(false);
      return;
    }
    checkAdminAccess();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoginRoute]);

  const checkAdminAccess = async () => {
    const isAdminSession = sessionStorage.getItem('isAdmin') === '1';
    const loggedIn = sessionStorage.getItem('loggedIn') === '1';

    if (!loggedIn) {
      router.replace('/admin/login');
      return;
    }

    if (isAdminSession) {
      const user = JSON.parse(sessionStorage.getItem('user') || '{}');
      setAdminName(user.profile?.displayName || user.username || 'ادمین');
      setChecking(false);
      return;
    }

    try {
      const res = await fetch(`${API}/auth/me`, { credentials: 'include' });
      if (!res.ok) {
        router.replace('/admin/login');
        return;
      }
      const user = await res.json();
      if (!user.isAdmin) {
        router.replace('/dashboard');
        return;
      }
      sessionStorage.setItem('isAdmin', '1');
      sessionStorage.setItem('user', JSON.stringify(user));
      setAdminName(user.profile?.displayName || user.username || 'ادمین');
      setChecking(false);
    } catch {
      router.replace('/admin/login');
    }
  };

  const handleLogout = async () => {
    try {
      await fetch(`${API}/auth/logout`, { method: 'POST', credentials: 'include' });
    } catch {}
    sessionStorage.clear();
    router.push('/admin/login');
  };

  if (isLoginRoute) {
    return <>{children}</>;
  }

  if (checking) {
    return (
      <div className="min-h-screen bg-[#0a0a12]">
        <BrandLoader label="در حال بررسی دسترسی..." />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#0a0a12] text-white flex flex-col" dir="rtl">
      {/* Aurora backdrop */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <Aurora />
      </div>

      {/* Top navigation bar */}
      <header className="sticky top-0 z-30 bg-[#08080f]/90 backdrop-blur-xl border-b border-white/[0.07]">
        <div className="h-0.5 w-full bg-insta-gradient-tr" />
        <div className="flex items-center justify-between px-4 sm:px-6 h-14">
          {/* Brand */}
          <Link href="/admin" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-insta-gradient-tr flex items-center justify-center shadow-glow-pink">
              <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 3c1.93 0 3.5 1.57 3.5 3.5S13.93 13 12 13s-3.5-1.57-3.5-3.5S10.07 6 12 6zm7 13H5v-.23c0-.62.28-1.2.76-1.58C7.47 15.82 9.64 15 12 15s4.53.82 6.24 2.19c.48.38.76.97.76 1.58V19z" />
              </svg>
            </div>
            <span className="font-black text-sm font-iransans text-gradient-insta">پنل مدیریت</span>
          </Link>

          {/* Nav links */}
          <nav className="hidden sm:flex items-center gap-1" aria-label="ناوبری مدیریت">
            {NAV_LINKS.map(link => {
              const isActive = link.exact
                ? pathname === link.href
                : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-3 py-1.5 rounded-lg text-xs font-vazir transition-all ${
                    isActive
                      ? 'bg-insta-gradient-tr text-white font-bold shadow-md'
                      : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* User + logout */}
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center text-white text-xs font-bold">
                {adminName[0]}
              </div>
              <span className="text-white text-xs font-iransans">{adminName}</span>
            </div>
            <button
              onClick={handleLogout}
              className="text-gray-500 hover:text-red-400 transition-colors p-1.5"
              title="خروج"
              aria-label="خروج"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile nav links */}
        <nav className="sm:hidden flex items-center gap-1 px-4 pb-2 overflow-x-auto" aria-label="ناوبری مدیریت">
          {NAV_LINKS.map(link => {
            const isActive = link.exact
              ? pathname === link.href
              : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-vazir transition-all ${
                  isActive
                    ? 'bg-insta-gradient-tr text-white font-bold'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Main content */}
      <main className="relative z-10 flex-1 min-w-0">
        {children}
      </main>
    </div>
  );
}
