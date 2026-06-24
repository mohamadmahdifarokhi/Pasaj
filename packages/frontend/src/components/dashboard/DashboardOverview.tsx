'use client';

import Link from 'next/link';
import type { JSX, ReactNode } from 'react';

import { formatCurrencyIRR } from '../../lib/i18n/currency';
import { cn } from '../../lib/utils';
import { Icon } from '../ui/Icon';
import type { IconName } from '../ui/Icon';
import { Num } from '../ui/Num';

/**
 * The render state of a Bento card.
 *
 * `idle` and `error`/`loading` are the explicit, parent-selected states.
 * The `hover` state from the design's Card-states table is a CSS pseudo-state
 * (`:hover`) on clickable cards — it is not a prop, so it composes with any of
 * the explicit states without a layout-shifting transform.
 */
export type DashboardCardState = 'idle' | 'loading' | 'error';

/** Revenue summary payload (amounts are integer Toman). */
export interface RevenuePayload {
  amountToman: number;
  /** Optional period-over-period delta, e.g. 12.5 for +۱۲٫۵٪. */
  deltaPct?: number;
}

/** A single recent-content tile. */
export interface RecentContentItem {
  id: string;
  titleFa: string;
}

/** Recent-content payload. */
export interface RecentContentPayload {
  items: RecentContentItem[];
}

/** Product-count payload. */
export interface ProductCountPayload {
  count: number;
}

/** Wallet-balance payload (integer Toman). */
export interface WalletPayload {
  balanceToman: number;
}

/** A quick-action entry rendered in the quick-actions card. */
export interface QuickAction {
  href: string;
  labelFa: string;
  icon: IconName;
}

/**
 * Per-card descriptor. Mirrors the design's `DashboardCard<TPayload>` shape:
 * a state, an optional payload, and optional error message + retry handler.
 */
export interface CardModel<TPayload> {
  state: DashboardCardState;
  payload?: TPayload | null;
  /** Persian error message shown in the `error` state. */
  errorFa?: string;
  /** Retry handler shown next to the error message. */
  onRetry?: () => void;
}

export interface DashboardOverviewProps {
  revenue: CardModel<RevenuePayload>;
  recentContent: CardModel<RecentContentPayload>;
  productCount: CardModel<ProductCountPayload>;
  wallet: CardModel<WalletPayload>;
  /** Quick-actions card never loads/errors; it is a static link cluster. */
  quickActions?: QuickAction[];
}

/** The default quick actions surfaced on the overview. */
const DEFAULT_QUICK_ACTIONS: QuickAction[] = [
  { href: '/dashboard/content', labelFa: 'محتوای جدید', icon: 'Plus' },
  { href: '/dashboard/products', labelFa: 'افزودن محصول', icon: 'Package' },
  { href: '/dashboard/analytics', labelFa: 'تحلیل‌ها', icon: 'BarChart3' },
  { href: '/dashboard/wallet', labelFa: 'برداشت وجه', icon: 'Wallet' },
];

/**
 * Generic skeleton bar rendered while a card is loading. Bars occupy the same
 * box the final content will, so the load transition introduces zero layout
 * shift (Requirement 3.9, no hover transform; 11.x CLS discipline).
 */
function SkeletonBar({ className }: { className?: string }): JSX.Element {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-md bg-surface-2', className)}
    />
  );
}

/**
 * The shared card frame. Renders the idle/hover/loading/error chrome from the
 * design's Card-states table:
 *
 * - idle:    `bg-surface-1 border border-white/10 rounded-lg p-lg`
 * - hover:   brand-ish border + `shadow-md` over `--motion-base`/`--ease-soft`,
 *            with NO layout-shifting transform (clickable cards only).
 * - loading: skeleton placeholder at the final dimensions.
 * - error:   `border-danger` + message + retry button (Lucide `RotateCcw`).
 *
 * Requirements: 3.5, 3.8, 3.9
 */
function Card({
  titleFa,
  state,
  errorFa,
  onRetry,
  href,
  onClick,
  className,
  skeleton,
  children,
}: {
  titleFa: string;
  state: DashboardCardState;
  errorFa?: string;
  onRetry?: () => void;
  href?: string;
  onClick?: () => void;
  className?: string;
  /** The skeleton shown in the loading state (sized to the final content). */
  skeleton: ReactNode;
  children: ReactNode;
}): JSX.Element {
  const clickable = Boolean(href || onClick);

  const frame = cn(
    // Idle chrome — token-based spacing, dark surface, logical-safe.
    'flex h-full flex-col gap-sm rounded-lg border bg-surface-1 p-lg',
    'transition-[border-color,box-shadow] duration-base ease-soft',
    // Error vs idle border. Hover only sharpens the border + adds shadow on
    // clickable cards — never a transform, so layout never shifts.
    state === 'error'
      ? 'border-danger'
      : cn(
          'border-white/10',
          clickable &&
            'cursor-pointer hover:border-brand-500/40 hover:shadow-md focus-within:border-brand-500/40',
        ),
    className,
  );

  const header = (
    <h3 className="text-body font-semibold text-muted-dark">{titleFa}</h3>
  );

  let body: ReactNode;
  if (state === 'loading') {
    body = skeleton;
  } else if (state === 'error') {
    body = (
      <div className="flex flex-1 flex-col items-start justify-center gap-sm">
        <p className="flex items-center gap-xs text-body text-danger">
          <Icon name="AlertCircle" size="sm" aria-hidden />
          <span>{errorFa ?? 'بارگذاری با خطا مواجه شد.'}</span>
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-xs rounded-md px-sm py-xs text-body font-medium text-text-dark transition-colors duration-base ease-soft hover:bg-surface-2 focus-ring cursor-pointer"
          >
            <Icon name="RotateCcw" size="sm" aria-hidden />
            <span>تلاش مجدد</span>
          </button>
        )}
      </div>
    );
  } else {
    body = children;
  }

  const content = (
    <>
      {header}
      {body}
    </>
  );

  // A clickable, non-error card is a navigable link / button surface.
  if (clickable && state !== 'error') {
    if (href) {
      return (
        <Link href={href} className={cn(frame, 'focus-ring')}>
          {content}
        </Link>
      );
    }
    return (
      <button type="button" onClick={onClick} className={cn(frame, 'text-start focus-ring')}>
        {content}
      </button>
    );
  }

  return <div className={frame}>{content}</div>;
}

/**
 * `DashboardOverview` — the Bento_Overview rendered at `/dashboard`.
 *
 * A 12-column Bento grid (`grid-auto-rows: 120px`, `gap: --space-md`) that
 * collapses to a single column below 768px. Card spans follow the design's
 * canonical template:
 *
 * - revenue  → span 6 / row 2
 * - recent   → span 6 / row 2
 * - products → span 4 / row 1
 * - wallet   → span 4 / row 1
 * - actions  → span 4 / row 1
 *
 * Numerals follow the dashboard policy: Persian digits in summary-card prose
 * via `<Num context="prose">` (Requirement 3.7).
 *
 * Requirements: 3.4, 3.5, 3.8, 3.9
 */
export function DashboardOverview({
  revenue,
  recentContent,
  productCount,
  wallet,
  quickActions = DEFAULT_QUICK_ACTIONS,
}: DashboardOverviewProps): JSX.Element {
  return (
    <div
      dir="rtl"
      className={cn(
        'grid grid-cols-1 gap-md',
        // 12-col Bento at ≥768px with explicit 120px auto-rows.
        'md:grid-cols-12 md:auto-rows-[120px]',
      )}
    >
      {/* Revenue summary — span 6 / row 2. */}
      <Card
        titleFa="درآمد کل"
        state={revenue.state}
        errorFa={revenue.errorFa}
        onRetry={revenue.onRetry}
        href="/dashboard/analytics"
        className="md:col-span-6 md:row-span-2"
        skeleton={
          <div className="flex flex-1 flex-col justify-center gap-sm">
            <SkeletonBar className="h-9 w-2/3" />
            <SkeletonBar className="h-5 w-1/3" />
          </div>
        }
      >
        <div className="flex flex-1 flex-col justify-center gap-xs">
          <p className="text-display font-black text-text-dark">
            {formatCurrencyIRR(revenue.payload?.amountToman ?? 0)}
          </p>
          {revenue.payload?.deltaPct != null && (
            <p
              className={cn(
                'flex items-center gap-xs text-body',
                revenue.payload.deltaPct >= 0 ? 'text-success' : 'text-danger',
              )}
            >
              <Icon
                name={revenue.payload.deltaPct >= 0 ? 'TrendingUp' : 'TrendingDown'}
                size="sm"
                aria-hidden
              />
              <span>
                <Num value={Math.abs(revenue.payload.deltaPct)} context="prose" />٪
                <span className="ps-xs text-muted-dark">نسبت به ماه گذشته</span>
              </span>
            </p>
          )}
        </div>
      </Card>

      {/* Recent content — span 6 / row 2. */}
      <Card
        titleFa="محتوای اخیر"
        state={recentContent.state}
        errorFa={recentContent.errorFa}
        onRetry={recentContent.onRetry}
        href="/dashboard/content"
        className="md:col-span-6 md:row-span-2"
        skeleton={
          <ul className="flex flex-1 flex-col gap-sm">
            <SkeletonBar className="h-6 w-full" />
            <SkeletonBar className="h-6 w-5/6" />
            <SkeletonBar className="h-6 w-4/6" />
          </ul>
        }
      >
        {recentContent.payload && recentContent.payload.items.length > 0 ? (
          <ul className="flex flex-1 flex-col gap-sm overflow-hidden">
            {recentContent.payload.items.slice(0, 4).map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-sm text-body text-text-dark"
              >
                <Icon name="FileText" size="sm" className="flex-none text-muted-dark" aria-hidden />
                <span className="truncate">{item.titleFa}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex flex-1 items-center text-body text-muted-dark">
            هنوز محتوایی منتشر نکرده‌اید.
          </p>
        )}
      </Card>

      {/* Product count — span 4 / row 1. */}
      <Card
        titleFa="تعداد محصولات"
        state={productCount.state}
        errorFa={productCount.errorFa}
        onRetry={productCount.onRetry}
        href="/dashboard/products"
        className="md:col-span-4"
        skeleton={<SkeletonBar className="h-9 w-1/2" />}
      >
        <p className="flex flex-1 items-center text-h1 font-black text-text-dark">
          <Num value={productCount.payload?.count ?? 0} context="prose" />
          <span className="ps-sm text-body font-medium text-muted-dark">محصول</span>
        </p>
      </Card>

      {/* Wallet balance — span 4 / row 1. */}
      <Card
        titleFa="موجودی کیف پول"
        state={wallet.state}
        errorFa={wallet.errorFa}
        onRetry={wallet.onRetry}
        href="/dashboard/wallet"
        className="md:col-span-4"
        skeleton={<SkeletonBar className="h-9 w-2/3" />}
      >
        <p className="flex flex-1 items-center text-h2 font-black text-text-dark">
          {formatCurrencyIRR(wallet.payload?.balanceToman ?? 0)}
        </p>
      </Card>

      {/* Quick actions — span 4 / row 1. Static link cluster, no load/error. */}
      <Card titleFa="اقدامات سریع" state="idle" className="md:col-span-4" skeleton={null}>
        <ul className="flex flex-1 flex-wrap content-center gap-sm">
          {quickActions.map((action) => (
            <li key={action.href}>
              <Link
                href={action.href}
                className="inline-flex items-center gap-xs rounded-md border border-white/10 bg-surface-2 px-sm py-xs text-body text-text-dark transition-colors duration-base ease-soft hover:border-brand-500/40 hover:bg-surface-2/70 focus-ring cursor-pointer"
              >
                <Icon name={action.icon} size="sm" aria-hidden />
                <span>{action.labelFa}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

export default DashboardOverview;
