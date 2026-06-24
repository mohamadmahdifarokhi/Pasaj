import BrandLoader from '../../components/BrandLoader';

/**
 * Route-segment loading UI for the dashboard. Shown automatically by Next.js
 * while a dashboard page (or its data) is loading.
 */
export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-surface-0">
      <BrandLoader label="در حال بارگذاری داشبورد..." />
    </div>
  );
}
