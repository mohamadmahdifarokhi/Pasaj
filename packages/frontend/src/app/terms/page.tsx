import type { Metadata } from 'next';

import InfoPageLayout, { InfoSection } from '../../components/InfoPageLayout';

export const metadata: Metadata = {
  title: 'شرایط استفاده | پاساژ',
  description: 'شرایط و قوانین استفاده از پلتفرم پاساژ',
};

// خرداد ۱۴۰۵ (Jalali) → Gregorian ISO for the Jalali "last updated" line.
const LAST_UPDATED_ISO = '2026-05-22';

export default function TermsPage() {
  return (
    <InfoPageLayout titleFa="شرایط استفاده" lastUpdatedIso={LAST_UPDATED_ISO}>
      <p>
        با استفاده از پاساژ، شما با شرایط زیر موافقت می‌کنید. لطفاً آن‌ها را با دقت مطالعه کنید.
      </p>

      <InfoSection title="پذیرش شرایط">
        <p>
          با ثبت‌نام یا استفاده از خدمات پاساژ، شما این شرایط را پذیرفته‌اید. در صورت عدم موافقت،
          لطفاً از سرویس استفاده نکنید.
        </p>
      </InfoSection>

      <InfoSection title="حساب کاربری">
        <p>
          شما مسئول حفظ امنیت حساب و رمز عبور خود هستید. هرگونه فعالیت از طریق حساب شما بر عهده
          خودتان است. اطلاعات ارائه‌شده باید صحیح و به‌روز باشد.
        </p>
      </InfoSection>

      <InfoSection title="محتوای کاربران">
        <p>
          مسئولیت محتوای آپلودشده (تصاویر، ویدیوها و محصولات) بر عهده فروشنده است. محتوا نباید
          ناقض قوانین، حقوق دیگران یا «قوانین محتوا»ی پاساژ باشد. ما حق حذف محتوای متخلف را داریم.
        </p>
      </InfoSection>

      <InfoSection title="پرداخت‌ها و کیف پول">
        <p>
          هزینه سرویس‌های مبتنی بر مصرف (مانند سینک اینستاگرام و آپلود از طریق اینتگریشن) از کیف
          پول شما کسر می‌شود. شارژ کیف پول از طریق درگاه امن انجام می‌شود و مبالغ پس از پرداخت
          موفق اعمال می‌گردد.
        </p>
      </InfoSection>

      <InfoSection title="محدودیت مسئولیت">
        <p>
          پاساژ یک پلتفرم نمایش محتوا و محصول است و در معاملات مستقیم بین فروشنده و خریدار نقشی
          ندارد. مسئولیت کیفیت کالا و خدمات بر عهده فروشنده است.
        </p>
      </InfoSection>

      <InfoSection title="تغییر شرایط">
        <p>
          ممکن است این شرایط را به‌روزرسانی کنیم. تغییرات مهم از طریق پلتفرم اطلاع‌رسانی خواهد شد.
        </p>
      </InfoSection>
    </InfoPageLayout>
  );
}
