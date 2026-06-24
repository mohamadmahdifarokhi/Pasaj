# API پاساژ — نسخه ۱ (v1)

راهنمای جامع API یکپارچه پاساژ برای کاربران Enterprise.

---

## احراز هویت

همه endpoint‌های `/api/v1/*` نیاز به کلید API دارند.

### دریافت کلید API

ابتدا از طریق داشبورد پاساژ (یا endpoint زیر) یک کلید API بسازید:

```
POST /api/api-keys
Authorization: Cookie (JWT session)
Content-Type: application/json

{
  "name": "My Integration Key"
}
```

پاسخ:
```json
{
  "id": "64f1a2b3c4d5e6f7a8b9c0d1",
  "key": "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2",
  "keyPrefix": "a1b2c3d4",
  "name": "My Integration Key",
  "createdAt": "2026-05-22T10:00:00.000Z",
  "message": "کلید API با موفقیت ایجاد شد. این کلید را در جای امنی ذخیره کنید."
}
```

> ⚠️ کلید کامل فقط یک‌بار نمایش داده می‌شود. آن را در جای امنی ذخیره کنید.

### استفاده از کلید API

کلید را در هدر `Authorization` با فرمت Bearer ارسال کنید:

```
Authorization: Bearer <your-api-key>
```

مثال:
```bash
curl -H "Authorization: Bearer a1b2c3d4..." https://api.pasaj.ir/api/v1/content
```

---

## محدودیت نرخ (Rate Limiting)

| محدودیت | مقدار |
|---------|-------|
| حداکثر درخواست در ساعت | ۱۰۰۰ |
| پنجره زمانی | ۱ ساعت |

### هدرهای پاسخ

هر پاسخ شامل این هدرها است:

```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 987
X-RateLimit-Reset: 1716375600
```

### خطای ۴۲۹

وقتی محدودیت نرخ رد شود:

```json
{
  "statusCode": 429,
  "message": "محدودیت تعداد درخواست‌ها. لطفاً بعداً دوباره امتحان کنید",
  "retryAfter": 1847
}
```

---

## مدیریت محتوا — `/api/v1/content`

### دریافت لیست محتوا

```
GET /api/v1/content
Authorization: Bearer <key>
```

پارامترهای Query:
| پارامتر | نوع | پیش‌فرض | توضیح |
|---------|-----|---------|-------|
| `page` | number | 1 | شماره صفحه |
| `limit` | number | 20 | تعداد در صفحه (حداکثر ۱۰۰) |
| `status` | string | — | `processing`, `ready`, `failed` |
| `visibility` | string | — | `public`, `private`, `unlisted` |

پاسخ نمونه:
```json
{
  "data": [
    {
      "id": "64f1a2b3c4d5e6f7a8b9c0d1",
      "type": "video",
      "title": "ویدیوی معرفی محصول",
      "status": "ready",
      "visibility": "public",
      "analytics": { "views": 150, "uniqueViews": 120 },
      "createdAt": "2026-05-01T10:00:00.000Z"
    }
  ],
  "pagination": { "total": 45, "page": 1, "limit": 20, "hasMore": true }
}
```

### دریافت محتوای خاص

```
GET /api/v1/content/:id
Authorization: Bearer <key>
```

### بروزرسانی محتوا

```
PUT /api/v1/content/:id
Authorization: Bearer <key>
Content-Type: application/json

{
  "title": "عنوان جدید",
  "description": "توضیحات به‌روز شده",
  "tags": ["تگ۱", "تگ۲"],
  "visibility": "public"
}
```

### حذف محتوا

```
DELETE /api/v1/content/:id
Authorization: Bearer <key>
```

---

## مدیریت محصولات — `/api/v1/products`

### دریافت لیست محصولات

```
GET /api/v1/products?page=1&limit=20&status=active
Authorization: Bearer <key>
```

### ایجاد محصول

```
POST /api/v1/products
Authorization: Bearer <key>
Content-Type: application/json

{
  "name": "تی‌شرت پنبه‌ای",
  "description": "تی‌شرت باکیفیت از جنس پنبه ۱۰۰٪",
  "price": 350000,
  "currency": "IRR",
  "category": "پوشاک",
  "tags": ["تی‌شرت", "مردانه"],
  "status": "active"
}
```

### بروزرسانی محصول

```
PUT /api/v1/products/:id
Authorization: Bearer <key>
Content-Type: application/json

{
  "price": 380000,
  "status": "active"
}
```

### حذف محصول

```
DELETE /api/v1/products/:id
Authorization: Bearer <key>
```

### اتصال محصول به محتوا

```
POST /api/v1/products/:id/link
Authorization: Bearer <key>
Content-Type: application/json

{
  "contentId": "64f1a2b3c4d5e6f7a8b9c0d2",
  "timestamp": 15.5,
  "position": { "x": 45, "y": 60 }
}
```

---

## آنالیتیکس — `/api/v1/analytics`

### خلاصه کلی

```
GET /api/v1/analytics/overview?days=30
Authorization: Bearer <key>
```

پاسخ نمونه:
```json
{
  "period": { "days": 30 },
  "summary": {
    "totalViews": 1250,
    "uniqueViews": 890,
    "productClicks": 145,
    "engagementRate": 0.116
  },
  "trafficSources": [
    { "source": "instagram", "count": 750, "percentage": 60 },
    { "source": "direct", "count": 350, "percentage": 28 }
  ]
}
```

### آنالیتیکس محتوا

```
GET /api/v1/analytics/content/:id?days=30
Authorization: Bearer <key>
```

### آنالیتیکس محصول

```
GET /api/v1/analytics/product/:id?days=30
Authorization: Bearer <key>
```

### آنالیتیکس روزانه

```
GET /api/v1/analytics/daily?days=7
Authorization: Bearer <key>
```

---

## کدهای خطا

| کد | معنا |
|----|------|
| `400` | درخواست نامعتبر |
| `401` | کلید API وجود ندارد یا فرمت نادرست است |
| `403` | کلید API نامعتبر، لغو‌شده، یا اشتراک Enterprise ندارید |
| `404` | منبع یافت نشد |
| `429` | محدودیت نرخ رد شده |
| `500` | خطای داخلی سرور |

---

## نسخه‌بندی API

API از پیشوند `/v1/` برای نسخه‌بندی استفاده می‌کند. تغییرات شکننده (breaking changes) باعث افزایش نسخه اصلی (`/v2/`) می‌شوند. نسخه‌های قدیمی‌تر حداقل ۶ ماه پس از معرفی نسخه جدید پشتیبانی می‌شوند.

---

## نیازمندی‌های اشتراک

دسترسی به API نیاز به اشتراک **Enterprise** دارد. با تیم فروش پاساژ تماس بگیرید.

---

## پشتیبانی

- ایمیل: api@pasaj.ir
- مستندات: https://docs.pasaj.ir/api/v1
