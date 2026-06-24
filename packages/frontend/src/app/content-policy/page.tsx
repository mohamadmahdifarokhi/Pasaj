import type { Metadata } from 'next';

import InfoPageLayout, { InfoSection } from '../../components/InfoPageLayout';

export const metadata: Metadata = {
  title: 'قوانین محتوا | پاساژ',
  description: 'دستورالعمل‌ها و قوانین مربوط به محتوای منتشرشده در پاساژ',
};

// خرداد ۱۴۰۵ (Jalali) → Gregorian ISO for the Jalali "last updated" line.
const LAST_UPDATED_ISO = '2026-05-22';

export default function ContentPolicyPage() {
  return (
    <InfoPageLayout titleFa="قوانین محتوا" lastUpdatedIso={LAST_UPDATED_ISO}>
      <p>
        برای حفظ یک فضای امن و حرفه‌ای، محتوای منتشرشده در پاساژ باید از این قوانین پیروی کند.
      </p>

      <InfoSection title="محتوای مجاز">
        <p>
          محتوای مرتبط با محصولات، خدمات و فعالیت فروشگاه شما مجاز است. تصاویر و ویدیوها باید
          کیفیت مناسب داشته و واقعی باشند.
        </p>
      </InfoSection>

      <InfoSection title="محتوای ممنوع">
        <ul>
          <li>محتوای غیرقانونی، مجرمانه یا تشویق به خشونت</li>
          <li>محتوای مستهجن، توهین‌آمیز یا تبعیض‌آمیز</li>
          <li>فروش کالاهای ممنوعه یا تقلبی</li>
          <li>نقض حق مالکیت معنوی و کپی‌رایت دیگران</li>
          <li>اطلاعات گمراه‌کننده یا کلاهبرداری</li>
        </ul>
      </InfoSection>

      <InfoSection title="گزارش و بررسی">
        <p>
          کاربران می‌توانند محتوای متخلف را گزارش کنند. تیم پاساژ گزارش‌ها را بررسی کرده و در صورت
          تخلف، محتوا را پنهان یا حذف می‌کند. محتوایی که چندین گزارش دریافت کند ممکن است به‌صورت
          خودکار تا زمان بررسی پنهان شود.
        </p>
      </InfoSection>

      <InfoSection title="تجدیدنظر">
        <p>
          اگر فکر می‌کنید محتوای شما اشتباهاً حذف شده است، می‌توانید درخواست تجدیدنظر ثبت کنید تا
          توسط تیم مدیریت مجدداً بررسی شود.
        </p>
      </InfoSection>
    </InfoPageLayout>
  );
}
