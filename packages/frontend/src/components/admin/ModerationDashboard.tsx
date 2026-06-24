'use client';

import { useState, useEffect, useCallback } from 'react';

import ModerationActionModal from './ModerationActionModal';
import ModerationFilters from './ModerationFilters';
import ModerationStatsBar from './ModerationStatsBar';
import ModerationTable from './ModerationTable';

export type ModerationStatus = 'pending' | 'approved' | 'removed' | 'appealed';

export interface ModerationRecord {
  _id: string;
  contentId: {
    _id: string;
    title: string;
    type: 'video' | 'image';
    media?: { thumbnail: string };
    status: string;
    visibility: string;
  } | null;
  contentOwnerId: {
    _id: string;
    email: string;
    username: string;
    profile?: { displayName: string };
  } | null;
  status: ModerationStatus;
  flagCount: number;
  isHidden: boolean;
  removalReason?: string;
  appealText?: string;
  appealedAt?: string;
  moderatedAt?: string;
  createdAt: string;
  auditLog: Array<{
    action: string;
    performedByRole: string;
    reason?: string;
    notes?: string;
    timestamp: string;
  }>;
}

export interface ModerationStats {
  pending: number;
  appealed: number;
  removedLast24h: number;
  approvedLast24h: number;
  autoHidden: number;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

/**
 * ModerationDashboard
 *
 * Main admin interface for reviewing flagged content.
 * Requirements: 21.1, 21.2
 */
export default function ModerationDashboard() {
  const [records, setRecords] = useState<ModerationRecord[]>([]);
  const [stats, setStats] = useState<ModerationStats | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [statusFilter, setStatusFilter] = useState<ModerationStatus | ''>('pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<ModerationRecord | null>(null);
  const [actionType, setActionType] = useState<'approve' | 'remove' | 'resolve-appeal' | null>(
    null,
  );

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/moderation/admin/stats`, {
        credentials: 'include',
      });
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch {
      // Stats are non-critical; silently ignore
    }
  }, []);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (statusFilter) {
        params.set('status', statusFilter);
      }

      const res = await fetch(`${API_BASE}/moderation/admin/flagged?${params}`, {
        credentials: 'include',
      });

      if (!res.ok) {
        if (res.status === 401) {
          setError('برای دسترسی به این بخش باید وارد شوید');
        } else if (res.status === 403) {
          setError('شما دسترسی مدیریتی ندارید');
        } else {
          setError('خطا در دریافت اطلاعات');
        }
        return;
      }

      const data = await res.json();
      setRecords(data.items || []);
      setTotal(data.total || 0);
    } catch {
      setError('خطا در اتصال به سرور');
    } finally {
      setLoading(false);
    }
  }, [page, limit, statusFilter]);

  useEffect(() => {
    fetchStats();
    fetchRecords();
  }, [fetchStats, fetchRecords]);

  const handleAction = (record: ModerationRecord, type: 'approve' | 'remove' | 'resolve-appeal') => {
    setSelectedRecord(record);
    setActionType(type);
  };

  const handleActionComplete = () => {
    setSelectedRecord(null);
    setActionType(null);
    fetchStats();
    fetchRecords();
  };

  const handleFilterChange = (status: ModerationStatus | '') => {
    setStatusFilter(status);
    setPage(1);
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-8" dir="rtl">
      {/* Page Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-black font-iransans text-gradient-insta">مدیریت محتوا</h1>
        <p className="mt-1 text-gray-400 font-vazir">بررسی و مدیریت محتوای گزارش‌شده توسط کاربران</p>
      </div>

      {/* Stats Bar */}
      {stats && <ModerationStatsBar stats={stats} />}

      {/* Filters */}
      <ModerationFilters
        currentStatus={statusFilter}
        onStatusChange={handleFilterChange}
        total={total}
      />

      {/* Error State */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 mb-6">
          <div className="flex items-center gap-2">
            <svg
              className="w-5 h-5 text-red-400 flex-shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <p className="text-red-300 text-sm font-vazir">{error}</p>
          </div>
        </div>
      )}

      {/* Content Table */}
      <ModerationTable
        records={records}
        loading={loading}
        onAction={handleAction}
      />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between">
          <p className="text-sm text-gray-400 font-vazir">
            نمایش {(page - 1) * limit + 1} تا {Math.min(page * limit, total)} از {total} مورد
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1.5 text-sm border border-white/10 rounded-lg text-gray-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-white/5 transition-colors font-vazir"
            >
              قبلی
            </button>
            <span className="text-sm text-gray-300 font-vazir">
              صفحه {page} از {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="px-3 py-1.5 text-sm border border-white/10 rounded-lg text-gray-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-white/5 transition-colors font-vazir"
            >
              بعدی
            </button>
          </div>
        </div>
      )}

      {/* Action Modal */}
      {selectedRecord && actionType && (
        <ModerationActionModal
          record={selectedRecord}
          actionType={actionType}
          onComplete={handleActionComplete}
          onClose={() => {
            setSelectedRecord(null);
            setActionType(null);
          }}
        />
      )}
    </div>
  );
}
