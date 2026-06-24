import BrandLoader from '../../components/BrandLoader';

/**
 * Route-segment loading UI for the admin panel.
 */
export default function AdminLoading() {
  return (
    <div className="min-h-screen bg-[#0a0a12]">
      <BrandLoader label="در حال بارگذاری پنل مدیریت..." />
    </div>
  );
}
