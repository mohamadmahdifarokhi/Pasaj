/**
 * Lightweight client-side analytics tracking.
 *
 * Sends events to the backend `/analytics/track` endpoint so that the
 * dashboard "آمار و گزارش‌ها" page has real data to aggregate.
 *
 * Events are fire-and-forget: failures never affect the user experience.
 */

export type AnalyticsEventType = 'view' | 'click' | 'share' | 'save' | 'product_click';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
const SESSION_KEY = 'pasaj_session_id';

/**
 * Get (or lazily create) a stable per-browser session id.
 * Used to compute unique vs. total views.
 */
function getSessionId(): string {
  if (typeof window === 'undefined') return 'ssr';
  try {
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `s-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return `s-${Date.now()}`;
  }
}

interface TrackOptions {
  /** The store owner's user id this event is attributed to (required). */
  userId: string;
  contentId?: string;
  productId?: string;
}

/**
 * Track an analytics event. Fire-and-forget — never throws.
 */
export function trackEvent(type: AnalyticsEventType, opts: TrackOptions): void {
  if (typeof window === 'undefined') return;
  if (!opts.userId) return;

  const payload = {
    type,
    userId: opts.userId,
    contentId: opts.contentId,
    productId: opts.productId,
    sessionId: getSessionId(),
    metadata: {
      referrer: document.referrer || undefined,
    },
  };

  try {
    const url = `${API_URL}/analytics/track`;
    const body = JSON.stringify(payload);

    // Prefer sendBeacon so the request survives navigation (e.g. clicking out to a shop)
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: 'application/json' });
      const ok = navigator.sendBeacon(url, blob);
      if (ok) return;
    }

    void fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* ignore — analytics must never break the page */
  }
}
