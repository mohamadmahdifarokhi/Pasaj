import type { Metadata } from 'next';

import ModerationDashboard from '../../../components/admin/ModerationDashboard';

export const metadata: Metadata = {
  title: 'مدیریت محتوا | پنل مدیریت پاساژ',
  description: 'بررسی و مدیریت محتوای گزارش‌شده',
};

/**
 * Admin Moderation Page
 *
 * Lists flagged content and provides moderation actions.
 * Requirements: 21.1, 21.2
 */
export default function ModerationPage() {
  return <ModerationDashboard />;
}
