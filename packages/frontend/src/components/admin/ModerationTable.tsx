'use client';

import type { ModerationRecord } from './ModerationDashboard';
import BrandLoader from '../BrandLoader';

interface Props {
  records: ModerationRecord[];
  loading: boolean;
  onAction: (record: ModerationRecord, type: 'approve' | 'remove' | 'resolve-appeal') => void;
}

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  pending: { label: 'در انتظار', className: 'bg-amber-500/20 text-amber-400' },
  approved: { label: 'تأیید‌شده', className: 'bg-emerald-500/20 text-emerald-400' },
  removed: { label: 'حذف‌شده', className: 'bg-red-500/20 text-red-400' },
  appealed: { label: 'تجدیدنظر', className: 'bg-sky-500/20 text-sky-400' },
};

/**
 * ModerationTable
 *
 * Displays a list of flagged content items with moderation actions.
 * Requirements: 21.1, 21.2
 */
export default function ModerationTable({ records, loading, onAction }: Props) {
  if (loading) {
    return (
      <div className="glass-card rounded-xl overflow-hidden">
        <BrandLoader label="در حال بارگذاری..." fullscreen={false} size={44} />
      </div>
    );
  }

  if (records.length === 0) {
    return (
      <div className="glass-card rounded-xl overflow-hidden">
        <div className="p-12 text-center">
          <svg
            className="w-12 h-12 text-gray-600 mx-auto mb-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <p className="text-gray-300 font-bold font-vazir">موردی برای نمایش وجود ندارد</p>
          <p className="text-gray-500 text-sm mt-1 font-vazir">همه محتواها بررسی شده‌اند</p>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-white/5 border-b border-white/10">
              <th className="text-right px-4 py-3 font-bold text-gray-300 font-vazir">محتوا</th>
              <th className="text-right px-4 py-3 font-bold text-gray-300 font-vazir">صاحب محتوا</th>
              <th className="text-right px-4 py-3 font-bold text-gray-300 font-vazir">تعداد گزارش</th>
              <th className="text-right px-4 py-3 font-bold text-gray-300 font-vazir">وضعیت</th>
              <th className="text-right px-4 py-3 font-bold text-gray-300 font-vazir">تاریخ</th>
              <th className="text-right px-4 py-3 font-bold text-gray-300 font-vazir">عملیات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {records.map((record) => {
              const statusInfo = STATUS_LABELS[record.status] || {
                label: record.status,
                className: 'bg-gray-500/20 text-gray-400',
              };

              return (
                <tr key={record._id} className="hover:bg-white/[0.03] transition-colors">
                  {/* Content Info */}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {record.contentId?.media?.thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={record.contentId.media.thumbnail}
                          alt={record.contentId.title}
                          className="w-12 h-12 object-cover rounded-lg flex-shrink-0 bg-white/5"
                        />
                      ) : (
                        <div className="w-12 h-12 bg-white/5 rounded-lg flex items-center justify-center flex-shrink-0">
                          <svg
                            className="w-5 h-5 text-gray-500"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                            />
                          </svg>
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-white truncate max-w-[200px] font-iransans">
                          {record.contentId?.title || 'محتوای حذف‌شده'}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5 font-vazir">
                          {record.contentId?.type === 'video' ? 'ویدیو' : 'تصویر'}
                          {record.isHidden && (
                            <span className="me-2 text-orange-400 font-medium">• پنهان</span>
                          )}
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* Owner Info */}
                  <td className="px-4 py-3">
                    <p className="font-bold text-white font-iransans">
                      {record.contentOwnerId?.profile?.displayName ||
                        record.contentOwnerId?.username ||
                        '—'}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5 font-vazir">
                      {record.contentOwnerId?.email || '—'}
                    </p>
                  </td>

                  {/* Flag Count */}
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        record.flagCount >= 3 ? 'text-red-400' : 'text-gray-300'
                      }`}
                    >
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9"
                        />
                      </svg>
                      {record.flagCount.toLocaleString('fa-IR')}
                    </span>
                  </td>

                  {/* Status */}
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-full text-xs font-vazir ${statusInfo.className}`}
                    >
                      {statusInfo.label}
                    </span>
                  </td>

                  {/* Date */}
                  <td className="px-4 py-3 text-gray-500 text-xs font-vazir">
                    {new Date(record.createdAt).toLocaleDateString('fa-IR', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </td>

                  {/* Actions */}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {record.status === 'pending' && (
                        <>
                          <button
                            onClick={() => onAction(record, 'approve')}
                            className="px-3 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 rounded-lg text-xs font-vazir transition-colors"
                          >
                            تأیید
                          </button>
                          <button
                            onClick={() => onAction(record, 'remove')}
                            className="px-3 py-1.5 bg-red-500/15 hover:bg-red-500/25 text-red-400 rounded-lg text-xs font-vazir transition-colors"
                          >
                            حذف
                          </button>
                        </>
                      )}
                      {record.status === 'appealed' && (
                        <button
                          onClick={() => onAction(record, 'resolve-appeal')}
                          className="px-3 py-1.5 bg-sky-500/15 hover:bg-sky-500/25 text-sky-400 rounded-lg text-xs font-vazir transition-colors"
                        >
                          بررسی تجدیدنظر
                        </button>
                      )}
                      {(record.status === 'approved' || record.status === 'removed') && (
                        <span className="text-xs text-gray-500 font-vazir">بررسی‌شده</span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
