/**
 * Storefront Factory
 *
 * Generates test storefront data with realistic defaults.
 * Supports custom domains, themes, and branding.
 */

export interface StorefrontFactoryData {
  userId: string;
  slug: string;
  customDomain?: {
    domain: string;
    verified: boolean;
    sslEnabled: boolean;
  };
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
  updatedAt: Date;
}

let _storefrontCounter = 0;

function nextStorefrontCounter(): number {
  return ++_storefrontCounter;
}

export function resetStorefrontCounter(): void {
  _storefrontCounter = 0;
}

export const StorefrontFactory = {
  /**
   * Build a single storefront data object with optional overrides.
   */
  build(overrides: Partial<StorefrontFactoryData> = {}): StorefrontFactoryData {
    const n = nextStorefrontCounter();
    const now = new Date();

    return {
      userId: overrides.userId || `user_${n}`,
      slug: overrides.slug || `store${n}`,
      customDomain: overrides.customDomain,
      theme: {
        primaryColor: '#6366f1',
        secondaryColor: '#8b5cf6',
        backgroundColor: '#ffffff',
        textColor: '#1f2937',
        fontFamily: 'Vazir',
        layout: 'grid',
        gridColumns: 3,
        ...overrides.theme,
      },
      branding: {
        showPoweredBy: true,
        ...overrides.branding,
      },
      seo: {
        title: `فروشگاه تست ${n}`,
        description: `توضیحات فروشگاه تست شماره ${n}`,
        keywords: ['فروشگاه', 'تست', 'پاساژ'],
        ...overrides.seo,
      },
      socialLinks: {
        instagram: `https://instagram.com/store${n}`,
        ...overrides.socialLinks,
      },
      settings: {
        showProductPrices: true,
        showViewCounts: true,
        enableSearch: true,
        enableFilters: true,
        contactInfo: {
          email: `store${n}@test.pasaj.ir`,
          ...overrides.settings?.contactInfo,
        },
        ...overrides.settings,
      },
      analytics: {
        totalViews: 0,
        uniqueVisitors: 0,
        averageSessionDuration: 0,
        ...overrides.analytics,
      },
      updatedAt: overrides.updatedAt || now,
    };
  },

  /**
   * Build multiple storefront data objects.
   */
  buildMany(count: number, overrides: Partial<StorefrontFactoryData> = {}): StorefrontFactoryData[] {
    return Array.from({ length: count }, () => StorefrontFactory.build(overrides));
  },

  /**
   * Build a storefront with a custom domain.
   */
  buildWithCustomDomain(overrides: Partial<StorefrontFactoryData> = {}): StorefrontFactoryData {
    const n = nextStorefrontCounter();
    return StorefrontFactory.build({
      ...overrides,
      customDomain: {
        domain: `store${n}.example.com`,
        verified: true,
        sslEnabled: true,
        ...overrides.customDomain,
      },
    });
  },
};
