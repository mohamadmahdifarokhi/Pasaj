'use client';

/**
 * StorefrontHeader — the shop-specific profile chrome (cover image, avatar,
 * shop name/bio, social links, contact info) rendered on a public storefront.
 *
 * NOT a navigation primitive: per the UI/UX overhaul duplicate-component audit
 * (task 11.8), public top-navigation is owned solely by
 * {@link import('./navigation/FloatingHeader').FloatingHeader}. This component
 * intentionally renders the shop identity block BELOW that shared header and
 * does not duplicate any navigation role.
 *
 * Requirements: 8.1, 12.3
 */
interface StorefrontHeaderProps {
  branding: { logo?: string; coverImage?: string };
  seo: { title: string; description: string };
  socialLinks: { instagram?: string; telegram?: string; whatsapp?: string; bale?: string; website?: string };
  settings: {
    showViewCounts: boolean;
    contactInfo: { email?: string; phone?: string; address?: string };
  };
  analytics: { totalViews: number };
}

export default function StorefrontHeader({ branding, seo, socialLinks, settings, analytics }: StorefrontHeaderProps) {
  return (
    <div>
      {/* Cover image */}
      {branding.coverImage && (
        <div className="w-full h-40 sm:h-56 md:h-72 relative overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={branding.coverImage}
            alt="cover"
            className="w-full h-full object-cover"
            loading="eager"
          />
          {/* Gradient overlay for readability */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a12] via-[#0a0a12]/40 to-transparent" />
        </div>
      )}

      {/* Profile section */}
      <div className="px-4 sm:px-6 pb-6" dir="rtl">
        <div className="flex flex-col sm:flex-row sm:items-end gap-4 -mt-12 sm:-mt-16 relative z-10">
          {/* Avatar */}
          {branding.logo && (
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border-4 border-[#0a0a12] shadow-2xl flex-none bg-white/[0.06]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={branding.logo} alt={seo.title} className="w-full h-full object-cover" loading="eager" />
            </div>
          )}

          {/* Name + bio */}
          <div className="flex-1 min-w-0 pt-2 sm:pt-0 sm:pb-1">
            <h1 className="text-xl sm:text-2xl font-black text-gradient-candy font-iransans truncate">{seo.title}</h1>
            <p className="text-gray-400 text-sm font-vazir mt-1 line-clamp-2">{seo.description}</p>
          </div>

          {/* Stats */}
          {settings.showViewCounts && (
            <div className="flex-none text-right sm:pb-1">
              <p className="text-2xl font-black text-white font-iransans">{analytics.totalViews.toLocaleString('fa-IR')}</p>
              <p className="text-gray-500 text-xs font-vazir">بازدید</p>
            </div>
          )}
        </div>

        {/* Social links */}
        <div className="flex items-center gap-2 mt-4 flex-wrap">
          {socialLinks.instagram && (
            <a href={socialLinks.instagram} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-pink-500/20 text-gray-400 hover:text-pink-400 text-xs font-vazir transition-all">
              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
              </svg>
              اینستاگرام
            </a>
          )}
          {socialLinks.telegram && (
            <a href={socialLinks.telegram} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-blue-500/20 text-gray-400 hover:text-blue-400 text-xs font-vazir transition-all">
              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
              </svg>
              تلگرام
            </a>
          )}
          {socialLinks.whatsapp && (
            <a href={socialLinks.whatsapp} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-green-500/20 text-gray-400 hover:text-green-400 text-xs font-vazir transition-all">
              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
              </svg>
              واتساپ
            </a>
          )}
          {socialLinks.bale && (
            <a href={socialLinks.bale} target="_blank" rel="noopener noreferrer" aria-label="Bale"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-indigo-500/20 text-gray-400 hover:text-indigo-400 text-xs font-vazir transition-all">
              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M21.5 4.5 2.8 11.3c-.9.3-.9 1.6.1 1.9l4.7 1.5 1.8 5.5c.2.7 1.1.9 1.6.3l2.6-2.6 4.7 3.5c.6.4 1.4.1 1.6-.6l3.3-15c.2-.9-.7-1.7-1.5-1.3zM9.4 14.3l8.1-6.7c.2-.1.4.1.3.3l-6.6 7.2-.2 3.1-1.6-3.9z" />
              </svg>
              بله
            </a>
          )}
          {socialLinks.website && (
            <a href={socialLinks.website} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-gray-400 hover:text-white text-xs font-vazir transition-all">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
              </svg>
              وبسایت
            </a>
          )}

          {/* Contact info */}
          {settings.contactInfo.phone && (
            <a href={`tel:${settings.contactInfo.phone}`}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-gray-400 hover:text-white text-xs font-vazir transition-all">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
              </svg>
              {settings.contactInfo.phone}
            </a>
          )}
        </div>

        {/* Address */}
        {settings.contactInfo.address && (
          <p className="text-gray-600 text-xs font-vazir mt-2 flex items-center gap-1">
            <svg className="w-3.5 h-3.5 flex-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            {settings.contactInfo.address}
          </p>
        )}
      </div>

      {/* Divider */}
      <div className="border-t border-white/[0.06] mx-4 mb-4" />
    </div>
  );
}
