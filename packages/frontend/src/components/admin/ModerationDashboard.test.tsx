import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import '@testing-library/jest-dom';
import ModerationDashboard from './ModerationDashboard';

/**
 * Unit tests for ModerationDashboard (Admin Moderation Interface)
 *
 * Requirements: 21.1 - Admin interface for reviewing flagged Content_Items
 */

// Mock fetch globally
const mockFetch = jest.fn();
global.fetch = mockFetch;

const mockStats = {
  pending: 5,
  appealed: 2,
  removedLast24h: 3,
  approvedLast24h: 7,
  autoHidden: 1,
};

const mockRecords = {
  items: [
    {
      _id: 'record-1',
      contentId: {
        _id: 'content-1',
        title: 'محتوای تست ۱',
        type: 'image',
        media: { thumbnail: 'https://example.com/thumb1.jpg' },
        status: 'ready',
        visibility: 'unlisted',
      },
      contentOwnerId: {
        _id: 'user-1',
        email: 'user1@example.com',
        username: 'testuser1',
        profile: { displayName: 'کاربر تست ۱' },
      },
      status: 'pending',
      flagCount: 3,
      isHidden: true,
      createdAt: '2024-01-15T10:00:00Z',
      auditLog: [
        {
          action: 'flag',
          performedByRole: 'visitor',
          reason: 'محتوای نامناسب',
          timestamp: '2024-01-15T10:00:00Z',
        },
      ],
    },
    {
      _id: 'record-2',
      contentId: {
        _id: 'content-2',
        title: 'ویدیوی تست ۲',
        type: 'video',
        media: { thumbnail: 'https://example.com/thumb2.jpg' },
        status: 'ready',
        visibility: 'public',
      },
      contentOwnerId: {
        _id: 'user-2',
        email: 'user2@example.com',
        username: 'testuser2',
        profile: { displayName: 'کاربر تست ۲' },
      },
      status: 'pending',
      flagCount: 1,
      isHidden: false,
      createdAt: '2024-01-14T08:00:00Z',
      auditLog: [],
    },
  ],
  total: 2,
  page: 1,
  limit: 20,
  hasMore: false,
};

describe('ModerationDashboard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('/admin/stats')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockStats),
        });
      }
      if (url.includes('/admin/flagged')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockRecords),
        });
      }
      return Promise.resolve({ ok: false, status: 500 });
    });
  });

  it('should render the page header', async () => {
    render(<ModerationDashboard />);
    expect(screen.getByText('مدیریت محتوا')).toBeInTheDocument();
    expect(screen.getByText('بررسی و مدیریت محتوای گزارش‌شده توسط کاربران')).toBeInTheDocument();
  });

  it('should fetch and display moderation stats', async () => {
    render(<ModerationDashboard />);

    await waitFor(() => {
      // Stats bar shows stat values - pending count is 5
      const statElements = screen.getAllByText('5');
      expect(statElements.length).toBeGreaterThanOrEqual(1);
    });
    // Stats bar shows "حذف‌شده (۲۴ ساعت)" label
    expect(screen.getByText('حذف‌شده (۲۴ ساعت)')).toBeInTheDocument();
    expect(screen.getByText('تأیید‌شده (۲۴ ساعت)')).toBeInTheDocument();
  });

  it('should fetch and display flagged content records', async () => {
    render(<ModerationDashboard />);

    await waitFor(() => {
      expect(screen.getByText('محتوای تست ۱')).toBeInTheDocument();
    });
    expect(screen.getByText('ویدیوی تست ۲')).toBeInTheDocument();
  });

  it('should display content owner information', async () => {
    render(<ModerationDashboard />);

    await waitFor(() => {
      expect(screen.getByText('کاربر تست ۱')).toBeInTheDocument();
    });
    expect(screen.getByText('user1@example.com')).toBeInTheDocument();
    expect(screen.getByText('کاربر تست ۲')).toBeInTheDocument();
  });

  it('should display flag count for each record', async () => {
    render(<ModerationDashboard />);

    await waitFor(() => {
      // The table should show flag counts - record-1 has flagCount 3
      const flagElements = screen.getAllByText('3');
      expect(flagElements.length).toBeGreaterThanOrEqual(1);
    });
  });

  it('should display approve and remove buttons for pending records', async () => {
    render(<ModerationDashboard />);

    await waitFor(() => {
      const approveButtons = screen.getAllByText('تأیید');
      expect(approveButtons.length).toBeGreaterThan(0);
    });
    const removeButtons = screen.getAllByText('حذف');
    expect(removeButtons.length).toBeGreaterThan(0);
  });

  it('should display status filter buttons', async () => {
    render(<ModerationDashboard />);

    expect(screen.getByText('در انتظار بررسی')).toBeInTheDocument();
    expect(screen.getByText('تجدیدنظر')).toBeInTheDocument();
    expect(screen.getByText('حذف‌شده')).toBeInTheDocument();
    expect(screen.getByText('تأیید‌شده')).toBeInTheDocument();
    expect(screen.getByText('همه')).toBeInTheDocument();
  });

  it('should show error message on 401 response', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('/admin/stats')) {
        return Promise.resolve({ ok: false, status: 401 });
      }
      if (url.includes('/admin/flagged')) {
        return Promise.resolve({ ok: false, status: 401 });
      }
      return Promise.resolve({ ok: false, status: 500 });
    });

    render(<ModerationDashboard />);

    await waitFor(() => {
      expect(screen.getByText('برای دسترسی به این بخش باید وارد شوید')).toBeInTheDocument();
    });
  });

  it('should show error message on 403 response', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('/admin/stats')) {
        return Promise.resolve({ ok: false, status: 403 });
      }
      if (url.includes('/admin/flagged')) {
        return Promise.resolve({ ok: false, status: 403 });
      }
      return Promise.resolve({ ok: false, status: 500 });
    });

    render(<ModerationDashboard />);

    await waitFor(() => {
      expect(screen.getByText('شما دسترسی مدیریتی ندارید')).toBeInTheDocument();
    });
  });

  it('should show empty state when no records exist', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('/admin/stats')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockStats),
        });
      }
      if (url.includes('/admin/flagged')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ items: [], total: 0, page: 1, limit: 20, hasMore: false }),
        });
      }
      return Promise.resolve({ ok: false, status: 500 });
    });

    render(<ModerationDashboard />);

    await waitFor(() => {
      expect(screen.getByText('موردی برای نمایش وجود ندارد')).toBeInTheDocument();
    });
  });

  it('should open action modal when approve button is clicked', async () => {
    render(<ModerationDashboard />);

    await waitFor(() => {
      expect(screen.getByText('محتوای تست ۱')).toBeInTheDocument();
    });

    const approveButtons = screen.getAllByText('تأیید');
    fireEvent.click(approveButtons[0]);

    await waitFor(() => {
      // Modal should show the content preview with the record info
      expect(screen.getByText('انصراف')).toBeInTheDocument();
    });
  });

  it('should open action modal when remove button is clicked', async () => {
    render(<ModerationDashboard />);

    await waitFor(() => {
      expect(screen.getByText('محتوای تست ۱')).toBeInTheDocument();
    });

    const removeButtons = screen.getAllByText('حذف');
    fireEvent.click(removeButtons[0]);

    await waitFor(() => {
      // Modal should show the removal reason field
      expect(screen.getByPlaceholderText('دلیل حذف محتوا را وارد کنید...')).toBeInTheDocument();
    });
  });

  it('should change filter when status button is clicked', async () => {
    render(<ModerationDashboard />);

    await waitFor(() => {
      expect(screen.getByText('محتوای تست ۱')).toBeInTheDocument();
    });

    // Click on "همه" (all) filter
    fireEvent.click(screen.getByText('همه'));

    // Should refetch with no status filter
    await waitFor(() => {
      const calls = mockFetch.mock.calls.filter((call: string[]) =>
        call[0].includes('/admin/flagged'),
      );
      const lastCall = calls[calls.length - 1][0];
      expect(lastCall).not.toContain('status=');
    });
  });

  it('should indicate hidden content in the table', async () => {
    render(<ModerationDashboard />);

    await waitFor(() => {
      // The table shows "• پنهان" for hidden content (record-1 has isHidden: true)
      expect(screen.getByText('• پنهان')).toBeInTheDocument();
    });
  });
});
