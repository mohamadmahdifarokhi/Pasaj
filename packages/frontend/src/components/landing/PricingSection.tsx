'use client';

import { useEffect, useRef, useState } from 'react';

const plans = [
  {
    name: 'رایگان',
    price: '۰',
    period: 'برای همیشه',
    description: 'شروع کنید و امتحان کنید',
    features: [
      'تا ۵۰ محصول',
      'فروشگاه با ساب‌دامین پاساژ',
      'آپلود دستی محصولات',
      'پشتیبانی ایمیلی',
    ],
    cta: 'شروع رایگان',
    popular: false,
    gradient: 'from-gray-600 to-gray-700',
  },
  {
    name: 'حرفه‌ای',
    price: '۱۴۹',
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
    popular: true,
    gradient: 'from-sky-500 to-blue-600',
  },
  {
    name: 'سازمانی',
    price: 'سفارشی',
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
    popular: false,
    gradient: 'from-purple-500 to-fuchsia-600',
  },
];

export default function PricingSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setIsVisible(true);
      },
      { threshold: 0.1 }
    );

    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="pricing" ref={sectionRef} className="relative py-20 sm:py-32 px-4 sm:px-6">
      {/* Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 end-1/4 w-[600px] h-[600px] bg-sky-500/5 rounded-full blur-[150px]" />
      </div>

      <div className="relative max-w-7xl mx-auto">
        {/* Section Header */}
        <div className={`text-center mb-16 sm:mb-20 transition-all duration-1000 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
          <span className="inline-block text-sky-400 text-sm font-bold font-vazir mb-4 tracking-wider">
            تعرفه‌ها
          </span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white font-iransans mb-6">
            پلن مناسب{' '}
            <span className="bg-gradient-to-l from-sky-400 to-blue-500 bg-clip-text text-transparent">
              کسب‌وکار شما
            </span>
          </h2>
          <p className="text-gray-400 text-lg sm:text-xl font-vazir max-w-2xl mx-auto">
            بدون هزینه پنهان. هر زمان می‌توانید ارتقا دهید یا لغو کنید.
          </p>
        </div>

        {/* Pricing Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 items-stretch">
          {plans.map((plan, index) => (
            <div
              key={plan.name}
              className={`relative transition-all duration-700 ${
                isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-12'
              }`}
              style={{ transitionDelay: `${index * 150}ms` }}
            >
              {/* Popular badge */}
              {plan.popular && (
                <div className="absolute -top-4 start-1/2 -translate-x-1/2 z-10">
                  <span className="bg-gradient-to-r from-sky-500 to-blue-600 text-white text-xs font-bold px-4 py-1.5 rounded-full shadow-lg shadow-sky-500/30 font-vazir">
                    محبوب‌ترین
                  </span>
                </div>
              )}

              <div className={`h-full flex flex-col rounded-3xl p-6 sm:p-8 backdrop-blur-sm transition-all duration-300 hover:shadow-2xl ${
                plan.popular
                  ? 'bg-gray-900/80 border-2 border-sky-500/30 shadow-xl shadow-sky-500/10 hover:-translate-y-2'
                  : 'bg-gray-900/50 border border-white/5 hover:border-white/15 hover:-translate-y-1'
              }`}>
                {/* Plan name */}
                <h3 className="text-xl font-bold text-white font-iransans mb-2">
                  {plan.name}
                </h3>
                <p className="text-gray-500 text-sm font-vazir mb-6">
                  {plan.description}
                </p>

                {/* Price */}
                <div className="mb-8">
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl sm:text-5xl font-black text-white font-iransans">
                      {plan.price}
                    </span>
                    {plan.price !== 'سفارشی' && (
                      <span className="text-gray-500 text-sm font-vazir">
                        {plan.period}
                      </span>
                    )}
                  </div>
                  {plan.price === 'سفارشی' && (
                    <span className="text-gray-500 text-sm font-vazir">
                      {plan.period}
                    </span>
                  )}
                </div>

                {/* Features */}
                <ul className="space-y-3 mb-8 flex-1">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-3 text-gray-300 text-sm font-vazir">
                      <svg className="w-5 h-5 text-sky-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                {/* CTA */}
                <a
                  href="/register"
                  className={`block text-center py-4 rounded-xl font-bold font-iransans transition-all duration-300 min-h-[44px] flex items-center justify-center ${
                    plan.popular
                      ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-lg shadow-sky-500/25 hover:shadow-sky-500/40 hover:scale-105'
                      : 'bg-white/5 border border-white/10 text-white hover:bg-white/10 hover:border-white/20'
                  }`}
                >
                  {plan.cta}
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
