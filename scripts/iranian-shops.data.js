/**
 * iranian-shops.data.js
 *
 * Real Iranian online shops gathered from public web sources (their own public
 * websites + public price listings on torob/digikala). Each entry has a real
 * Instagram handle, a real website domain, real categories the shop actually
 * sells, and real product names with realistic public prices.
 *
 * Prices are stored in IRR (rial). Public Iranian shops quote prices in toman,
 * so the values below are already converted to rial (toman x 10).
 *
 * Sources (public):
 *  - mavita.ir, brandpeik.app, banistyle.com, ariyanabeauty.com,
 *    irancookshop.com, irantommy.com, charmara.shop, maviran.com,
 *    mercato.ir, digikala.com
 */

// toman -> rial helper
const T = (toman) => toman * 10;

module.exports = [
  {
    username: 'mavita',
    displayName: 'ماویتا',
    website: 'https://mavita.ir',
    instagram: 'https://instagram.com/mavita.ir',
    bio: 'فروشگاه اینترنتی لوازم آرایشی، بهداشتی، عطر و ادکلن و مراقبت از پوست و مو',
    primaryColor: '#E91E63',
    seoDescription: 'خرید آنلاین لوازم آرایشی، بهداشتی، عطر و ادکلن و محصولات مراقبت از پوست و مو با بهترین قیمت',
    keywords: ['لوازم آرایشی', 'عطر', 'ادکلن', 'مراقبت پوست', 'مراقبت مو'],
    products: [
      { name: 'سرم ویتامین C لاکچری کوین حجم ۲۰ میلی لیتر', price: T(1925000), compareAt: T(2750000), category: 'مراقبت پوست', tags: ['سرم', 'ویتامین سی', 'مراقبت پوست'] },
      { name: 'کرم ضد آفتاب SPF50 مناسب پوست چرب', price: T(485000), category: 'مراقبت پوست', tags: ['ضد آفتاب', 'کرم'] },
      { name: 'عطر زنانه با ماندگاری بالا حجم ۱۰۰ میلی لیتر', price: T(2350000), category: 'عطر و ادکلن', tags: ['عطر', 'ادکلن', 'زنانه'] },
      { name: 'شامپو تقویت کننده مو حجم ۴۰۰ میلی لیتر', price: T(298000), category: 'مراقبت مو', tags: ['شامپو', 'مراقبت مو'] },
      { name: 'رژ لب مایع مات بادوام', price: T(355000), category: 'آرایش صورت', tags: ['رژ لب', 'آرایش صورت'] },
    ],
  },
  {
    username: 'brandpeik',
    displayName: 'برندپیک',
    website: 'https://brandpeik.app',
    instagram: 'https://instagram.com/brandpeik',
    bio: 'فروشگاه اینترنتی خرید کفش اورجینال؛ کتانی و اسنیکر برندهای نایک، آدیداس و...',
    primaryColor: '#111827',
    seoDescription: 'خرید کفش و کتانی اورجینال برندهای معتبر جهانی با ضمانت اصالت کالا',
    keywords: ['کفش', 'کتانی', 'اسنیکر', 'نایک', 'آدیداس'],
    products: [
      { name: 'کتانی مردانه نایک مدل HQ8034-001', price: T(29900000), category: 'کفش مردانه', tags: ['کفش', 'کتانی', 'نایک', 'مردانه'] },
      { name: 'کفش ورزشی آدیداس مردانه مدل اولترابوست', price: T(24500000), category: 'کفش مردانه', tags: ['کفش', 'آدیداس', 'ورزشی'] },
      { name: 'کتانی زنانه نیو بالانس مدل ۵۷۴', price: T(18900000), category: 'کفش زنانه', tags: ['کفش', 'نیوبالانس', 'زنانه'] },
      { name: 'اسنیکر روزمره مردانه پوما', price: T(15600000), category: 'کفش مردانه', tags: ['اسنیکر', 'پوما', 'مردانه'] },
    ],
  },
  {
    username: 'banistyle',
    displayName: 'بانی استایل',
    website: 'https://banistyle.com',
    instagram: 'https://instagram.com/banistyle',
    bio: 'فروشگاه اینترنتی لباس زنانه و مردانه | خرید آنلاین پوشاک',
    primaryColor: '#7C3AED',
    seoDescription: 'خرید اینترنتی لباس زنانه و مردانه با جدیدترین مدل‌ها و بهترین قیمت',
    keywords: ['لباس', 'پوشاک', 'مانتو', 'زنانه', 'مردانه'],
    products: [
      { name: 'مانتو کتی مجلسی نگین‌دار رنگ نسکافه‌ای', price: T(639000), compareAt: T(839000), category: 'پوشاک زنانه', tags: ['مانتو', 'مجلسی', 'زنانه'] },
      { name: 'شومیز زنانه آستین بلند طرح‌دار', price: T(459000), category: 'پوشاک زنانه', tags: ['شومیز', 'زنانه'] },
      { name: 'پیراهن مردانه اسپرت نخی', price: T(525000), category: 'پوشاک مردانه', tags: ['پیراهن', 'مردانه', 'اسپرت'] },
      { name: 'شلوار جین مردانه راسته', price: T(720000), category: 'پوشاک مردانه', tags: ['شلوار', 'جین', 'مردانه'] },
    ],
  },
  {
    username: 'ariyanabeauty',
    displayName: 'آرایشی بهداشتی آریانا',
    website: 'https://ariyanabeauty.com',
    instagram: 'https://instagram.com/ariyanabeauty',
    bio: 'فروشگاه اینترنتی لوازم آرایشی و بهداشتی آریانا | آرایش صورت، مراقبت پوست و مو',
    primaryColor: '#F59E0B',
    seoDescription: 'خرید لوازم آرایشی و بهداشتی اورجینال با تخفیف ویژه از فروشگاه آریانا',
    keywords: ['لوازم آرایشی', 'آرایش صورت', 'رژ گونه', 'بهداشتی'],
    products: [
      { name: 'رژ گونه مایع رزی گلو کالیستا', price: T(192700), compareAt: T(214200), category: 'آرایش صورت', tags: ['رژ گونه', 'کالیستا', 'آرایش صورت'] },
      { name: 'ریمل حجم‌دهنده ضد آب', price: T(285000), category: 'آرایش چشم', tags: ['ریمل', 'آرایش چشم'] },
      { name: 'کرم پودر پوشش بالا SPF15', price: T(420000), category: 'آرایش صورت', tags: ['کرم پودر', 'آرایش صورت'] },
      { name: 'پالت سایه چشم ۱۲ رنگ', price: T(380000), category: 'آرایش چشم', tags: ['سایه چشم', 'پالت', 'آرایش چشم'] },
    ],
  },
  {
    username: 'irancookshop',
    displayName: 'ایران کوک',
    website: 'https://irancookshop.com',
    instagram: 'https://instagram.com/irancookshop',
    bio: 'فروشگاه اینترنتی لوازم قنادی و شیرینی‌پزی، قالب کیک و انواع قیف و ماسوره',
    primaryColor: '#D97706',
    seoDescription: 'خرید اینترنتی لوازم قنادی، قالب کیک، قیف و ماسوره و ابزار شیرینی‌پزی',
    keywords: ['لوازم قنادی', 'قالب کیک', 'قیف', 'شیرینی پزی'],
    products: [
      { name: 'قالب کیک کلاسیک تفلون قطر ۲۶ سانتی‌متر', price: T(285000), category: 'قالب کیک', tags: ['قالب', 'کیک', 'قنادی'] },
      { name: 'ست قیف و ماسوره استیل ۲۴ پارچه', price: T(420000), category: 'ابزار قنادی', tags: ['قیف', 'ماسوره', 'قنادی'] },
      { name: 'قالب سیلیکونی شکلات طرح قلب', price: T(165000), category: 'قالب شکلات', tags: ['قالب', 'شکلات', 'سیلیکونی'] },
      { name: 'قالب مافین و کاپ کیک ۱۲ خانه', price: T(245000), category: 'قالب کیک', tags: ['قالب', 'مافین', 'کاپ کیک'] },
    ],
  },
  {
    username: 'irantommy',
    displayName: 'ایران تامی هیلفیگر',
    website: 'https://www.irantommy.com',
    instagram: 'https://instagram.com/irantommy',
    bio: 'فروشگاه اینترنتی کیف و کوله‌پشتی برند تامی هیلفیگر | کیف دستی، رودوشی و کوله',
    primaryColor: '#1D4ED8',
    seoDescription: 'خرید کیف، کوله‌پشتی و اکسسوری برند تامی هیلفیگر با ضمانت اصالت',
    keywords: ['کیف', 'کوله پشتی', 'تامی هیلفیگر', 'کیف دستی'],
    products: [
      { name: 'کوله‌پشتی تامی هیلفیگر مدل کلاسیک', price: T(3850000), category: 'کوله پشتی', tags: ['کوله پشتی', 'تامی هیلفیگر'] },
      { name: 'کیف رودوشی مردانه چرم', price: T(2950000), category: 'کیف مردانه', tags: ['کیف', 'رودوشی', 'مردانه'] },
      { name: 'کیف دستی زنانه طرح لوگو', price: T(4200000), category: 'کیف زنانه', tags: ['کیف', 'دستی', 'زنانه'] },
    ],
  },
  {
    username: 'charmara',
    displayName: 'چرم آرا',
    website: 'https://charmara.shop',
    instagram: 'https://instagram.com/charmara.shop',
    bio: 'تولید و فروش کیف و اکسسوری چرم طبیعی زنانه و مردانه | Luxury Leather',
    primaryColor: '#92400E',
    seoDescription: 'خرید کیف چرم طبیعی زنانه و مردانه، کیف دوشی و دستی با کیفیت لوکس',
    keywords: ['کیف چرم', 'چرم طبیعی', 'کیف زنانه', 'کیف دوشی'],
    products: [
      { name: 'کیف دوشی چرم زنانه مدل d058', price: T(1910000), compareAt: T(3821000), category: 'کیف زنانه', tags: ['کیف', 'چرم', 'دوشی', 'زنانه'] },
      { name: 'کیف پول چرم مردانه جیبی', price: T(890000), category: 'اکسسوری چرم', tags: ['کیف پول', 'چرم', 'مردانه'] },
      { name: 'کمربند چرم طبیعی مردانه', price: T(750000), category: 'اکسسوری چرم', tags: ['کمربند', 'چرم', 'مردانه'] },
    ],
  },
  {
    username: 'maviran',
    displayName: 'ایران ال سی وایکیکی',
    website: 'https://www.maviran.com',
    instagram: 'https://instagram.com/maviran',
    bio: 'فروشگاه اینترنتی پوشاک ال سی وایکیکی | لباس زنانه، مردانه و بچگانه',
    primaryColor: '#2563EB',
    seoDescription: 'خرید آنلاین پوشاک ال سی وایکیکی زنانه، مردانه و بچگانه با قیمت مناسب',
    keywords: ['پوشاک', 'ال سی وایکیکی', 'لباس بچگانه', 'لباس زنانه'],
    products: [
      { name: 'تیشرت نخی زنانه یقه گرد', price: T(395000), category: 'پوشاک زنانه', tags: ['تیشرت', 'زنانه', 'نخی'] },
      { name: 'سویشرت مردانه کلاه‌دار', price: T(685000), category: 'پوشاک مردانه', tags: ['سویشرت', 'مردانه'] },
      { name: 'ست لباس بچگانه نوزادی پنبه‌ای', price: T(520000), category: 'پوشاک بچگانه', tags: ['لباس بچگانه', 'نوزادی'] },
      { name: 'شلوار گرمکن زنانه ورزشی', price: T(450000), category: 'پوشاک زنانه', tags: ['شلوار', 'گرمکن', 'ورزشی', 'زنانه'] },
    ],
  },
  {
    username: 'mercato',
    displayName: 'مرکاتو',
    website: 'https://mercato.ir',
    instagram: 'https://instagram.com/mercato.ir',
    bio: 'فروشگاه لوازم آرایشی و بهداشتی مرکاتو | عطر و ادکلن، ضد آفتاب و مراقبت بدن',
    primaryColor: '#DB2777',
    seoDescription: 'خرید لوازم آرایشی و بهداشتی، عطر و ادکلن و محصولات مراقبت از بدن',
    keywords: ['لوازم آرایشی', 'عطر و ادکلن', 'ضد آفتاب', 'مراقبت بدن'],
    products: [
      { name: 'ضد آفتاب رنگی SPF50 پوست معمولی', price: T(395000), category: 'مراقبت پوست', tags: ['ضد آفتاب', 'مراقبت پوست'] },
      { name: 'لوسیون بدن آبرسان حجم ۲۵۰ میلی لیتر', price: T(285000), category: 'مراقبت بدن', tags: ['لوسیون', 'مراقبت بدن'] },
      { name: 'ادکلن مردانه چوبی حجم ۱۰۰ میلی لیتر', price: T(2150000), category: 'عطر و ادکلن', tags: ['ادکلن', 'مردانه'] },
      { name: 'اسپری ضد تعریق و مام رول‌آن', price: T(125000), category: 'مراقبت بدن', tags: ['ضد تعریق', 'مام', 'مراقبت بدن'] },
    ],
  },
  {
    username: 'digikala',
    displayName: 'دیجی‌کالا',
    website: 'https://www.digikala.com',
    instagram: 'https://instagram.com/digikala',
    bio: 'بزرگ‌ترین فروشگاه اینترنتی ایران | کالای دیجیتال، لوازم خانگی، مد و پوشاک و...',
    primaryColor: '#EF4444',
    seoDescription: 'فروشگاه اینترنتی دیجی‌کالا؛ خرید آنلاین انواع کالا با ارسال سریع و ضمانت',
    keywords: ['فروشگاه اینترنتی', 'کالای دیجیتال', 'موبایل', 'لپ تاپ'],
    products: [
      { name: 'گوشی موبایل سامسونگ گلکسی A52s ظرفیت ۱۲۸ گیگابایت', price: T(18500000), category: 'موبایل', tags: ['موبایل', 'سامسونگ', 'گلکسی'] },
      { name: 'مانیتور ۳۲ اینچی سامسونگ مدل LF32TU872', price: T(25000000), category: 'کالای دیجیتال', tags: ['مانیتور', 'سامسونگ'] },
      { name: 'گوشی موبایل اپل آیفون ۱۳ پرو مکس', price: T(78000000), category: 'موبایل', tags: ['موبایل', 'آیفون', 'اپل'] },
      { name: 'لپ‌تاپ ۱۵ اینچی ایسوس مدل VivoBook', price: T(42000000), category: 'لپ تاپ', tags: ['لپ تاپ', 'ایسوس'] },
    ],
  },
];
