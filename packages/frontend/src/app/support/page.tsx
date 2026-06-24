import type { Metadata } from 'next';

import InfoPageLayout, { InfoSection } from '../../components/InfoPageLayout';
import { SmartLink } from '../../components/ui/SmartLink';

export const metadata: Metadata = {
  title: 'گزارش مشکل | پاساژ',
  description: 'گزارش مشکلات فنی و دریافت پشتیبانی در پاساژ',
};

export default function SupportPage() {
  return (
    <InfoPageLayout titleFa="گزارش مشکل">
      <p>اگر با مشکلی فنی روبه‌رو شده‌اید، این راهنما به شما کمک می‌کند سریع‌تر به نتیجه برسید.</p>

      <InfoSection title="قبل از گزارش">
        <p>پیش از ثبت گزارش، این موارد را بررسی کنید — اغلب مشکلات با همین مراحل حل می‌شوند:</p>
        <ul>
          <li>صفحه را یک‌بار رفرش کنید (Ctrl/Cmd + R).</li>
          <li>از آخرین نسخه مرورگر استفاده کنید.</li>
          <li>اتصال اینترنت خود را بررسی کنید.</li>
          <li>اگر تازه تغییری اعمال کرده‌اید، چند دقیقه صبر کنید تا اعمال شود.</li>
        </ul>
      </InfoSection>

      <InfoSection title="هنگام گزارش، این اطلاعات را بفرستید">
        <ul>
          <li>توضیح دقیق مشکل و کاری که انجام می‌دادید</li>
          <li>آدرس صفحه‌ای که مشکل در آن رخ داده</li>
          <li>نام کاربری یا ایمیل حساب شما</li>
          <li>در صورت امکان، یک اسکرین‌شات از مشکل</li>
        </ul>
      </InfoSection>

      <InfoSection title="ارسال گزارش">
        <p>
          گزارش خود را از طریق صفحه «تماس با ما» یا مستقیماً به ایمیل{' '}
          <SmartLink href="mailto:support@pasaj.ir">support@pasaj.ir</SmartLink>{' '}
          ارسال کنید. معمولاً ظرف ۲۴ ساعت پاسخ می‌دهیم.
        </p>
      </InfoSection>

      <div className="not-prose mt-2xl pt-lg border-t border-surface-2 flex flex-wrap gap-sm">
        <SmartLink
          href="/contact"
          className="inline-flex items-center gap-xs px-lg py-2.5 rounded-md bg-brand-500 text-text-dark text-sm font-bold shadow-md hover:bg-brand-600 transition-colors duration-base ease-soft"
        >
          ثبت گزارش
        </SmartLink>
        <SmartLink
          href="/status"
          className="inline-flex items-center gap-xs px-lg py-2.5 rounded-md bg-surface-1 border border-surface-2 text-text-dark hover:bg-surface-2 text-sm transition-colors duration-base ease-soft"
        >
          مشاهده وضعیت سرویس
        </SmartLink>
      </div>
    </InfoPageLayout>
  );
}
