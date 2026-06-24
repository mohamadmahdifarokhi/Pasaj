# پیاده‌سازی ویژگی‌های جدید — خلاصه کامل

## ۱. صفحه اصلی — سبک Instagram Explore

**فایل‌های جدید:**
- `packages/frontend/src/components/ExploreGrid.tsx` — گرید با اندازه‌های متنوع
- `packages/frontend/src/components/landing/ExploreSection.tsx` — بخش Explore در صفحه اصلی

**ویژگی‌ها:**
- الگوی تکرارشونده ۷ آیتمی: normal / normal / tall / wide / normal / normal / large
- Hover overlay با تعداد بازدید و تعداد محصولات
- نشانگر ویدیو و تگ محصول
- Infinite scroll با IntersectionObserver
- کاملاً ریسپانسیو (موبایل: ۳ ستون، دسکتاپ: ۴ ستون)

---

## ۲. جستجوی هوشمند + فیلتر سبک دیجی‌کالا

**فایل‌های جدید:**
- `packages/frontend/src/components/SmartSearch.tsx`

**ویژگی‌ها:**
- Autocomplete با debounce 150ms
- فیلتر نوع محتوا (همه / محتوا / محصولات)
- فیلتر دسته‌بندی با facets از Typesense
- فیلتر محدوده قیمت (۴ بازه از پیش تعریف‌شده)
- مرتب‌سازی: مرتبط‌ترین / جدیدترین / پربازدیدترین / ارزان‌ترین / گران‌ترین
- نمایش تعداد نتایج و برچسب‌های فیلتر فعال
- پاک کردن همه فیلترها با یک کلیک
- Load more pagination

---

## ۳. صفحه فروشگاه — سبک Instagram

**فایل‌های جدید:**
- `packages/frontend/src/components/StorefrontExplore.tsx`

**تغییرات:**
- `packages/frontend/src/app/[username]/page.tsx` — جایگزینی ContentGrid با StorefrontExplore

**ویژگی‌ها:**
- گرید ۳ ستونه با اندازه‌های متنوع (tall / wide / normal)
- نوار جستجو در بالای صفحه
- Hover overlay با بازدید و تعداد محصولات
- نشانگر ویدیو، مدت زمان، و تگ محصول
- Infinite scroll

---

## ۴. داشبورد — آپلود مستقیم + صورت‌حساب اینتگریشن

**فایل‌های جدید/تغییریافته:**
- `packages/frontend/src/app/dashboard/content/page.tsx` — بازنویسی کامل
- `packages/frontend/src/app/dashboard/page.tsx` — آمار واقعی + بنر محتوای لینک‌نشده

**ویژگی‌ها:**
- دکمه "آپلود محتوا" برای همه کاربران
- مودال آپلود با دو حالت: مستقیم (رایگان) و اینتگریشن (از کیف پول)
- پیش‌نمایش هزینه قبل از آپلود
- نوار پیشرفت آپلود chunked
- بنر هشدار محتوای لینک‌نشده
- مودال لینک کردن محتوا به محصول با جستجو
- نمایش منبع محتوا (آپلود / اینستاگرام / اسکرپ)

---

## ۵. کیف پول کاربر

**فایل‌های جدید:**
- `packages/backend/src/schemas/wallet.schema.ts`
- `packages/backend/src/wallet/wallet.service.ts`
- `packages/backend/src/wallet/wallet.controller.ts`
- `packages/backend/src/wallet/wallet.module.ts`
- `packages/frontend/src/app/dashboard/wallet/page.tsx`

**API endpoints:**
- `GET /api/wallet` — موجودی
- `GET /api/wallet/transactions` — تاریخچه
- `POST /api/wallet/top-up` — شارژ
- `GET /api/wallet/preview-cost?sizeBytes=...` — پیش‌نمایش هزینه
- `GET /api/wallet/pricing` — تعرفه‌ها
- `POST /api/wallet/admin/pricing` — ویرایش تعرفه (ادمین)

---

## ۶. تنظیمات قیمت‌گذاری ادمین

**فایل‌های جدید:**
- `packages/backend/src/schemas/pricing-config.schema.ts`
- `packages/frontend/src/app/admin/pricing/page.tsx`

**ویژگی‌ها:**
- تعریف تیرهای قیمت‌گذاری بر اساس حجم فایل
- حداقل هزینه هر فایل
- سهمیه آپلود رایگان ماهانه
- نرخ اضافه‌مصرف فضا
- فعال/غیرفعال کردن صورت‌حساب اینتگریشن
- جدول پیش‌نمایش هزینه‌ها

---

## ۷. معماری ۳ مسیر همگام‌سازی اینستاگرام

**فایل‌های جدید:**
- `packages/backend/src/storage/storage-abstraction.service.ts`
- `packages/backend/src/storage/github-sync.scheduler.ts`

**مسیرها:**
1. **مسیر اصلی (آروان):** VPS خارجی → آروان S3 → سرور داخلی فقط URL می‌خواند
2. **مسیر پشتیبان (گیت‌هاب):** VPS → GitHub commit → git pull هر ۶ ساعت
3. **مسیر اضطراری (دستی):** آپلود مستقیم از پنل ادمین

**API:**
- `GET /api/storage/system-status` — وضعیت مسیر فعال (ادمین)

---

## ۸. صفحه محصول (اختیاری)

**فایل‌های جدید:**
- `packages/backend/src/schemas/product-page.schema.ts`
- `packages/backend/src/products/product-page.service.ts`
- `packages/backend/src/products/product-page.controller.ts`
- `packages/frontend/src/app/products/[productId]/page.tsx`
- `packages/frontend/src/app/dashboard/products/[productId]/page-editor/page.tsx`

**ویژگی‌ها:**
- توضیحات کامل (rich text)
- جدول مشخصات فنی
- سوالات متداول (accordion)
- تصاویر اضافی
- تنظیمات سئو
- محتوای مرتبط با محصول در پایین صفحه
- ویرایشگر با ۴ تب: محتوا / مشخصات / سوالات / سئو

**API:**
- `GET /api/products/:id/page` — صفحه محصول + محتوای مرتبط
- `POST /api/products/:id/page` — ایجاد/ویرایش صفحه
- `DELETE /api/products/:id/page` — حذف صفحه
- `GET /api/products/:id/page/related-content` — محتوای مرتبط

---

## ۹. RabbitMQ

**فایل‌های جدید:**
- `packages/backend/src/queue/rabbitmq.service.ts`

**صف‌ها:**
- `instagram.sync` — توزیع کارهای همگام‌سازی
- `content.process` — پردازش محتوا
- `wallet.charge` — رویداد کسر از کیف پول
- `content.link_reminder` — یادآوری لینک کردن محتوا
- `product.index` — ایندکس محصول
- `content.index` — ایندکس محتوا
- `replication.sync` — همگام‌سازی بین سرورها

**ویژگی‌ها:**
- Fallback به in-memory queue اگر RabbitMQ در دسترس نباشد
- Reconnect خودکار با تأخیر ۵ ثانیه
- Dead-letter برای پیام‌های ناموفق
- پس از import اینستاگرام: رویداد کسر کیف پول + یادآوری لینک محتوا

---

## ۱۰. اسکریپت تست صفحه کاربر

**فایل جدید:**
- `scripts/test-user-page.ts`

**استفاده:**
```bash
npx ts-node scripts/test-user-page.ts <userId>
npx ts-node scripts/test-user-page.ts <userId> --verbose
npx ts-node scripts/test-user-page.ts <userId> --username myuser
```

**تست‌ها:**
1. اطلاعات کاربر
2. وجود storefront
3. لیست محتوا
4. کیفیت محتوا (thumbnail، لینک محصول، وضعیت)
5. دسترسی به URL‌های media
6. محصولات
7. سرعت جستجو (هدف: ≤200ms)
8. کیف پول
9. سرعت بارگذاری صفحه frontend (هدف: ≤2s)

---

## متغیرهای محیطی جدید

```env
# RabbitMQ (اختیاری — fallback به in-memory)
RABBITMQ_URL=amqp://localhost:5672

# مسیر پشتیبان گیت‌هاب
GITHUB_LOCAL_REPO_PATH=/data/instagram-sync

# آروان
ARVAN_ENDPOINT=https://s3.ir-thr-at1.arvanstorage.ir
```
