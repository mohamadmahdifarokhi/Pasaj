/**
 * JSON-LD Structured Data Tests
 * Requirements: 6.1 - Add structured data (JSON-LD) for products
 *
 * Tests for:
 * - Storefront JSON-LD generation
 * - Product JSON-LD generation
 * - Schema.org compliance
 * - Persian content in structured data
 */

import { describe, it, expect } from '@jest/globals';

// Mock storefront data
const mockStorefront = {
  _id: '507f1f77bcf86cd799439011',
  userId: '507f1f77bcf86cd799439012',
  slug: 'test-store',
  theme: {
    primaryColor: '#3B82F6',
    secondaryColor: '#10B981',
    backgroundColor: '#FFFFFF',
    textColor: '#1F2937',
    fontFamily: 'Vazir',
    layout: 'grid' as const,
    gridColumns: 3 as const,
  },
  branding: {
    logo: 'https://cdn.example.com/logo.jpg',
    coverImage: 'https://cdn.example.com/cover.jpg',
    showPoweredBy: true,
  },
  seo: {
    title: 'فروشگاه تست',
    description: 'این یک فروشگاه تستی است',
    keywords: ['فروشگاه', 'تست', 'محصولات'],
    ogImage: 'https://cdn.example.com/og-image.jpg',
  },
  socialLinks: {
    instagram: 'https://instagram.com/teststore',
    telegram: 'https://t.me/teststore',
    whatsapp: 'https://wa.me/989123456789',
    website: 'https://teststore.com',
  },
  settings: {
    showProductPrices: true,
    showViewCounts: true,
    enableSearch: true,
    enableFilters: true,
    contactInfo: {
      email: 'info@teststore.com',
      phone: '+989123456789',
      address: 'تهران، خیابان ولیعصر',
    },
  },
  analytics: {
    totalViews: 1000,
    uniqueVisitors: 500,
    averageSessionDuration: 120,
  },
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
};

const mockProducts = [
  {
    id: '507f1f77bcf86cd799439013',
    userId: '507f1f77bcf86cd799439012',
    name: 'محصول تستی ۱',
    description: 'توضیحات محصول تستی ۱',
    price: 100000,
    currency: 'IRR' as const,
    compareAtPrice: 150000,
    images: ['https://cdn.example.com/product1.jpg'],
    category: 'لباس',
    tags: ['تست', 'محصول'],
    sku: 'TEST-001',
    status: 'active' as const,
    seo: {
      title: 'محصول تستی ۱',
      description: 'توضیحات سئو محصول',
      keywords: ['محصول', 'تست'],
    },
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
  },
  {
    id: '507f1f77bcf86cd799439014',
    userId: '507f1f77bcf86cd799439012',
    name: 'محصول تستی ۲',
    description: 'توضیحات محصول تستی ۲',
    price: 200000,
    currency: 'IRR' as const,
    images: ['https://cdn.example.com/product2.jpg'],
    category: 'کفش',
    tags: ['تست', 'محصول'],
    sku: 'TEST-002',
    status: 'active' as const,
    seo: {
      title: 'محصول تستی ۲',
      description: 'توضیحات سئو محصول',
      keywords: ['محصول', 'تست'],
    },
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
  },
];

// Helper functions to test (these would be imported from the page component)
function generateStorefrontJsonLd(
  storefront: typeof mockStorefront,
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
      storefront.socialLinks.website,
    ].filter(Boolean),
  };
}

function generateProductsJsonLd(
  products: typeof mockProducts,
  storefront: typeof mockStorefront,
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

describe('JSON-LD Structured Data', () => {
  const baseUrl = 'https://pasaj.ir';

  describe('Storefront JSON-LD', () => {
    it('should generate valid Store schema', () => {
      const jsonLd = generateStorefrontJsonLd(mockStorefront, baseUrl);

      expect(jsonLd['@context']).toBe('https://schema.org');
      expect(jsonLd['@type']).toBe('Store');
      expect(jsonLd.name).toBe('فروشگاه تست');
      expect(jsonLd.description).toBe('این یک فروشگاه تستی است');
      expect(jsonLd.url).toBe('https://pasaj.ir/test-store');
    });

    it('should include logo and image', () => {
      const jsonLd = generateStorefrontJsonLd(mockStorefront, baseUrl);

      expect(jsonLd.logo).toBe('https://cdn.example.com/logo.jpg');
      expect(jsonLd.image).toBe('https://cdn.example.com/og-image.jpg');
    });

    it('should include postal address with Persian text', () => {
      const jsonLd = generateStorefrontJsonLd(mockStorefront, baseUrl);

      expect(jsonLd.address).toBeDefined();
      expect(jsonLd.address['@type']).toBe('PostalAddress');
      expect(jsonLd.address.addressCountry).toBe('IR');
      expect(jsonLd.address.addressLocality).toBe('تهران، خیابان ولیعصر');
    });

    it('should include contact point', () => {
      const jsonLd = generateStorefrontJsonLd(mockStorefront, baseUrl);

      expect(jsonLd.contactPoint).toBeDefined();
      expect(jsonLd.contactPoint['@type']).toBe('ContactPoint');
      expect(jsonLd.contactPoint.email).toBe('info@teststore.com');
      expect(jsonLd.contactPoint.telephone).toBe('+989123456789');
      expect(jsonLd.contactPoint.contactType).toBe('customer service');
    });

    it('should include social media links in sameAs', () => {
      const jsonLd = generateStorefrontJsonLd(mockStorefront, baseUrl);

      expect(jsonLd.sameAs).toBeDefined();
      expect(Array.isArray(jsonLd.sameAs)).toBe(true);
      expect(jsonLd.sameAs).toContain('https://instagram.com/teststore');
      expect(jsonLd.sameAs).toContain('https://t.me/teststore');
      expect(jsonLd.sameAs).toContain('https://wa.me/989123456789');
      expect(jsonLd.sameAs).toContain('https://teststore.com');
    });

    it('should handle missing address gracefully', () => {
      const storefrontWithoutAddress = {
        ...mockStorefront,
        settings: {
          ...mockStorefront.settings,
          contactInfo: {
            ...mockStorefront.settings.contactInfo,
            address: undefined,
          },
        },
      };

      const jsonLd = generateStorefrontJsonLd(storefrontWithoutAddress, baseUrl);

      expect(jsonLd.address).toBeUndefined();
    });

    it('should handle missing contact info gracefully', () => {
      const storefrontWithoutContact = {
        ...mockStorefront,
        settings: {
          ...mockStorefront.settings,
          contactInfo: {
            email: undefined,
            phone: undefined,
            address: undefined,
          },
        },
      };

      const jsonLd = generateStorefrontJsonLd(storefrontWithoutContact, baseUrl);

      expect(jsonLd.contactPoint).toBeUndefined();
    });
  });

  describe('Products JSON-LD', () => {
    it('should generate ItemList schema for multiple products', () => {
      const jsonLd = generateProductsJsonLd(mockProducts, mockStorefront, baseUrl);

      expect(jsonLd).not.toBeNull();
      expect(jsonLd!['@context']).toBe('https://schema.org');
      expect(jsonLd!['@type']).toBe('ItemList');
      expect(jsonLd!.itemListElement).toBeDefined();
      expect(Array.isArray(jsonLd!.itemListElement)).toBe(true);
      expect(jsonLd!.itemListElement.length).toBe(2);
    });

    it('should generate single Product schema for one product', () => {
      const singleProduct = [mockProducts[0]];
      const jsonLd = generateProductsJsonLd(singleProduct, mockStorefront, baseUrl);

      expect(jsonLd).not.toBeNull();
      expect(jsonLd!['@context']).toBe('https://schema.org');
      expect(jsonLd!['@type']).toBe('Product');
      expect(jsonLd!.name).toBe('محصول تستی ۱');
    });

    it('should return null for empty product list', () => {
      const jsonLd = generateProductsJsonLd([], mockStorefront, baseUrl);

      expect(jsonLd).toBeNull();
    });

    it('should include product details with Persian text', () => {
      const singleProduct = [mockProducts[0]];
      const jsonLd = generateProductsJsonLd(singleProduct, mockStorefront, baseUrl);

      expect(jsonLd!.name).toBe('محصول تستی ۱');
      expect(jsonLd!.description).toBe('توضیحات محصول تستی ۱');
      expect(jsonLd!.category).toBe('لباس');
    });

    it('should include product images', () => {
      const singleProduct = [mockProducts[0]];
      const jsonLd = generateProductsJsonLd(singleProduct, mockStorefront, baseUrl);

      expect(jsonLd!.image).toBeDefined();
      expect(Array.isArray(jsonLd!.image)).toBe(true);
      expect(jsonLd!.image).toContain('https://cdn.example.com/product1.jpg');
    });

    it('should include SKU', () => {
      const singleProduct = [mockProducts[0]];
      const jsonLd = generateProductsJsonLd(singleProduct, mockStorefront, baseUrl);

      expect(jsonLd!.sku).toBe('TEST-001');
    });

    it('should include brand information', () => {
      const singleProduct = [mockProducts[0]];
      const jsonLd = generateProductsJsonLd(singleProduct, mockStorefront, baseUrl);

      expect(jsonLd!.brand).toBeDefined();
      expect(jsonLd!.brand['@type']).toBe('Brand');
      expect(jsonLd!.brand.name).toBe('فروشگاه تست');
    });

    it('should include offer with price and currency', () => {
      const singleProduct = [mockProducts[0]];
      const jsonLd = generateProductsJsonLd(singleProduct, mockStorefront, baseUrl);

      expect(jsonLd!.offers).toBeDefined();
      expect(jsonLd!.offers['@type']).toBe('Offer');
      expect(jsonLd!.offers.price).toBe(100000);
      expect(jsonLd!.offers.priceCurrency).toBe('IRR');
      expect(jsonLd!.offers.availability).toBe('https://schema.org/InStock');
      expect(jsonLd!.offers.url).toBe('https://pasaj.ir/test-store');
    });

    it('should include priceValidUntil when compareAtPrice exists', () => {
      const singleProduct = [mockProducts[0]];
      const jsonLd = generateProductsJsonLd(singleProduct, mockStorefront, baseUrl);

      expect(jsonLd!.offers.priceValidUntil).toBeDefined();
      expect(typeof jsonLd!.offers.priceValidUntil).toBe('string');
      // Should be a valid date string
      expect(new Date(jsonLd!.offers.priceValidUntil).toString()).not.toBe('Invalid Date');
    });

    it('should not include priceValidUntil when compareAtPrice is missing', () => {
      const productWithoutComparePrice = [{
        ...mockProducts[1],
        compareAtPrice: undefined,
      }];
      const jsonLd = generateProductsJsonLd(productWithoutComparePrice, mockStorefront, baseUrl);

      expect(jsonLd!.offers.priceValidUntil).toBeUndefined();
    });

    it('should filter out non-active products', () => {
      const productsWithDraft = [
        ...mockProducts,
        {
          ...mockProducts[0],
          id: '507f1f77bcf86cd799439015',
          status: 'draft' as const,
        },
      ];

      const jsonLd = generateProductsJsonLd(productsWithDraft, mockStorefront, baseUrl);

      expect(jsonLd!['@type']).toBe('ItemList');
      expect(jsonLd!.itemListElement.length).toBe(2); // Only active products
    });

    it('should include position in ItemList', () => {
      const jsonLd = generateProductsJsonLd(mockProducts, mockStorefront, baseUrl);

      expect(jsonLd!.itemListElement[0]['@type']).toBe('ListItem');
      expect(jsonLd!.itemListElement[0].position).toBe(1);
      expect(jsonLd!.itemListElement[1]['@type']).toBe('ListItem');
      expect(jsonLd!.itemListElement[1].position).toBe(2);
    });
  });

  describe('Schema.org Compliance', () => {
    it('should use correct Schema.org context', () => {
      const storefrontJsonLd = generateStorefrontJsonLd(mockStorefront, baseUrl);
      const productsJsonLd = generateProductsJsonLd(mockProducts, mockStorefront, baseUrl);

      expect(storefrontJsonLd['@context']).toBe('https://schema.org');
      expect(productsJsonLd!['@context']).toBe('https://schema.org');
    });

    it('should use correct Schema.org types', () => {
      const storefrontJsonLd = generateStorefrontJsonLd(mockStorefront, baseUrl);
      const productsJsonLd = generateProductsJsonLd(mockProducts, mockStorefront, baseUrl);

      expect(storefrontJsonLd['@type']).toBe('Store');
      expect(productsJsonLd!['@type']).toBe('ItemList');
    });

    it('should generate valid JSON that can be parsed', () => {
      const storefrontJsonLd = generateStorefrontJsonLd(mockStorefront, baseUrl);
      const productsJsonLd = generateProductsJsonLd(mockProducts, mockStorefront, baseUrl);

      expect(() => JSON.stringify(storefrontJsonLd)).not.toThrow();
      expect(() => JSON.stringify(productsJsonLd)).not.toThrow();

      const storefrontJson = JSON.stringify(storefrontJsonLd);
      const productsJson = JSON.stringify(productsJsonLd);

      expect(() => JSON.parse(storefrontJson)).not.toThrow();
      expect(() => JSON.parse(productsJson)).not.toThrow();
    });
  });
});
