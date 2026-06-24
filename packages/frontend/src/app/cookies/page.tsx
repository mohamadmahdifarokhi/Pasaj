import type { Metadata } from 'next';

import InfoPageLayout, { InfoSection } from '../../components/InfoPageLayout';

export const metadata: Metadata = {
  title: 'سیاست کوکی‌ها | پاساژ',
  description: 'نحوه استفاده پاساژ از کوکی‌ها و فناوری‌های مشابه',
};

// خرداد ۱۴۰۵ (Jalali) → Gregorian ISO for the Jalali "last updated" line.
const LAST_UPDATED_ISO = '2026-05-22';

export default function CookiesPage() {
  return (
    <InfoPageLayout titleFa="سیاست کوکی‌ها" lastUpdatedIso={LAST_UPDATED_ISO}>
      <p>پاساژ از کوکی‌ها و فناوری‌های مشابه برای ارائه و بهبود سرویس استفاده می‌کند.</p>

      <InfoSection title="کوکی چیست؟">
        <p>
          کوکی‌ها فایل‌های کوچکی هستند که روی دستگاه شما ذخیره می‌شوند و به ما کمک می‌کنند تا
          تجربه بهتری ارائه دهیم، شما را وارد حساب نگه داریم و عملکرد سایت را تحلیل کنیم.
        </p>
      </InfoSection>

      <InfoSection title="انواع کوکی‌هایی که استفاده می‌کنیم">
        <ul>
          <li><strong>ضروری:</strong> برای ورود به حساب و امنیت (مانند توکن نشست و CSRF).</li>
          <li><strong>عملکردی:</strong> برای ذخیره تنظیمات و ترجیحات شما.</li>
          <li><strong>تحلیلی:</strong> برای درک نحوه استفاده از سرویس و بهبود آن.</li>
        </ul>
      </InfoSection>

      <InfoSection title="مدیریت کوکی‌ها">
        <p>
          شما می‌توانید کوکی‌ها را از طریق تنظیمات مرورگر خود مدیریت یا حذف کنید. توجه داشته باشید
          که غیرفعال کردن کوکی‌های ضروری ممکن است باعث اختلال در ورود به حساب و عملکرد سایت شود.
        </p>
      </InfoSection>
    </InfoPageLayout>
  );
}
