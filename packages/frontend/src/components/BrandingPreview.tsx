'use client';

/**
 * BrandingPreview Component
 *
 * Renders a live preview of the storefront with the current branding configuration.
 * Shows how the storefront header, colors, font, and footer will appear to visitors.
 *
 * Requirements:
 * - 25.9: Preview branding changes before applying them
 */

import { BrandingConfig } from './BrandingCustomizer';

interface BrandingPreviewProps {
  branding: BrandingConfig;
}

export default function BrandingPreview({ branding }: BrandingPreviewProps) {
  const {
    logo,
    coverImage,
    favicon,
    customFont,
    brandPrimaryColor,
    brandSecondaryColor,
    showPoweredBy,
  } = branding;

  const fontFamily = customFont || 'Vazir';

  return (
    <div
      className="border border-gray-200 rounded-lg overflow-hidden bg-white"
      style={{ fontFamily: `${fontFamily}, Tahoma, sans-serif` }}
      role="region"
      aria-label="پیش‌نمایش برندینگ"
    >
      {/* Cover Image Preview */}
      <div className="w-full h-24 sm:h-32 relative overflow-hidden bg-gray-100">
        {coverImage ? (
          <img
            src={coverImage}
            alt="پیش‌نمایش تصویر کاور"
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{
              background: `linear-gradient(135deg, ${brandPrimaryColor}40, ${brandSecondaryColor}40)`,
            }}
          >
            <span className="text-xs text-gray-400">تصویر کاور</span>
          </div>
        )}
      </div>

      {/* Header Preview */}
      <div className="px-4 py-4 text-center" dir="rtl">
        {/* Logo */}
        <div className={`mx-auto w-14 h-14 rounded-full overflow-hidden border-2 border-white shadow-md bg-gray-50 ${coverImage ? '-mt-10' : ''}`}>
          {logo ? (
            <img
              src={logo}
              alt="پیش‌نمایش لوگو"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
                (e.target as HTMLImageElement).parentElement!.innerHTML =
                  '<div class="w-full h-full flex items-center justify-center text-gray-400 text-xs">لوگو</div>';
              }}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">
              لوگو
            </div>
          )}
        </div>

        {/* Store Name */}
        <h3
          className="text-base font-bold mt-2"
          style={{ color: brandPrimaryColor }}
        >
          نام فروشگاه
        </h3>

        {/* Description */}
        <p className="text-xs text-gray-500 mt-1">
          توضیحات فروشگاه شما در اینجا نمایش داده می‌شود
        </p>

        {/* Favicon indicator */}
        {favicon && (
          <div className="mt-2 flex items-center justify-center gap-1">
            <img
              src={favicon}
              alt="پیش‌نمایش فاوآیکون"
              className="w-4 h-4"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
            <span className="text-xs text-gray-400">فاوآیکون</span>
          </div>
        )}
      </div>

      {/* Content Grid Preview */}
      <div className="px-4 pb-3">
        <div className="grid grid-cols-3 gap-1.5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="aspect-square rounded bg-gray-100 flex items-center justify-center"
              style={{
                borderColor: i === 1 ? brandPrimaryColor : undefined,
                borderWidth: i === 1 ? '2px' : undefined,
              }}
            >
              <svg className="w-4 h-4 text-gray-300" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
              </svg>
            </div>
          ))}
        </div>
      </div>

      {/* Button Preview */}
      <div className="px-4 pb-3">
        <button
          type="button"
          className="w-full py-2 rounded-lg text-white text-xs font-medium"
          style={{ backgroundColor: brandPrimaryColor }}
          tabIndex={-1}
        >
          دکمه نمونه
        </button>
        <button
          type="button"
          className="w-full py-2 rounded-lg text-white text-xs font-medium mt-1.5"
          style={{ backgroundColor: brandSecondaryColor }}
          tabIndex={-1}
        >
          دکمه ثانویه
        </button>
      </div>

      {/* Footer Preview */}
      <div className="border-t border-gray-100 px-4 py-3 text-center">
        {showPoweredBy ? (
          <p className="text-xs text-gray-400">
            ساخته شده با{' '}
            <span className="font-medium text-gray-500">پاساژ</span>
          </p>
        ) : (
          <p className="text-xs text-gray-300 italic">
            (فوتر «ساخته شده با پاساژ» مخفی شده)
          </p>
        )}
      </div>

      {/* Font Info */}
      <div className="border-t border-gray-100 px-4 py-2 bg-gray-50">
        <p className="text-xs text-gray-400 text-center">
          فونت: {customFont || 'پیش‌فرض (وزیر)'}
        </p>
      </div>
    </div>
  );
}
