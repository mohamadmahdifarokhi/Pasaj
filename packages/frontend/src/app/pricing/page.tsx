import type { Metadata } from 'next';

import InfoPageLayout, { InfoSection } from '../../components/InfoPageLayout';
import { Icon } from '../../components/ui/Icon';
import { Num } from '../../components/ui/Num';
import { SmartLink } from '../../components/ui/SmartLink';

export const metadata: Metadata = {
  title: 'تعرفه‌ها | پاساژ',
  description: 'پلن‌های قیمت‌گذاری پاساژ — رایگان، حرفه‌ای و سازمانی. بدون هزینه پنهان.',
};

interface Plan {
  name: string;
  /** Numeric price for tabular rendering, or null for the custom tier. */
  price: number | null;
  /** Free-form label shown when there is no numeric price (e.g. "سفارشی"). */
  priceLabel?: string;
  period: string;
  description: string;
  features: string[];
  cta: string;
  href: string;
  popular: boolean;
}

const PLANS: Plan[] = [
  {
    name: 'رایگان',
    price: 0,
    period: 'برای همیشه',
    description: 'شروع کنید و امتحان کنید',
    features: ['تا ۵۰ محصول', 'فروشگاه با ساب‌دامین پاساژ', 'آپلود دستی محصولات', 'پشتیبانی ایمیلی'],
    cta: 'شروع رایگان',
    href: '/register',
    popular: false,
  },
  {
    name: 'حرفه‌ای',
    price: 149,
    period: 'هزار تومان / ماهانه',
    description: 'برای فروشگاه‌های در حال رشد',
    features: [
      'محصولات نامحدود',
      'دامنه اختصاصی',
      'آپلود خودکار از اینستاگرام',
      'تحلیل فروش پیشرفته',
      'پشتیبانی اولویت‌دار',
      'سفارشی‌سازی کامل برند',
    ],
    cta: 'شروع دوره آزمایشی',
    href: '/register',
    popular: true,
  },
  {
    name: 'سازمانی',
    price: null,
    priceLabel: 'سفارشی',
    period: 'تماس بگیرید',
    description: 'برای کسب‌وکارهای بزرگ',
    features: [
      'همه ویژگی‌های حرفه‌ای',
      'API اختصاصی',
      'مدیر حساب اختصاصی',
      'SLA تضمین‌شده',
      'یکپارچه‌سازی سفارشی',
      'آموزش تیم',
    ],
    cta: 'تماس با ما',
    href: '/contact',
    popular: false,
  },
];

const PRICING_FAQS = [
  { q: 'آیا می‌توانم پلن خود را تغییر دهم؟', a: 'بله، در هر زمان می‌توانید پلن خود را ارتقا یا لغو کنید. تغییرات بلافاصله اعمال می‌شوند.' },
  { q: 'آیا هزینه پنهانی وجود دارد؟', a: 'خیر. تعرفه‌ها شفاف هستند. تنها سرویس‌های مبتنی بر مصرف (مانند سینک اینستاگرام) جداگانه از کیف پول کسر می‌شوند.' },
  { q: 'روش پرداخت چگونه است؟', a: 'پرداخت از طریق درگاه امن زرین‌پال انجام می‌شود و مبلغ به کیف پول شما اضافه می‌گردد.' },
];

export default function PricingPage() {
  return (
    <InfoPageLayout titleFa="پلن مناسب کسب‌وکار شما">
      <p>بدون هزینه پنهان. هر زمان می‌توانید ارتقا دهید یا لغو کنید.</p>

      {/* Pricing cards */}
      <div className="not-prose grid grid-cols-1 md:grid-cols-3 gap-md mb-2xl">
        {PLANS.map(plan => (
          <div
            key={plan.name}
            className={`relative flex flex-col rounded-lg p-lg transition-colors duration-base ease-soft ${
              plan.popular
                ? 'bg-surface-2 border-2 border-brand-500 shadow-lg'
                : 'bg-surface-1 border border-surface-2'
            }`}
          >
            {plan.popular && (
              <span className="absolute -top-3 end-1/2 translate-x-1/2 bg-brand-500 text-text-dark text-[11px] font-bold px-sm py-xs rounded-pill shadow-md">
                محبوب‌ترین
              </span>
            )}

            <h3 className="text-h3 font-bold text-text-dark mb-1">{plan.name}</h3>
            <p className="text-muted-dark text-xs mb-md">{plan.description}</p>

            <div className="mb-lg flex items-baseline gap-xs">
              <span className="text-3xl font-black text-text-dark">
                {plan.price !== null ? <Num value={plan.price} context="tabular" /> : plan.priceLabel}
              </span>
              <span className="text-muted-dark text-xs">{plan.period}</span>
            </div>

            <ul className="space-y-2.5 mb-lg flex-1">
              {plan.features.map(f => (
                <li key={f} className="flex items-center gap-2.5 text-muted-dark text-sm">
                  <Icon name="Check" size="xs" className="text-brand-500 flex-none" />
                  {f}
                </li>
              ))}
            </ul>

            <SmartLink
              href={plan.href}
              className={`block text-center py-3 rounded-md font-bold text-sm transition-colors duration-base ease-soft ${
                plan.popular
                  ? 'bg-brand-500 text-text-dark shadow-md hover:bg-brand-600'
                  : 'bg-surface-2 border border-surface-2 text-text-dark hover:bg-surface-1'
              }`}
            >
              {plan.cta}
            </SmartLink>
          </div>
        ))}
      </div>

      {/* Note about usage-based pricing */}
      <InfoSection title="هزینه‌های مبتنی بر مصرف">
        <p>
          علاوه بر پلن اشتراک، برخی امکانات بر اساس میزان استفاده هزینه دارند که از کیف پول شما
          کسر می‌شوند — مانند سینک پست‌های اینستاگرام و آپلود از طریق اینتگریشن. این هزینه‌ها شفاف
          بوده و پیش از انجام عملیات به شما نمایش داده می‌شوند.
        </p>
      </InfoSection>

      {/* FAQ */}
      <section>
        <h2>سوالات متداول درباره تعرفه‌ها</h2>
        <div className="not-prose space-y-2.5">
          {PRICING_FAQS.map((f, i) => (
            <details key={i} className="group bg-surface-1 border border-surface-2 rounded-md overflow-hidden">
              <summary className="flex items-center justify-between gap-sm px-md py-3 cursor-pointer text-sm font-bold text-text-dark hover:bg-surface-2 transition-colors duration-base ease-soft">
                {f.q}
                <Icon
                  name="ChevronDown"
                  size="xs"
                  className="text-muted-dark group-open:rotate-180 transition-transform duration-base ease-soft flex-none"
                />
              </summary>
              <div className="px-md pb-md text-muted-dark text-xs leading-7">{f.a}</div>
            </details>
          ))}
        </div>
      </section>
    </InfoPageLayout>
  );
}
