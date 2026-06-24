/**
 * Analytics Event Factory
 *
 * Generates test analytics event data for view tracking and engagement testing.
 */

export interface AnalyticsEventFactoryData {
  type: 'view' | 'click' | 'share' | 'save' | 'product_click';
  userId: string;
  contentId?: string;
  productId?: string;
  metadata: {
    ipAddress: string;
    userAgent: string;
    referrer?: string;
    country?: string;
    city?: string;
    device: 'mobile' | 'tablet' | 'desktop';
    browser?: string;
    os?: string;
  };
  sessionId: string;
  timestamp: Date;
}

let _analyticsCounter = 0;

function nextAnalyticsCounter(): number {
  return ++_analyticsCounter;
}

export function resetAnalyticsCounter(): void {
  _analyticsCounter = 0;
}

const DEVICES: Array<'mobile' | 'tablet' | 'desktop'> = ['mobile', 'tablet', 'desktop'];
const BROWSERS = ['Chrome', 'Firefox', 'Safari', 'Edge'];
const OS_LIST = ['Windows', 'macOS', 'iOS', 'Android', 'Linux'];
const IRANIAN_CITIES = ['تهران', 'اصفهان', 'شیراز', 'مشهد', 'تبریز', 'کرج', 'اهواز'];
const REFERRERS = ['https://instagram.com', 'https://t.me', 'https://google.com', undefined];

export const AnalyticsEventFactory = {
  /**
   * Build a single analytics event data object with optional overrides.
   */
  build(overrides: Partial<AnalyticsEventFactoryData> = {}): AnalyticsEventFactoryData {
    const n = nextAnalyticsCounter();
    const device = DEVICES[n % DEVICES.length];

    return {
      type: overrides.type || 'view',
      userId: overrides.userId || `user_${n}`,
      contentId: overrides.contentId ?? `content_${n}`,
      productId: overrides.productId,
      metadata: {
        ipAddress: `192.168.${Math.floor(n / 255)}.${n % 255}`,
        userAgent: `Mozilla/5.0 (Test Agent ${n})`,
        referrer: REFERRERS[n % REFERRERS.length],
        country: 'IR',
        city: IRANIAN_CITIES[n % IRANIAN_CITIES.length],
        device,
        browser: BROWSERS[n % BROWSERS.length],
        os: OS_LIST[n % OS_LIST.length],
        ...overrides.metadata,
      },
      sessionId: overrides.sessionId || `session_${n}_${Date.now()}`,
      timestamp: overrides.timestamp || new Date(),
    };
  },

  /**
   * Build multiple analytics event data objects.
   */
  buildMany(count: number, overrides: Partial<AnalyticsEventFactoryData> = {}): AnalyticsEventFactoryData[] {
    return Array.from({ length: count }, () => AnalyticsEventFactory.build(overrides));
  },

  /**
   * Build a view event.
   */
  buildView(overrides: Partial<AnalyticsEventFactoryData> = {}): AnalyticsEventFactoryData {
    return AnalyticsEventFactory.build({ ...overrides, type: 'view' });
  },

  /**
   * Build a product click event.
   */
  buildProductClick(overrides: Partial<AnalyticsEventFactoryData> = {}): AnalyticsEventFactoryData {
    const n = nextAnalyticsCounter();
    return AnalyticsEventFactory.build({
      ...overrides,
      type: 'product_click',
      productId: overrides.productId || `product_${n}`,
    });
  },

  /**
   * Build a share event.
   */
  buildShare(overrides: Partial<AnalyticsEventFactoryData> = {}): AnalyticsEventFactoryData {
    return AnalyticsEventFactory.build({ ...overrides, type: 'share' });
  },

  /**
   * Build events spread over a time range (useful for aggregation testing).
   */
  buildTimeSeries(
    count: number,
    options: {
      startDate?: Date;
      endDate?: Date;
      userId?: string;
      contentId?: string;
    } = {},
  ): AnalyticsEventFactoryData[] {
    const start = options.startDate || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const end = options.endDate || new Date();
    const interval = (end.getTime() - start.getTime()) / count;

    return Array.from({ length: count }, (_, i) => {
      return AnalyticsEventFactory.build({
        userId: options.userId,
        contentId: options.contentId,
        timestamp: new Date(start.getTime() + i * interval),
      });
    });
  },
};
