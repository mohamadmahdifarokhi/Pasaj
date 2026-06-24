/**
 * SEO Metadata Generation Tests
 * Requirements: 6.1 - SEO metadata generation
 *
 * Tests for:
 * - Open Graph tags generation
 * - Twitter Card metadata generation
 * - JSON-LD structured data generation
 * - Persian content support
 */

import { describe, it, expect, beforeEach } from '@jest/globals';
import axios from 'axios';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// Mock Next.js modules
jest.mock('next/navigation', () => ({
  notFound: jest.fn(),
}));

jest.mock('next/script', () => {
  return function Script({ children, ...props }: any) {
    return <script {...props}>{children}</script>;
  };
});

// Import after mocks
import { generateMetadata } from '../page';

describe('SEO Metadata Generation', () => {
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

  beforeEach(() => {
    jest.clearAllMocks();
    // Set environment variable for base URL
    process.env.NEXT_PUBLIC_BASE_URL = 'https://pasaj.ir';
  });

  describe('Open Graph Tags', () => {
    it('should generate comprehensive Open Graph metadata', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockStorefront });

      const metadata = await generateMetadata({
        params: Promise.resolve({ username: 'test-store' }),
      });

      expect(metadata.openGraph).toBeDefined();
      expect(metadata.openGraph?.title).toBe('فروشگاه تست');
      expect(metadata.openGraph?.description).toBe('این یک فروشگاه تستی است');
      expect(metadata.openGraph?.type).toBe('website');
      expect(metadata.openGraph?.locale).toBe('fa_IR');
      expect(metadata.openGraph?.siteName).toBe('پاساژ');
      expect(metadata.openGraph?.url).toBe('https://pasaj.ir/test-store');
    });

    it('should include Open Graph images with proper dimensions', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockStorefront });

      const metadata = await generateMetadata({
        params: Promise.resolve({ username: 'test-store' }),
      });

      expect(metadata.openGraph?.images).toBeDefined();
      expect(Array.isArray(metadata.openGraph?.images)).toBe(true);

      const images = metadata.openGraph?.images as any[];
      expect(images.length).toBeGreaterThan(0);
      expect(images[0]).toMatchObject({
        url: 'https://cdn.example.com/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'فروشگاه تست',
        type: 'image/jpeg',
      });
    });

    it('should include contact information in Open Graph metadata', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockStorefront });

      const metadata = await generateMetadata({
        params: Promise.resolve({ username: 'test-store' }),
      });

      expect(metadata.openGraph?.emails).toContain('info@teststore.com');
      expect(metadata.openGraph?.phoneNumbers).toContain('+989123456789');
    });

    it('should fallback to cover image if ogImage is not available', async () => {
      const storefrontWithoutOgImage = {
        ...mockStorefront,
        seo: {
          ...mockStorefront.seo,
          ogImage: undefined,
        },
      };
      mockedAxios.get.mockResolvedValueOnce({ data: storefrontWithoutOgImage });

      const metadata = await generateMetadata({
        params: Promise.resolve({ username: 'test-store' }),
      });

      const images = metadata.openGraph?.images as any[];
      expect(images[0].url).toBe('https://cdn.example.com/cover.jpg');
    });

    it('should fallback to logo if neither ogImage nor coverImage is available', async () => {
      const storefrontWithoutImages = {
        ...mockStorefront,
        seo: {
          ...mockStorefront.seo,
          ogImage: undefined,
        },
        branding: {
          ...mockStorefront.branding,
          coverImage: undefined,
        },
      };
      mockedAxios.get.mockResolvedValueOnce({ data: storefrontWithoutImages });

      const metadata = await generateMetadata({
        params: Promise.resolve({ username: 'test-store' }),
      });

      const images = metadata.openGraph?.images as any[];
      expect(images[0].url).toBe('https://cdn.example.com/logo.jpg');
    });
  });

  describe('Twitter Card Metadata', () => {
    it('should generate Twitter Card metadata', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockStorefront });

      const metadata = await generateMetadata({
        params: Promise.resolve({ username: 'test-store' }),
      });

      expect(metadata.twitter).toBeDefined();
      expect(metadata.twitter?.card).toBe('summary_large_image');
      expect(metadata.twitter?.title).toBe('فروشگاه تست');
      expect(metadata.twitter?.description).toBe('این یک فروشگاه تستی است');
    });

    it('should include Twitter Card images', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockStorefront });

      const metadata = await generateMetadata({
        params: Promise.resolve({ username: 'test-store' }),
      });

      expect(metadata.twitter?.images).toBeDefined();
      expect(Array.isArray(metadata.twitter?.images)).toBe(true);
      expect((metadata.twitter?.images as string[]).length).toBeGreaterThan(0);
      expect((metadata.twitter?.images as string[])[0]).toBe('https://cdn.example.com/og-image.jpg');
    });

    it('should extract Instagram username for Twitter creator tag', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockStorefront });

      const metadata = await generateMetadata({
        params: Promise.resolve({ username: 'test-store' }),
      });

      expect(metadata.twitter?.creator).toBe('@teststore');
    });

    it('should handle missing Instagram link gracefully', async () => {
      const storefrontWithoutInstagram = {
        ...mockStorefront,
        socialLinks: {
          ...mockStorefront.socialLinks,
          instagram: undefined,
        },
      };
      mockedAxios.get.mockResolvedValueOnce({ data: storefrontWithoutInstagram });

      const metadata = await generateMetadata({
        params: Promise.resolve({ username: 'test-store' }),
      });

      expect(metadata.twitter?.creator).toBeUndefined();
    });
  });

  describe('Persian Content Support', () => {
    it('should set Persian locale in Open Graph', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockStorefront });

      const metadata = await generateMetadata({
        params: Promise.resolve({ username: 'test-store' }),
      });

      expect(metadata.openGraph?.locale).toBe('fa_IR');
    });

    it('should include Persian language in alternates', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockStorefront });

      const metadata = await generateMetadata({
        params: Promise.resolve({ username: 'test-store' }),
      });

      expect(metadata.alternates?.languages).toBeDefined();
      expect(metadata.alternates?.languages?.['fa-IR']).toBe('https://pasaj.ir/test-store');
    });

    it('should handle Persian text in title and description', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockStorefront });

      const metadata = await generateMetadata({
        params: Promise.resolve({ username: 'test-store' }),
      });

      expect(metadata.title).toBe('فروشگاه تست');
      expect(metadata.description).toBe('این یک فروشگاه تستی است');
      expect(typeof metadata.title).toBe('string');
      expect(typeof metadata.description).toBe('string');
    });
  });

  describe('Additional SEO Metadata', () => {
    it('should include canonical URL', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockStorefront });

      const metadata = await generateMetadata({
        params: Promise.resolve({ username: 'test-store' }),
      });

      expect(metadata.alternates?.canonical).toBe('https://pasaj.ir/test-store');
    });

    it('should include robots metadata', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockStorefront });

      const metadata = await generateMetadata({
        params: Promise.resolve({ username: 'test-store' }),
      });

      expect(metadata.robots).toBeDefined();
      expect(metadata.robots?.index).toBe(true);
      expect(metadata.robots?.follow).toBe(true);
      expect(metadata.robots?.googleBot).toBeDefined();
    });

    it('should include theme color from storefront theme', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockStorefront });

      const metadata = await generateMetadata({
        params: Promise.resolve({ username: 'test-store' }),
      });

      expect(metadata.other).toBeDefined();
      expect(metadata.other?.['theme-color']).toBe('#3B82F6');
    });

    it('should include keywords', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockStorefront });

      const metadata = await generateMetadata({
        params: Promise.resolve({ username: 'test-store' }),
      });

      expect(metadata.keywords).toEqual(['فروشگاه', 'تست', 'محصولات']);
    });
  });

  describe('Error Handling', () => {
    it('should return 404 metadata when storefront is not found', async () => {
      mockedAxios.get.mockRejectedValueOnce({
        response: { status: 404 },
      });

      const metadata = await generateMetadata({
        params: Promise.resolve({ username: 'nonexistent' }),
      });

      expect(metadata.title).toBe('فروشگاه یافت نشد - پاساژ');
      expect(metadata.description).toBe('فروشگاه مورد نظر یافت نشد');
    });

    it('should handle API errors gracefully', async () => {
      mockedAxios.get.mockRejectedValueOnce(new Error('Network error'));

      const metadata = await generateMetadata({
        params: Promise.resolve({ username: 'test-store' }),
      });

      expect(metadata.title).toBe('فروشگاه یافت نشد - پاساژ');
    });
  });
});
