import type { Metadata } from 'next';

import InfoPageLayout, { InfoSection } from '../../components/InfoPageLayout';
import { Icon } from '../../components/ui/Icon';
import { SmartLink } from '../../components/ui/SmartLink';

export const metadata: Metadata = {
  title: 'راهنمای شروع و سوالات متداول | پاساژ',
  description: 'راهنمای شروع کار با پاساژ و پاسخ به پرسش‌های پرتکرار',
};

const STEPS = [
  { n: '۱', title: 'ثبت‌نام کنید', desc: 'با ایمیل و شماره موبایل خود یک حساب کاربری بسازید.' },
  { n: '۲', title: 'اینستاگرام را وصل کنید', desc: 'حساب اینستاگرام خود را تایید کنید تا بتوانید پست‌ها را سینک کنید.' },
  { n: '۳', title: 'محتوا و محصول اضافه کنید', desc: 'پست‌ها را سینک یا آپلود کنید و محصولات را به آن‌ها لینک کنید.' },
  { n: '۴', title: 'فروشگاه را به اشتراک بگذارید', desc: 'آدرس فروشگاه خود (pasaj.ir/username) را با مشتریان به اشتراک بگذارید.' },
];

const FAQS = [
  {
    q: 'پاساژ چیست؟',
    a: 'پاساژ یک بازار آنلاین محتوا و محصول است که به فروشگاه‌های اینستاگرامی کمک می‌کند محتوای خود را به فروشگاه آنلاین تبدیل کنند.',
  },
  {
    q: 'استفاده از پاساژ رایگان است؟',
    a: 'ثبت‌نام و ساخت فروشگاه رایگان است. برخی امکانات مبتنی بر مصرف مانند سینک اینستاگرام و آپلود از طریق اینتگریشن هزینه دارند که از کیف پول کسر می‌شود.',
  },
  {
    q: 'چطور اینستاگرام خود را تایید کنم؟',
    a: 'به بخش «اتصال اینستاگرام» در داشبورد بروید، نام کاربری خود را وارد کنید و کد تایید را در یک دایرکت به اکانت پاساژ ارسال کنید. ادمین آن را بررسی و تایید می‌کند.',
  },
  {
    q: 'چطور محصول را به محتوا لینک کنم؟',
    a: 'در بخش «محتوا»، روی هر پست گزینه «لینک کردن به محصول» را بزنید و محصول مورد نظر را انتخاب یا یک محصول جدید بسازید.',
  },
  {
    q: 'آیا می‌توانم آدرس فروشگاهم را تغییر دهم؟',
    a: 'بله، از بخش «تنظیمات فروشگاه» می‌توانید یوزرنیم (آدرس فروشگاه) خود را تغییر دهید.',
  },
];

export default function HelpPage() {
  return (
    <InfoPageLayout titleFa="راهنمای شروع">
      <p>در چند قدم ساده فروشگاه آنلاین خود را راه‌اندازی کنید.</p>

      {/* Getting started steps */}
      <InfoSection title="شروع در ۴ قدم">
        <div className="not-prose grid grid-cols-1 sm:grid-cols-2 gap-sm">
          {STEPS.map(s => (
            <div key={s.n} className="flex items-start gap-sm p-sm bg-surface-1 border border-surface-2 rounded-md">
              <div className="w-7 h-7 rounded-pill bg-brand-500 text-text-dark text-xs font-bold flex items-center justify-center flex-none">
                {s.n}
              </div>
              <div>
                <p className="text-text-dark text-sm font-bold mb-0.5">{s.title}</p>
                <p className="text-muted-dark text-xs leading-6">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </InfoSection>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-24">
        <h2>سوالات متداول</h2>
        <div className="not-prose space-y-2.5">
          {FAQS.map((f, i) => (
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

      <div className="not-prose mt-2xl pt-lg border-t border-surface-2 text-center">
        <p className="text-muted-dark text-sm mb-sm">پاسخ سوال خود را پیدا نکردید؟</p>
        <SmartLink
          href="/contact"
          className="inline-flex items-center gap-xs px-lg py-2.5 rounded-md bg-brand-500 text-text-dark text-sm font-bold shadow-md hover:bg-brand-600 transition-colors duration-base ease-soft"
        >
          تماس با ما
        </SmartLink>
      </div>
    </InfoPageLayout>
  );
}
