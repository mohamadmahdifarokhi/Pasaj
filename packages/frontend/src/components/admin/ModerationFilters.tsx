'use client';

import type { ModerationStatus } from './ModerationDashboard';

interface Props {
  currentStatus: ModerationStatus | '';
  onStatusChange: (status: ModerationStatus | '') => void;
  total: number;
}

const STATUS_OPTIONS: { value: ModerationStatus | ''; label: string }[] = [
  { value: 'pending', label: 'در انتظار بررسی' },
  { value: 'appealed', label: 'تجدیدنظر' },
  { value: 'removed', label: 'حذف‌شده' },
  { value: 'approved', label: 'تأیید‌شده' },
  { value: '', label: 'همه' },
];

/**
 * ModerationFilters
 *
 * Filter bar for the moderation table.
 */
export default function ModerationFilters({ currentStatus, onStatusChange, total }: Props) {
  return (
    <div className="glass-card rounded-xl p-4 mb-6 flex flex-wrap items-center gap-3">
      <span className="text-sm font-bold text-gray-300 ms-2 font-vazir">فیلتر وضعیت:</span>
      {STATUS_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onStatusChange(opt.value)}
          className={`px-4 py-1.5 rounded-full text-sm font-vazir transition-all ${
            currentStatus === opt.value
              ? 'bg-insta-gradient-tr text-white font-bold shadow-md'
              : 'bg-white/5 text-gray-300 hover:bg-white/10'
          }`}
        >
          {opt.label}
        </button>
      ))}
      <span className="me-auto text-sm text-gray-500 font-vazir">{total.toLocaleString('fa-IR')} مورد یافت شد</span>
    </div>
  );
}
