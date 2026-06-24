import axios from 'axios';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Script from 'next/script';

import { LogoMark } from '../../components/Logo';
import StorefrontExplore from '../../components/StorefrontExplore';
import StorefrontHeader from '../../components/StorefrontHeader';
import { Aurora } from '../../components/ui';


// Types for storefront data
interface Storefront {
  _id: string;
  userId: string;
  slug: string;
  theme: {
    primaryColor: string;
    secondaryColor: string;
    backgroundColor: string;
    textColor: string;
    fontFamily: string;
    layout: 'grid' | 'masonry' | 'list';
    gridColumns: 2 | 3 | 4;
  };
  branding: {
    logo?: string;
    coverImage?: string;
    favicon?: string;
    showPoweredBy: boolean;
  };
  seo: {
    title: string;
    description: string;
    keywords: string[];
    ogImage?: string;
  };
  socialLinks: {
    instagram?: string;
    telegram?: string;
    whatsapp?: string;
    bale?: string;
    website?: string;
  };
  settings: {
    showProductPrices: boolean;
    showViewCounts: boolean;
    enableSearch: boolean;
    enableFilters: boolean;
    contactInfo: {
      email?: string;
      phone?: string;
      address?: string;
    };
  };
  analytics: {
    totalViews: number;
    uniqueVisitors: number;
    averageSessionDuration: number;
  };
  createdAt: string;
  updatedAt: string;
}

interface Product {
  id: string;
  userId: string;
  name: string;
  description: string;
  price: number;
  currency: 'IRR' | 'USD';
  compareAtPrice?: number;
  images: string[];
  category: string;
  tags: string[];
  sku?: string;
  status: 'active' | 'draft' | 'archived';
  seo: {
    title?: string;
    description?: string;
    keywords?: string[];
  };
  createdAt: string;
  updatedAt: string;
}

interface ContentItem {
  id: string;
  userId: string;
  type: 'video' | 'image';
  title: string;
  description?: string;
  media: {
    thumbnail: string;
  };
  products: Array<{
    productId: string;
  }>;
  status: 'processing' | 'ready' | 'failed';
  visibility: 'public' | 'private' | 'unlisted';
  createdAt: string;
  updatedAt: string;
}

/**
 * Reserved paths that must never be treated as storefront usernames.
 * Any slug matching this list triggers a 404 instead of showing mock/real data.
 * Add new app routes here as they are created.
 */
const RESERVED_SLUGS = new Set([
  'login',
  'register',
  'logout',
  'signup',
  'forgot-password',
  'reset-password',
  'verify-email',
  'dashboard',
  'admin',
  'api',
  'claim',
  'marketing',
  'settings',
  'profile',
  'about',
  'contact',
  'privacy',
  'terms',
  'help',
  'support',
  'search',
  'explore',
  'notifications',
  'messages',
  'home',
  'sitemap',
  'robots',
  'favicon',
  '_next',
  'static',
  'public',
]);

// API base URL - fallback to localhost if env var not set
// Use internal URL for server-side requests (Docker network)
// Use public URL for client-side requests (browser)
const API_URL = typeof window === 'undefined'
  ? (process.env.API_URL_INTERNAL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api')
  : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api');

/**
 * Fetch storefront data from backend API
 * Requirements: 6.1 - Generate unique Storefront_Page URL for each Store_Account
 */
async function getStorefront(username: string): Promise<Storefront | null> {
  // Always use mock data for now
  const SHOP_PROFILES: Record<string, Partial<Storefront>> = {
    teststore: {
      seo: {
        title: 'تست استور — فروشگاه نمونه',
        description: 'فروشگاه نمونه پاساژ — محصولات الکترونیک، پوشاک و لوازم جانبی با بهترین قیمت',
        keywords: ['تست', 'فروشگاه', 'الکترونیک', 'پاساژ'],
        ogImage: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&q=80',
      },
      branding: {
        logo: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200&h=200&fit=crop&q=80',
        coverImage: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1400&q=80',
        showPoweredBy: true,
      },
      socialLinks: {
        instagram: 'https://instagram.com/teststore',
        telegram: 'https://t.me/teststore',
        whatsapp: 'https://wa.me/989123456789',
        website: 'https://teststore.ir',
      },
      analytics: { totalViews: 48320, uniqueVisitors: 31200, averageSessionDuration: 312 },
    },
    nike_store: {
      seo: {
        title: 'نایک استور — کفش و پوشاک ورزشی',
        description: 'بهترین محصولات نایک در ایران — کفش، پوشاک و لوازم ورزشی اصل',
        keywords: ['نایک', 'کفش', 'ورزشی'],
        ogImage: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=1200',
      },
      branding: {
        logo: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=200&h=200&fit=crop',
        coverImage: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=1400&q=80',
        showPoweredBy: true,
      },
      socialLinks: { instagram: 'https://instagram.com/nike_store_ir' },
      analytics: { totalViews: 92100, uniqueVisitors: 61000, averageSessionDuration: 280 },
    },
  };

  const profile = SHOP_PROFILES[username] || {};

  const mockStorefront: Storefront = {
    _id: `mock-${username}`,
    userId: `user-${username}`,
    slug: username,
    theme: {
      primaryColor: '#0ea5e9',
      secondaryColor: '#06b6d4',
      backgroundColor: '#030712',
      textColor: '#f9fafb',
      fontFamily: 'Vazir, sans-serif',
      layout: 'grid',
      gridColumns: 3,
    },
    branding: {
      logo: `https://ui-avatars.com/api/?name=${username}&background=0ea5e9&color=fff&size=200`,
      coverImage: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1400&q=80',
      showPoweredBy: true,
      ...profile.branding,
    },
    seo: {
      title: `فروشگاه ${username} — پاساژ`,
      description: `فروشگاه آنلاین ${username} — محصولات با کیفیت و قیمت مناسب`,
      keywords: ['فروشگاه', 'آنلاین', username, 'پاساژ'],
      ogImage: undefined,
      ...profile.seo,
    },
    socialLinks: {
      instagram: `https://instagram.com/${username}`,
      telegram: `https://t.me/${username}`,
      whatsapp: 'https://wa.me/989123456789',
      website: `https://${username}.ir`,
      ...profile.socialLinks,
    },
    settings: {
      showProductPrices: true,
      showViewCounts: true,
      enableSearch: true,
      enableFilters: true,
      contactInfo: {
        email: `${username}@pasaj.ir`,
        phone: '+۹۸ ۹۱۲ ۳۴۵ ۶۷۸۹',
        address: 'تهران، خیابان ولیعصر',
      },
    },
    analytics: {
      totalViews: 12543,
      uniqueVisitors: 8234,
      averageSessionDuration: 245,
      ...profile.analytics,
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return mockStorefront;
}

/**
 * Fetch content items for a storefront
 * Requirements: 6.2 - Display all Content_Items in reverse chronological order
 */
async function getStorefrontContent(username: string, limit: number = 10): Promise<ContentItem[]> {
  // TODO: Remove mock data when backend is ready
  const useMockData = true;

  if (useMockData) {
    // Mock content items for testing
    const mockContent: ContentItem[] = [
      {
        id: 'content-1',
        userId: 'user-123',
        type: 'image',
        title: 'محصول جدید - کفش اسپرت',
        description: 'کفش اسپرت با کیفیت عالی و قیمت مناسب',
        media: {
          thumbnail: '/icons/icon-192x192.png',
        },
        products: [{ productId: 'prod-1' }],
        status: 'ready',
        visibility: 'public',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(), // 2 hours ago
        updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
      },
      {
        id: 'content-2',
        userId: 'user-123',
        type: 'video',
        title: 'معرفی کیف چرمی',
        description: 'کیف چرمی دست‌دوز با طراحی منحصر به فرد',
        media: {
          thumbnail: '/icons/icon-192x192.png',
        },
        products: [{ productId: 'prod-2' }],
        status: 'ready',
        visibility: 'public',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(), // 5 hours ago
        updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
      },
      {
        id: 'content-3',
        userId: 'user-123',
        type: 'image',
        title: 'ساعت هوشمند',
        description: 'ساعت هوشمند با امکانات پیشرفته',
        media: {
          thumbnail: '/icons/icon-192x192.png',
        },
        products: [{ productId: 'prod-3' }],
        status: 'ready',
        visibility: 'public',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(), // 1 day ago
        updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
      },
      {
        id: 'content-4',
        userId: 'user-123',
        type: 'image',
        title: 'عینک آفتابی',
        description: 'عینک آفتابی با فریم فلزی',
        media: {
          thumbnail: '/icons/icon-192x192.png',
        },
        products: [{ productId: 'prod-4' }],
        status: 'ready',
        visibility: 'public',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(), // 2 days ago
        updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
      },
      {
        id: 'content-5',
        userId: 'user-123',
        type: 'video',
        title: 'کوله پشتی ورزشی',
        description: 'کوله پشتی مناسب برای ورزش و سفر',
        media: {
          thumbnail: '/icons/icon-192x192.png',
        },
        products: [{ productId: 'prod-5' }],
        status: 'ready',
        visibility: 'public',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(), // 3 days ago
        updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
      },
      {
        id: 'content-6',
        userId: 'user-123',
        type: 'image',
        title: 'هدفون بی‌سیم',
        description: 'هدفون بی‌سیم با کیفیت صدای عالی',
        media: {
          thumbnail: '/icons/icon-192x192.png',
        },
        products: [{ productId: 'prod-6' }],
        status: 'ready',
        visibility: 'public',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 4).toISOString(), // 4 days ago
        updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 4).toISOString(),
      },
    ];

    return mockContent.slice(0, limit);
  }

  try {
    const response = await axios.get(
      `${API_URL}/content/user/${username}`,
      {
        params: {
          page: 1,
          limit,
          visibility: 'public',
          status: 'ready',
        },
        headers: {
          'Accept': 'application/json',
        },
        timeout: 5000,
      }
    );
    return response.data.content || [];
  } catch (error: any) {
    console.error(`Error fetching content for ${username}:`, error.message);
    return [];
  }
}

/**
 * Fetch products for a user (to be used in JSON-LD)
 * Note: This is a simplified version - in production, you'd want to fetch products
 * that are actually linked to content items
 */
async function getStorefrontProducts(_userId: string, _limit: number = 10): Promise<Product[]> {
  try {
    // Note: This endpoint requires authentication, so we'll need to handle this differently
    // For now, we'll return empty array and rely on content-linked products
    // In a real implementation, you'd want a public endpoint for storefront products
    return [];
  } catch (error: any) {
    console.error(`Error fetching products for user ${_userId}:`, error.message);
    return [];
  }
}

/**
 * Generate JSON-LD structured data for the storefront
 * Requirements: 6.1 - Add structured data (JSON-LD) for products
 */
function generateStorefrontJsonLd(
  storefront: Storefront,
  baseUrl: string
): Record<string, any> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: storefront.seo.title,
    description: storefront.seo.description,
    url: `${baseUrl}/${storefront.slug}`,
    image: storefront.seo.ogImage || storefront.branding.logo,
    logo: storefront.branding.logo,
    address: storefront.settings.contactInfo.address
      ? {
          '@type': 'PostalAddress',
          addressCountry: 'IR',
          addressLocality: storefront.settings.contactInfo.address,
        }
      : undefined,
    contactPoint: storefront.settings.contactInfo.email || storefront.settings.contactInfo.phone
      ? {
          '@type': 'ContactPoint',
          email: storefront.settings.contactInfo.email,
          telephone: storefront.settings.contactInfo.phone,
          contactType: 'customer service',
        }
      : undefined,
    sameAs: [
      storefront.socialLinks.instagram,
      storefront.socialLinks.telegram,
      storefront.socialLinks.whatsapp,
      storefront.socialLinks.bale,
      storefront.socialLinks.website,
    ].filter(Boolean),
  };
}

/**
 * Generate JSON-LD structured data for products
 * Requirements: 6.1 - Add structured data (JSON-LD) for products
 */
function generateProductsJsonLd(
  products: Product[],
  storefront: Storefront,
  baseUrl: string
): Record<string, any> | null {
  if (products.length === 0) {
    return null;
  }

  const productItems = products
    .filter((product) => product.status === 'active')
    .map((product) => ({
      '@type': 'Product',
      name: product.name,
      description: product.description,
      image: product.images,
      sku: product.sku,
      brand: {
        '@type': 'Brand',
        name: storefront.seo.title,
      },
      offers: {
        '@type': 'Offer',
        price: product.price,
        priceCurrency: product.currency,
        availability: 'https://schema.org/InStock',
        url: `${baseUrl}/${storefront.slug}`,
        ...(product.compareAtPrice && {
          priceValidUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        }),
      },
      ...(product.category && {
        category: product.category,
      }),
    }));

  if (productItems.length === 1) {
    return {
      '@context': 'https://schema.org',
      ...productItems[0],
    };
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: productItems.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item,
    })),
  };
}

/**
 * Generate metadata for SEO optimization
 * Requirements: 6.1 - SEO optimization for storefront pages
 * Implements:
 * - Open Graph tags for social sharing
 * - Twitter Card metadata
 * - Persian (Farsi) content support
 * - RTL layout indicators
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;

  // Guard: reserved paths must never render as a storefront
  if (RESERVED_SLUGS.has(username.toLowerCase())) {
    return { title: 'پاساژ' };
  }

  const storefront = await getStorefront(username);

  if (!storefront) {
    return {
      title: 'فروشگاه یافت نشد - پاساژ',
      description: 'فروشگاه مورد نظر یافت نشد',
    };
  }

  // Determine the base URL for canonical and og:url
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://pasaj.ir';
  const storefrontUrl = `${baseUrl}/${storefront.slug}`;

  // Select the best image for social sharing
  const socialImage = storefront.seo.ogImage || storefront.branding.coverImage || storefront.branding.logo;

  return {
    title: storefront.seo.title,
    description: storefront.seo.description,
    keywords: storefront.seo.keywords,

    // Open Graph metadata for rich social sharing
    openGraph: {
      title: storefront.seo.title,
      description: storefront.seo.description,
      type: 'website',
      locale: 'fa_IR', // Persian locale
      siteName: 'پاساژ',
      url: storefrontUrl,
      images: socialImage
        ? [
            {
              url: socialImage,
              width: 1200,
              height: 630,
              alt: storefront.seo.title,
              type: 'image/jpeg',
            },
          ]
        : [],
      // Additional Open Graph properties
      ...(storefront.settings.contactInfo.email && {
        emails: [storefront.settings.contactInfo.email],
      }),
      ...(storefront.settings.contactInfo.phone && {
        phoneNumbers: [storefront.settings.contactInfo.phone],
      }),
    },

    // Twitter Card metadata for optimized Twitter sharing
    twitter: {
      card: 'summary_large_image',
      title: storefront.seo.title,
      description: storefront.seo.description,
      images: socialImage ? [socialImage] : [],
      creator: storefront.socialLinks.instagram
        ? `@${storefront.socialLinks.instagram.split('/').pop()}`
        : undefined,
      site: '@pasaj_ir', // Platform Twitter handle (if exists)
    },

    // Canonical URL
    alternates: {
      canonical: storefrontUrl,
      languages: {
        'fa-IR': storefrontUrl,
      },
    },

    // Additional metadata
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },

    // Verification and other meta tags
    other: {
      'theme-color': storefront.theme.primaryColor,
      'color-scheme': 'light',
      'format-detection': 'telephone=yes',
    },

    // Custom favicon (Requirement 25.8: Allow custom favicon for Storefront_Page)
    ...(storefront.branding.favicon && {
      icons: {
        icon: [
          { url: storefront.branding.favicon, sizes: 'any' },
        ],
        apple: storefront.branding.favicon,
        shortcut: storefront.branding.favicon,
      },
    }),
  };
}

/**
 * Storefront page component with SSR
 * Requirements:
 * - 6.1: Generate unique Storefront_Page URL for each Store_Account
 * - 6.1: Generate Open Graph tags for social sharing
 * - 6.1: Create Twitter Card metadata
 * - 6.1: Add structured data (JSON-LD) for products
 * - 6.5: Storefront_Page should load initial content within 2 seconds on 3G connection
 * - Task 7.9: Implement edge caching, lazy loading, and critical asset preloading
 */
export default async function StorefrontPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;

  // Guard: reserved paths must never render as a storefront
  if (RESERVED_SLUGS.has(username.toLowerCase())) {
    notFound();
  }

  const storefront = await getStorefront(username);

  if (!storefront) {
    notFound();
  }

  // Fetch content and products for JSON-LD structured data
  // Task 7.9: Fetch initial content for above-the-fold preloading
  const content = await getStorefrontContent(username, 6); // First 6 items for above-the-fold
  const products = await getStorefrontProducts(storefront.userId, 10);

  // Generate JSON-LD structured data
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://pasaj.ir';
  const storefrontJsonLd = generateStorefrontJsonLd(storefront, baseUrl);
  const productsJsonLd = generateProductsJsonLd(products, storefront, baseUrl);

  // Apply theme colors as CSS variables
  const themeStyles = {
    '--primary-color': storefront.theme.primaryColor,
    '--secondary-color': storefront.theme.secondaryColor,
    '--background-color': storefront.theme.backgroundColor,
    '--text-color': storefront.theme.textColor,
  } as React.CSSProperties;

  return (
    <>
      {/* Task 7.9: Preload critical above-the-fold images */}
      {/* Preload cover image if exists */}
      {storefront.branding.coverImage && (
        <link
          rel="preload"
          as="image"
          href={storefront.branding.coverImage}
          // @ts-ignore - imageSrcSet is valid but not in types
          imageSrcSet={`${storefront.branding.coverImage} 1x`}
          fetchPriority="high"
        />
      )}

      {/* Preload logo if exists */}
      {storefront.branding.logo && (
        <link
          rel="preload"
          as="image"
          href={storefront.branding.logo}
          fetchPriority="high"
        />
      )}

      {/* Preload first 2 content thumbnails for immediate visibility */}
      {content.slice(0, 2).map((item) => (
        <link
          key={item.id}
          rel="preload"
          as="image"
          href={item.media.thumbnail}
          // @ts-ignore - imageSrcSet is valid but not in types
          imageSrcSet={`${item.media.thumbnail} 1x`}
          fetchPriority="high"
        />
      ))}

      {/* JSON-LD Structured Data for SEO */}
      {/* Requirements: 6.1 - Add structured data (JSON-LD) for products */}
      <Script
        id="storefront-jsonld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(storefrontJsonLd),
        }}
      />
      {productsJsonLd && (
        <Script
          id="products-jsonld"
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(productsJsonLd),
          }}
        />
      )}

      <div
        className="relative min-h-screen bg-[#0a0a12] text-white overflow-x-hidden"
        style={{
          ...themeStyles,
          fontFamily: storefront.theme.fontFamily,
        }}
        dir="rtl"
      >
        {/* Animated aurora + colorful ambient blobs — matches landing/dashboard shell */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden -z-0">
          <Aurora />
        </div>

        {/* Instagram-style navigation: bottom bar on mobile, FIXED right rail on desktop */}

        <div className="relative z-10 pb-4">
          {/* Back to explore + logo bar */}
          <div className="sticky top-0 z-40 bg-[#0a0a12]/80 backdrop-blur-xl border-b border-white/[0.07] px-4 py-3 flex items-center justify-between">
            <a href="/" className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-2xl shadow-lg shadow-fuchsia-900/30 group-hover:scale-110 group-hover:rotate-3 transition-all duration-300">
                <LogoMark size={36} className="w-full h-full" />
              </div>
              <span className="font-black text-xl font-iransans tracking-tight text-gradient-insta">پاساژ</span>
            </a>
            <a href="/" className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-gray-300 hover:text-white text-sm font-vazir transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
              بازگشت به کشف
            </a>
          </div>

          {/* Storefront Header Component */}
          {/* Requirements: 6.8, 6.9 - Display branding, contact info, and social links */}
          <StorefrontHeader
            branding={storefront.branding}
            seo={storefront.seo}
            socialLinks={storefront.socialLinks}
            settings={storefront.settings}
            analytics={storefront.analytics}
          />

          {/* Content Section - Mobile-optimized padding */}
          <main className="container mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 md:py-8">
            <StorefrontExplore
              username={username}
              showViewCounts={storefront.settings.showViewCounts}
              showProductPrices={storefront.settings.showProductPrices}
              enableSearch={storefront.settings.enableSearch}
              enableFilters={storefront.settings.enableFilters}
              primaryColor={storefront.theme.primaryColor}
            />
          </main>

          {/* Footer */}
          {storefront.branding.showPoweredBy && (
            <footer className="border-t border-white/[0.06] mt-8 px-4 py-6 text-center">
              <p className="text-gray-600 text-xs font-vazir">
                ساخته شده با{' '}
                <a href="/" className="text-gradient-insta font-bold">پاساژ</a>
                {' '}— بازار آنلاین محتوا و محصول
              </p>
            </footer>
          )}
        </div>
      </div>
    </>
  );
}

/**
 * Enable ISR with 60-second revalidation
 * Requirements: 6.5 - Storefront_Page should load initial content within 2 seconds on 3G connection
 *
 * This configuration enables Incremental Static Regeneration:
 * - Pages are statically generated at build time
 * - After 60 seconds, the next request triggers a background regeneration
 * - Stale content is served while regenerating
 * - This ensures fast load times while keeping content relatively fresh
 */
export const revalidate = 60;
