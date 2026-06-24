'use client';

import type { ModerationStats } from './ModerationDashboard';

interface Props {
  stats: ModerationStats;
}

/**
 * ModerationStatsBar
 *
 * Displays a summary of moderation statistics at the top of the admin panel.
 * Requirements: 21.1, 21.8
 */
export default function ModerationStatsBar({ stats }: Props) {
  const items = [
    {
      label: 'در انتظار بررسی',
      value: stats.pending,
      color: 'text-amber-400',
      icon: (
        <svg className="w-5 h-5 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      label: 'پنهان‌شده خودکار',
      value: stats.autoHidden,
      color: 'text-orange-400',
      icon: (
        <svg className="w-5 h-5 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
        </svg>
      ),
    },
    {
      label: 'درخواست تجدیدنظر',
      value: stats.appealed,
      color: 'text-sky-400',
      icon: (
        <svg className="w-5 h-5 text-sky-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
        </svg>
      ),
    },
    {
      label: 'حذف‌شده (۲۴ ساعت)',
      value: stats.removedLast24h,
      color: 'text-red-400',
      icon: (
        <svg className="w-5 h-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      ),
    },
    {
      label: 'تأیید‌شده (۲۴ ساعت)',
      value: stats.approvedLast24h,
      color: 'text-emerald-400',
      icon: (
        <svg className="w-5 h-5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
      {items.map((item) => (
        <div
          key={item.label}
          className="glass-card rounded-xl p-4 flex items-center gap-3"
        >
          <div className="flex-shrink-0">{item.icon}</div>
          <div>
            <p className={`text-2xl font-black font-iransans ${item.color}`}>{item.value.toLocaleString('fa-IR')}</p>
            <p className="text-xs text-gray-400 mt-0.5 font-vazir">{item.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
