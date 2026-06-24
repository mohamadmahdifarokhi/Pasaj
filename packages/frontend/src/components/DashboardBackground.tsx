'use client';

import { Aurora } from './ui';

/**
 * DashboardBackground — shared premium backdrop for dashboard sub-pages:
 * an animated aurora plus two slow colorful blobs. Fixed and non-interactive.
 */
export default function DashboardBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden">
      <Aurora />
    </div>
  );
}
