import BrandLoader from '../components/BrandLoader';

/**
 * Global route-segment loading UI. Shown by Next.js for any segment that does
 * not define its own `loading.tsx` while the page or its data is loading.
 */
export default function RootLoading() {
  return (
    <div className="min-h-screen bg-[#0a0a12]">
      <BrandLoader label="در حال بارگذاری..." />
    </div>
  );
}
