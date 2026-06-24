/**
 * Storage Quota Widget Tests
 *
 * Tests for the storage quota display component
 *
 * Requirements:
 * - 13.9: Display storage usage as percentage of quota
 * - 13.10: Display quota usage warnings at 80% threshold
 */

import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import React from 'react';

import '@testing-library/jest-dom';
import StorageQuotaWidget from './StorageQuotaWidget';

// Mock fetch
global.fetch = jest.fn();

describe('StorageQuotaWidget', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const mockStorageStats = {
    usedBytes: 5368709120,
    quotaBytes: 10737418240,
    usedGB: 5.0,
    quotaGB: 10.0,
    percentageUsed: 50.0,
    isUnlimited: false,
    remainingBytes: 5368709120,
    remainingGB: 5.0,
    formatted: {
      used: '5 GB',
      quota: '10 GB',
      remaining: '5 GB',
    },
  };

  const mockQuotaWarning = {
    isNearQuota: false,
    percentageUsed: 50.0,
    threshold: 80,
    message: 'You have used 50.0% of your storage quota.',
  };

  it('should display loading state initially', () => {
    (global.fetch as jest.Mock).mockImplementation(() => new Promise(() => {}));

    render(<StorageQuotaWidget />);

    // Check for loading skeleton
    const skeletons = document.querySelectorAll('.animate-pulse');
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it('should display storage stats correctly - Requirement 13.9', async () => {
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockStorageStats,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockQuotaWarning,
      });

    render(<StorageQuotaWidget />);

    await waitFor(() => {
      expect(screen.getByText(/50\.0٪ استفاده شده/)).toBeInTheDocument();
    });

    expect(screen.getByText(/5 GB از 10 GB/)).toBeInTheDocument();
  });

  it('should display warning when near quota - Requirement 13.10', async () => {
    const nearQuotaStats = {
      ...mockStorageStats,
      usedGB: 8.5,
      percentageUsed: 85.0,
      remainingGB: 1.5,
      formatted: {
        used: '8.5 GB',
        quota: '10 GB',
        remaining: '1.5 GB',
      },
    };

    const nearQuotaWarning = {
      isNearQuota: true,
      percentageUsed: 85.0,
      threshold: 80,
      message: 'Warning: You have used 85.0% of your storage quota. Consider upgrading your plan or deleting unused content.',
    };

    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => nearQuotaStats,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => nearQuotaWarning,
      });

    render(<StorageQuotaWidget />);

    await waitFor(() => {
      expect(screen.getByText(/توجه: فضای ذخیره‌سازی در حال پر شدن است/)).toBeInTheDocument();
    });

    expect(screen.getByText(/85\.0٪ استفاده شده/)).toBeInTheDocument();
  });

  it('should display critical warning when above 90%', async () => {
    const criticalStats = {
      ...mockStorageStats,
      usedGB: 9.5,
      percentageUsed: 95.0,
      remainingGB: 0.5,
      formatted: {
        used: '9.5 GB',
        quota: '10 GB',
        remaining: '0.5 GB',
      },
    };

    const criticalWarning = {
      isNearQuota: true,
      percentageUsed: 95.0,
      threshold: 80,
      message: 'Warning: You have used 95.0% of your storage quota. Consider upgrading your plan or deleting unused content.',
    };

    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => criticalStats,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => criticalWarning,
      });

    render(<StorageQuotaWidget />);

    await waitFor(() => {
      expect(screen.getByText(/هشدار: فضای ذخیره‌سازی تقریباً پر شده است!/)).toBeInTheDocument();
    });

    expect(screen.getByText(/95\.0٪ استفاده شده/)).toBeInTheDocument();
  });

  it('should display unlimited storage correctly', async () => {
    const unlimitedStats = {
      ...mockStorageStats,
      quotaBytes: -1,
      quotaGB: -1,
      isUnlimited: true,
      remainingBytes: -1,
      remainingGB: -1,
      percentageUsed: 0,
      formatted: {
        used: '5 GB',
        quota: 'Unlimited',
        remaining: 'Unlimited',
      },
    };

    const unlimitedWarning = {
      isNearQuota: false,
      percentageUsed: 0,
      threshold: 80,
      message: 'You have unlimited storage.',
    };

    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => unlimitedStats,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => unlimitedWarning,
      });

    render(<StorageQuotaWidget />);

    await waitFor(() => {
      // Check for "سهمیه" label which appears for unlimited storage
      expect(screen.getByText(/سهمیه/)).toBeInTheDocument();
    });

    expect(screen.getByText(/5\.00 GB/)).toBeInTheDocument();
  });

  it('should handle fetch errors gracefully', async () => {
    (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

    render(<StorageQuotaWidget />);

    await waitFor(() => {
      expect(screen.getByText(/خطا در بارگذاری/)).toBeInTheDocument();
    });

    expect(screen.getByText(/تلاش مجدد/)).toBeInTheDocument();
  });

  it('should refresh data when refresh button is clicked', async () => {
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockStorageStats,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockQuotaWarning,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...mockStorageStats, usedGB: 6.0, percentageUsed: 60.0 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...mockQuotaWarning, percentageUsed: 60.0 }),
      });

    render(<StorageQuotaWidget />);

    await waitFor(() => {
      expect(screen.getByText(/50\.0٪ استفاده شده/)).toBeInTheDocument();
    });

    const refreshButton = screen.getByTitle('به‌روزرسانی');
    fireEvent.click(refreshButton);

    await waitFor(() => {
      expect(screen.getByText(/60\.0٪ استفاده شده/)).toBeInTheDocument();
    });
  });

  it('should show upgrade button when near quota', async () => {
    const nearQuotaStats = {
      ...mockStorageStats,
      usedGB: 8.5,
      percentageUsed: 85.0,
      remainingGB: 1.5,
      formatted: {
        used: '8.5 GB',
        quota: '10 GB',
        remaining: '1.5 GB',
      },
    };

    const nearQuotaWarning = {
      isNearQuota: true,
      percentageUsed: 85.0,
      threshold: 80,
      message: 'Warning: You have used 85.0% of your storage quota.',
    };

    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => nearQuotaStats,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => nearQuotaWarning,
      });

    render(<StorageQuotaWidget />);

    await waitFor(() => {
      expect(screen.getByText(/توجه: فضای ذخیره‌سازی در حال پر شدن است/)).toBeInTheDocument();
    });

    expect(screen.getByText(/ارتقای پلن اشتراک/)).toBeInTheDocument();
  });

  it('should not show upgrade button for unlimited storage', async () => {
    const unlimitedStats = {
      ...mockStorageStats,
      isUnlimited: true,
      quotaGB: -1,
      percentageUsed: 0,
      formatted: {
        used: '5 GB',
        quota: 'Unlimited',
        remaining: 'Unlimited',
      },
    };

    const unlimitedWarning = {
      isNearQuota: false,
      percentageUsed: 0,
      threshold: 80,
      message: 'You have unlimited storage.',
    };

    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => unlimitedStats,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => unlimitedWarning,
      });

    render(<StorageQuotaWidget />);

    await waitFor(() => {
      expect(screen.getByText(/فضای ذخیره‌سازی/)).toBeInTheDocument();
    });

    expect(screen.queryByText(/ارتقای پلن اشتراک/)).not.toBeInTheDocument();
  });
});
