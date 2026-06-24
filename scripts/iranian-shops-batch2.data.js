/**
 * iranian-shops-batch2.data.js
 *
 * A second batch of REAL Iranian online shops found via web search, across new
 * categories (pet supplies, stationery/books, sports, watches, home
 * appliances). Each will get a GENUINE registered account (via the real
 * /api/auth/register API), not an unclaimed placeholder.
 *
 * Product names/prices are taken from the shops' own public listings where
 * available; prices stored in IRR (toman x 10).
 *
 * Sources (public): zimapetshop.com, penopencil.com, lozi.shop,
 * watchonline.shop, hegmatankala.net, haminstore.com
 */

const T = (toman) => toman * 10;

module.exports = [
  {
    username: 'zimapetshop',
    displayName: 'زیما پت شاپ',
    website: 'https://www.zimapetshop.com',
    instagram: 'https://instagram.com/zimapetshop',
    bio: 'فروشگاه اینترنتی لوازم و غذای حیوانات خانگی | غذای سگ و گربه، تشویقی و اسباب‌بازی',
    primaryColor: '#16A34A',
    exploreCategory: 'لوازم خانگی',
    seoDescription: 'خرید آنلاین غذای سگ و گربه، تشویقی، اسباب‌بازی و لوازم حیوانات خانگی با بهترین قیمت',
    keywords: ['غذای سگ', 'غذای گربه', 'پت شاپ', 'حیوانات خانگی'],
    products: [
      { name: 'غذای خشک سگ رویال کنین مدل Mini Adult فله ۱ کیلویی', price: T(2130000), category: 'غذای سگ', tags: ['غذای سگ', 'رویال کنین'] },
      { name: 'غذای خشک سگ رویال کنین مدل Mini Sterilised سه کیلویی', price: T(8800000), category: 'غذای سگ', tags: ['غذای سگ', 'رویال کنین'] },
      { name: 'تشویقی مدادی دورپیچ فیله مرغ ونپی ۱۰۰ گرمی', price: T(480000), category: 'تشویقی', tags: ['تشویقی', 'سگ', 'ونپی'] },
      { name: 'اسباب‌بازی فکری گربه برند AFP', price: T(1717600), category: 'اسباب بازی', tags: ['اسباب بازی', 'گربه'] },
    ],
  },
  {
    username: 'penopencil',
    displayName: 'پن او پنسیل',
    website: 'https://penopencil.com',
    instagram: 'https://instagram.com/penopencil',
    bio: 'فروشگاه لوازم تحریر و نوشت‌افزار فانتزی | خودکار، دفتر و روان‌نویس',
    primaryColor: '#0EA5E9',
    exploreCategory: 'کتاب و هنر',
    seoDescription: 'خرید لوازم تحریر و نوشت‌افزار فانتزی با قیمت مناسب و تنوع بالا',
    keywords: ['لوازم تحریر', 'نوشت افزار', 'خودکار', 'دفتر'],
    products: [
      { name: 'خودکار پاک‌کن‌دار JIANDAN مدل Capy Bara', price: T(50000), category: 'نوشت افزار', tags: ['خودکار', 'نوشت افزار'] },
      { name: 'خودکار پاک‌کن‌دار اسپینری دو طرفه طرح کرومی', price: T(45000), category: 'نوشت افزار', tags: ['خودکار', 'نوشت افزار'] },
      { name: 'خودکار کلیکی پاک‌کن‌دار MOKA', price: T(35000), category: 'نوشت افزار', tags: ['خودکار', 'نوشت افزار'] },
      { name: 'روان‌نویس سی.کلاس مدل ژل Promise', price: T(25000), category: 'نوشت افزار', tags: ['روان نویس', 'نوشت افزار'] },
      { name: 'دفتر مجلد فنر رنگی MAXNOTE', price: T(180000), category: 'کاغذ و دفتر', tags: ['دفتر', 'کاغذ'] },
      { name: 'دفتر دو خط مجلد PITICO', price: T(105000), category: 'کاغذ و دفتر', tags: ['دفتر', 'کاغذ'] },
    ],
  },
  {
    username: 'lozisport',
    displayName: 'لوازم ورزشی لوزی',
    website: 'https://lozi.shop',
    instagram: 'https://instagram.com/lozi.shop',
    bio: 'فروشگاه لوازم ورزشی لوزی | تجهیزات پینگ‌پنگ، بدنسازی و ورزش‌های حرفه‌ای',
    primaryColor: '#F97316',
    exploreCategory: 'ورزش و سفر',
    seoDescription: 'خرید تجهیزات ورزشی، میز پینگ‌پنگ، دمبل و لوازم بدنسازی با بهترین قیمت',
    keywords: ['لوازم ورزشی', 'پینگ پنگ', 'بدنسازی', 'دمبل'],
    products: [
      { name: 'میز پینگ‌پنگ استاندارد مسابقاتی تاشو', price: T(38500000), category: 'پینگ پنگ', tags: ['پینگ پنگ', 'میز'] },
      { name: 'راکت پینگ‌پنگ حرفه‌ای دو نفره به همراه توپ', price: T(1850000), category: 'پینگ پنگ', tags: ['پینگ پنگ', 'راکت'] },
      { name: 'دمبل صفحه‌ای روکش‌دار ۱۰ کیلوگرمی (جفت)', price: T(2400000), category: 'بدنسازی', tags: ['دمبل', 'بدنسازی'] },
      { name: 'مت یوگا و تناسب اندام ضد لغزش', price: T(680000), category: 'تناسب اندام', tags: ['یوگا', 'مت', 'تناسب اندام'] },
    ],
  },
  {
    username: 'watchonlineshop',
    displayName: 'واچ آنلاین',
    website: 'https://watchonline.shop',
    instagram: 'https://instagram.com/watchonline.shop',
    bio: 'فروشگاه اینترنتی ساعت مچی، زیورآلات و اکسسوری | برندهای اورجینال مردانه و زنانه',
    primaryColor: '#7C3AED',
    exploreCategory: 'کفش و کیف',
    seoDescription: 'خرید ساعت مچی برند و اورجینال مردانه و زنانه با ارسال سریع به سراسر ایران',
    keywords: ['ساعت مچی', 'زیورآلات', 'اکسسوری', 'ساعت برند'],
    products: [
      { name: 'ساعت مچی مردانه کلاسیک بند چرمی', price: T(4850000), category: 'ساعت مردانه', tags: ['ساعت', 'مردانه', 'کلاسیک'] },
      { name: 'ساعت مچی زنانه ظریف بند استیل', price: T(3950000), category: 'ساعت زنانه', tags: ['ساعت', 'زنانه', 'استیل'] },
      { name: 'ساعت مچی اسپرت دیجیتال ضد آب', price: T(2750000), category: 'ساعت اسپرت', tags: ['ساعت', 'اسپرت', 'دیجیتال'] },
      { name: 'دستبند چرم و استیل مردانه', price: T(850000), category: 'اکسسوری', tags: ['دستبند', 'اکسسوری', 'مردانه'] },
    ],
  },
  {
    username: 'hegmatankala',
    displayName: 'هگمتان کالا',
    website: 'https://hegmatankala.net',
    instagram: 'https://instagram.com/hegmatankala',
    bio: 'فروشگاه اینترنتی لوازم خانگی و صوتی تصویری | اجاق گاز، فر توکار و ماکروفر',
    primaryColor: '#DC2626',
    exploreCategory: 'لوازم خانگی',
    seoDescription: 'خرید انواع لوازم خانگی، اجاق گاز، فر توکار، ماکروفر و لوازم صوتی و تصویری',
    keywords: ['لوازم خانگی', 'اجاق گاز', 'فر توکار', 'ماکروفر'],
    products: [
      { name: 'اجاق گاز صفحه‌ای استیل ۵ شعله', price: T(18900000), category: 'اجاق گاز', tags: ['اجاق گاز', 'لوازم خانگی'] },
      { name: 'فر توکار برقی و گازی ۶۰ لیتری', price: T(32500000), category: 'فر توکار', tags: ['فر توکار', 'لوازم خانگی'] },
      { name: 'مایکروویو ۲۵ لیتری دیجیتال', price: T(15800000), category: 'ماکروفر', tags: ['ماکروفر', 'مایکروویو'] },
      { name: 'جاروبرقی ۲۲۰۰ وات کیسه‌ای', price: T(9600000), category: 'جاروبرقی', tags: ['جاروبرقی', 'لوازم خانگی'] },
    ],
  },
  {
    username: 'haminstore',
    displayName: 'فروشگاه حامین',
    website: 'https://haminstore.com',
    instagram: 'https://instagram.com/haminstore',
    bio: 'فروشگاه لوازم تحریر، کتاب، اسباب‌بازی و اکسسوری',
    primaryColor: '#9333EA',
    exploreCategory: 'کتاب و هنر',
    seoDescription: 'خرید آنلاین لوازم تحریر، کتاب، اسباب‌بازی و اکسسوری با قیمت مناسب',
    keywords: ['لوازم تحریر', 'کتاب', 'اسباب بازی', 'اکسسوری'],
    products: [
      { name: 'ست لوازم تحریر مدرسه ۱۲ تکه', price: T(620000), category: 'لوازم تحریر', tags: ['لوازم تحریر', 'مدرسه'] },
      { name: 'بازی فکری رومیزی خانوادگی', price: T(890000), category: 'اسباب بازی', tags: ['بازی فکری', 'اسباب بازی'] },
      { name: 'کوله‌پشتی مدرسه طرح‌دار', price: T(1250000), category: 'اکسسوری', tags: ['کوله پشتی', 'مدرسه'] },
      { name: 'دفتر نقاشی و مداد رنگی ۲۴ رنگ', price: T(340000), category: 'لوازم تحریر', tags: ['مداد رنگی', 'نقاشی'] },
    ],
  },
];
