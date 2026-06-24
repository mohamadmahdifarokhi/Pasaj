/**
 * Loading state for storefront page
 * Requirements: 6.5 - Provide visual feedback while loading storefront
 *
 * Matches the colorful dark Pasaj shell used across the app
 * (bg-[#0a0a12] + ambient glow), so the skeleton blends with the
 * real storefront instead of flashing a light screen.
 */
export default function StorefrontLoading() {
  return (
    <div className="relative min-h-screen bg-[#0a0a12] overflow-x-hidden" dir="rtl">
      {/* Flat dark background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-0 bg-[#0a0a12]" />

      <div className="relative z-10">
        {/* Top bar skeleton */}
        <div className="sticky top-0 z-40 bg-[#0a0a12]/80 backdrop-blur-xl border-b border-white/[0.07] px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-white/[0.06] animate-pulse" />
            <div className="h-5 w-16 bg-white/[0.06] animate-pulse rounded" />
          </div>
          <div className="h-8 w-28 bg-white/[0.06] animate-pulse rounded-xl" />
        </div>

        {/* Cover image skeleton */}
        <div className="w-full h-40 sm:h-56 md:h-72 bg-white/[0.05] animate-pulse" />

        {/* Profile section skeleton */}
        <div className="px-4 sm:px-6 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4 -mt-12 sm:-mt-16 relative z-10">
            {/* Avatar */}
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border-4 border-[#0a0a12] bg-white/[0.06] animate-pulse flex-none" />

            {/* Name + bio */}
            <div className="flex-1 min-w-0 pt-2 sm:pt-0 sm:pb-1 space-y-2">
              <div className="h-7 w-48 bg-white/[0.06] animate-pulse rounded" />
              <div className="h-4 w-72 max-w-full bg-white/[0.05] animate-pulse rounded" />
            </div>

            {/* Stats */}
            <div className="flex-none space-y-1.5 sm:pb-1">
              <div className="h-7 w-16 bg-white/[0.06] animate-pulse rounded" />
              <div className="h-3 w-10 bg-white/[0.05] animate-pulse rounded" />
            </div>
          </div>

          {/* Social link chips */}
          <div className="flex items-center gap-2 mt-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-8 w-24 bg-white/[0.06] animate-pulse rounded-xl" />
            ))}
          </div>
        </div>

        {/* Divider */}
        <div className="border-t border-white/[0.06] mx-4 mb-4" />

        {/* Content grid skeleton — masonry columns like StorefrontExplore */}
        <main className="container mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 md:py-8">
          {/* Search bar */}
          <div className="h-11 w-full bg-white/[0.05] animate-pulse rounded-2xl mb-4" />

          <div className="columns-2 sm:columns-3 lg:columns-4 gap-2 sm:gap-3">
            {['1 / 1', '3 / 4', '4 / 5', '1 / 1', '3 / 4', '5 / 6', '4 / 5', '1 / 1'].map((ratio, i) => (
              <div
                key={i}
                className="bg-white/[0.05] animate-pulse rounded-2xl ring-1 ring-white/5 mb-2 sm:mb-3 break-inside-avoid"
                style={{ aspectRatio: ratio }}
              />
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}
