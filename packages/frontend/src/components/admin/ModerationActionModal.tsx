'use client';

import { useState } from 'react';

import type { ModerationRecord } from './ModerationDashboard';

interface Props {
  record: ModerationRecord;
  actionType: 'approve' | 'remove' | 'resolve-appeal';
  onComplete: () => void;
  onClose: () => void;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

/**
 * ModerationActionModal
 *
 * Modal dialog for performing moderation actions (approve, remove, resolve appeal).
 * Requirements: 21.2, 21.4, 21.5
 */
export default function ModerationActionModal({ record, actionType, onComplete, onClose }: Props) {
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [appealApproved, setAppealApproved] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getCsrfToken = (): string => {
    if (typeof document === 'undefined') return '';
    const match = document.cookie.match(/csrf_token=([^;]+)/);
    return match ? match[1] : '';
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);

    try {
      const csrfToken = getCsrfToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-csrf-token': csrfToken,
      };

      let url: string;
      let body: Record<string, unknown>;

      if (actionType === 'resolve-appeal') {
        if (appealApproved === null) {
          setError('لطفاً تصمیم خود را انتخاب کنید');
          setLoading(false);
          return;
        }
        url = `${API_BASE}/moderation/admin/${record._id}/resolve-appeal`;
        body = { approved: appealApproved, notes: notes.trim() || undefined };
      } else {
        if (actionType === 'remove' && !reason.trim()) {
          setError('دلیل حذف الزامی است');
          setLoading(false);
          return;
        }
        url = `${API_BASE}/moderation/admin/${record._id}/action`;
        body = {
          action: actionType,
          reason: reason.trim() || undefined,
          notes: notes.trim() || undefined,
        };
      }

      const res = await fetch(url, {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.message || 'خطا در انجام عملیات');
        return;
      }

      onComplete();
    } catch {
      setError('خطا در اتصال به سرور');
    } finally {
      setLoading(false);
    }
  };

  const titles: Record<string, string> = {
    approve: 'تأیید محتوا',
    remove: 'حذف محتوا',
    'resolve-appeal': 'بررسی درخواست تجدیدنظر',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal */}
      <div className="relative glass-card rounded-2xl shadow-2xl w-full max-w-lg" dir="rtl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-white/[0.08]">
          <h2 className="text-lg font-bold font-iransans text-gradient-candy">{titles[actionType]}</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors"
            aria-label="بستن"
          >
            <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* Content Preview */}
          <div className="bg-white/[0.04] border border-white/[0.06] rounded-xl p-4">
            <p className="text-sm font-medium text-gray-400 mb-1 font-vazir">محتوا:</p>
            <p className="text-white font-bold font-iransans">
              {record.contentId?.title || 'محتوای حذف‌شده'}
            </p>
            <p className="text-xs text-gray-500 mt-1 font-vazir">
              صاحب: {record.contentOwnerId?.username || '—'} •{' '}
              {record.flagCount.toLocaleString('fa-IR')} گزارش
            </p>
          </div>

          {/* Appeal Text (for resolve-appeal) */}
          {actionType === 'resolve-appeal' && record.appealText && (
            <div className="bg-sky-500/10 border border-sky-500/20 rounded-xl p-4">
              <p className="text-sm font-medium text-sky-300 mb-1 font-vazir">متن تجدیدنظر:</p>
              <p className="text-sky-100 text-sm font-vazir">{record.appealText}</p>
            </div>
          )}

          {/* Removal Reason (for remove action) */}
          {actionType === 'remove' && (
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5 font-vazir">
                دلیل حذف <span className="text-red-400">*</span>
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder="دلیل حذف محتوا را وارد کنید..."
                className="w-full bg-white/[0.04] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 font-vazir focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-transparent resize-none"
              />
            </div>
          )}

          {/* Appeal Decision (for resolve-appeal) */}
          {actionType === 'resolve-appeal' && (
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2 font-vazir">
                تصمیم <span className="text-red-400">*</span>
              </label>
              <div className="flex gap-3">
                <button
                  onClick={() => setAppealApproved(true)}
                  className={`flex-1 py-2.5 rounded-lg text-sm font-vazir border-2 transition-colors ${
                    appealApproved === true
                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/10 text-gray-400 hover:border-emerald-500/40'
                  }`}
                >
                  تأیید تجدیدنظر (بازگرداندن محتوا)
                </button>
                <button
                  onClick={() => setAppealApproved(false)}
                  className={`flex-1 py-2.5 rounded-lg text-sm font-vazir border-2 transition-colors ${
                    appealApproved === false
                      ? 'border-red-500 bg-red-500/15 text-red-300'
                      : 'border-white/10 text-gray-400 hover:border-red-500/40'
                  }`}
                >
                  رد تجدیدنظر (حفظ حذف)
                </button>
              </div>
            </div>
          )}

          {/* Notes (optional for all actions) */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5 font-vazir">
              یادداشت داخلی (اختیاری)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="یادداشت برای ثبت در لاگ..."
              className="w-full bg-white/[0.04] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 font-vazir focus:outline-none focus:ring-2 focus:ring-pink-500/50 focus:border-transparent resize-none"
            />
          </div>

          {/* Error */}
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3">
              <p className="text-red-300 text-sm font-vazir">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 border-t border-white/[0.08]">
          <button
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-gray-300 hover:bg-white/10 rounded-lg transition-colors disabled:opacity-50 font-vazir"
          >
            انصراف
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className={`px-5 py-2 text-sm font-vazir text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
              actionType === 'remove'
                ? 'bg-red-600 hover:bg-red-500'
                : actionType === 'approve'
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-sky-600 hover:bg-sky-500'
            }`}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                در حال پردازش...
              </span>
            ) : actionType === 'remove' ? (
              'حذف محتوا'
            ) : actionType === 'approve' ? (
              'تأیید محتوا'
            ) : (
              'ثبت تصمیم'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
