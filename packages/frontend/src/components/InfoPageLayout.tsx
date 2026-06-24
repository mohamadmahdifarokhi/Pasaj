import { formatJalali } from '../lib/i18n/jalali';
import { cn } from '../lib/utils';

import styles from './InfoPageLayout.module.css';
import Footer from './landing/Footer';
import { FloatingHeader } from './navigation/FloatingHeader';

export interface InfoPageLayoutProps {
  /** Page title, rendered as the single <h1>. */
  titleFa?: string;
  /** ISO 8601 date; rendered as a Jalali "last updated" line when present. */
  lastUpdatedIso?: string;
  children: React.ReactNode;

  /**
   * @deprecated Legacy alias for {@link titleFa}. Kept so existing info pages
   * keep compiling until task 3.10 migrates them. Prefer `titleFa`.
   */
  title?: string;
  /**
   * @deprecated Legacy alias for {@link lastUpdatedIso} (free-form string).
   * Prefer the ISO-based `lastUpdatedIso`, which is formatted to Jalali in UI.
   */
  updatedAt?: string;
  /** @deprecated Legacy eyebrow label; ignored by the redesigned layout. */
  eyebrow?: string;
  /** @deprecated Legacy subtitle; render as body content instead. */
  subtitle?: string;
}

/**
 * Shared layout for static info pages (`/pricing`, `/help`, `/contact`,
 * `/terms`, `/privacy`, …).
 *
 * Composes a {@link FloatingHeader}, a centered `max-w-[820px]` content column
 * with fluid typography (`prose-pasaj`), `--space-2xl` section gaps, and
 * `--space-md` mobile inline padding, plus a {@link Footer}. An optional Jalali
 * "last updated" line is shown when `lastUpdatedIso` is provided.
 *
 * Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.7, 7.8
 * Design: "Static info pages → InfoPageLayout".
 */
export default function InfoPageLayout({
  titleFa,
  lastUpdatedIso,
  children,
  // Deprecated legacy props (back-compat for not-yet-migrated pages).
  title,
  updatedAt,
  subtitle,
}: InfoPageLayoutProps) {
  const heading = titleFa ?? title ?? '';
  const updatedLine = lastUpdatedIso ? formatJalali(lastUpdatedIso) : updatedAt;

  return (
    <>
      <FloatingHeader />
      <main className="mx-auto max-w-[820px] px-md md:px-lg pt-3xl pb-2xl">
        <h1 className="text-h1 font-bold text-text-dark mb-lg">{heading}</h1>
        {subtitle && <p className="text-muted-dark mb-md">{subtitle}</p>}
        {updatedLine && (
          <p className="text-muted-dark text-sm mb-xl">
            آخرین به‌روزرسانی: {updatedLine}
          </p>
        )}
        {/* Tag with the global `prose-pasaj` class (owned by globals.css) plus
            the co-located module so typography works before the global lands. */}
        <article className={cn('prose-pasaj', styles.prose)}>{children}</article>
      </main>
      <Footer />
    </>
  );
}

/** A titled section block for info pages. */
export function InfoSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      <div>{children}</div>
    </section>
  );
}
