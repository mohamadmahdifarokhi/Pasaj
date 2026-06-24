/**
 * Product Factory
 *
 * Generates test product data with realistic defaults.
 * Supports variants, inventory tracking, and linked content.
 */

export interface ProductVariantData {
  id: string;
  name: string;
  options: Record<string, string>;
  price?: number;
  sku?: string;
  inventory?: number;
  image?: string;
}

export interface ProductFactoryData {
  userId: string;
  name: string;
  description: string;
  price: number;
  currency: 'IRR' | 'USD';
  compareAtPrice?: number;
  images: string[];
  variants: ProductVariantData[];
  inventory: {
    tracked: boolean;
    quantity?: number;
    lowStockThreshold?: number;
    allowBackorder: boolean;
  };
  category: string;
  tags: string[];
  sku?: string;
  linkedContent: string[];
  externalLinks: Array<{
    type: 'website' | 'instagram' | 'telegram' | 'whatsapp';
    url: string;
  }>;
  status: 'active' | 'draft' | 'archived';
  seo: {
    title?: string;
    description?: string;
    keywords?: string[];
  };
  analytics: {
    views: number;
    clicks: number;
    conversionRate: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

let _productCounter = 0;

function nextProductCounter(): number {
  return ++_productCounter;
}

export function resetProductCounter(): void {
  _productCounter = 0;
}

export const ProductFactory = {
  /**
   * Build a single product data object with optional overrides.
   */
  build(overrides: Partial<ProductFactoryData> = {}): ProductFactoryData {
    const n = nextProductCounter();
    const now = new Date();
    const price = overrides.price ?? (100000 + n * 50000);

    return {
      userId: overrides.userId || `user_${n}`,
      name: overrides.name || `محصول تست ${n}`,
      description: overrides.description || `توضیحات محصول تست شماره ${n}. این یک محصول آزمایشی است.`,
      price,
      currency: overrides.currency || 'IRR',
      compareAtPrice: overrides.compareAtPrice,
      images: overrides.images || [`https://cdn.pasaj.ir/products/${n}/img1.jpg`],
      variants: overrides.variants || [],
      inventory: {
        tracked: false,
        allowBackorder: false,
        ...overrides.inventory,
      },
      category: overrides.category || 'عمومی',
      tags: overrides.tags || ['تست'],
      sku: overrides.sku,
      linkedContent: overrides.linkedContent || [],
      externalLinks: overrides.externalLinks || [],
      status: overrides.status || 'active',
      seo: {
        ...overrides.seo,
      },
      analytics: {
        views: 0,
        clicks: 0,
        conversionRate: 0,
        ...overrides.analytics,
      },
      createdAt: overrides.createdAt || now,
      updatedAt: overrides.updatedAt || now,
    };
  },

  /**
   * Build multiple product data objects.
   */
  buildMany(count: number, overrides: Partial<ProductFactoryData> = {}): ProductFactoryData[] {
    return Array.from({ length: count }, () => ProductFactory.build(overrides));
  },

  /**
   * Build a product with variants (e.g., size/color).
   */
  buildWithVariants(overrides: Partial<ProductFactoryData> = {}): ProductFactoryData {
    const n = nextProductCounter();
    return ProductFactory.build({
      ...overrides,
      variants: [
        { id: `var_${n}_1`, name: 'سایز S', options: { size: 'S' }, price: undefined, inventory: 10 },
        { id: `var_${n}_2`, name: 'سایز M', options: { size: 'M' }, price: undefined, inventory: 15 },
        { id: `var_${n}_3`, name: 'سایز L', options: { size: 'L' }, price: undefined, inventory: 8 },
      ],
    });
  },

  /**
   * Build a product with inventory tracking enabled.
   */
  buildWithInventory(quantity: number = 50, overrides: Partial<ProductFactoryData> = {}): ProductFactoryData {
    return ProductFactory.build({
      ...overrides,
      inventory: {
        tracked: true,
        quantity,
        lowStockThreshold: 5,
        allowBackorder: false,
        ...overrides.inventory,
      },
    });
  },

  /**
   * Build a draft product (not yet published).
   */
  buildDraft(overrides: Partial<ProductFactoryData> = {}): ProductFactoryData {
    return ProductFactory.build({ ...overrides, status: 'draft' });
  },

  /**
   * Build an archived product.
   */
  buildArchived(overrides: Partial<ProductFactoryData> = {}): ProductFactoryData {
    return ProductFactory.build({ ...overrides, status: 'archived' });
  },

  /**
   * Build a product with a discount (compareAtPrice set).
   */
  buildDiscounted(overrides: Partial<ProductFactoryData> = {}): ProductFactoryData {
    const price = overrides.price ?? 150000;
    return ProductFactory.build({
      ...overrides,
      price,
      compareAtPrice: Math.round(price * 1.3),
    });
  },
};
