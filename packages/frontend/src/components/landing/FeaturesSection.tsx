'use client';

import { useEffect, useRef, useState } from 'react';

interface Feature {
  title: string;
  description: string;
  icon: React.ReactNode;
  gradient: string;
}

const features: Feature[] = [
  {
    title: 'آپلود خودکار از اینستاگرام',
    description: 'محتوای پست‌ها و استوری‌های اینستاگرام شما به‌صورت خودکار به فروشگاه اضافه می‌شود. بدون نیاز به کار دستی.',
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
      </svg>
    ),
    gradient: 'from-sky-400 to-blue-500',
  },
  {
    title: 'فروشگاه اختصاصی با دامنه شخصی',
    description: 'یک فروشگاه حرفه‌ای با آدرس اختصاصی خودتان. طراحی زیبا و سفارشی‌سازی کامل برند.',
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
      </svg>
    ),
    gradient: 'from-purple-400 to-fuchsia-500',
  },
  {
    title: 'مدیریت هوشمند محصولات',
    description: 'قیمت‌گذاری، دسته‌بندی، موجودی و تخفیف‌ها را از یک داشبورد ساده مدیریت کنید.',
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
      </svg>
    ),
    gradient: 'from-emerald-400 to-green-500',
  },
  {
    title: 'تحلیل فروش و آمار',
    description: 'گزارش‌های دقیق از بازدید، فروش، محبوب‌ترین محصولات و رفتار مشتریان.',
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
    gradient: 'from-amber-400 to-orange-500',
  },
  {
    title: 'دسترسی بدون فیلتر',
    description: 'حتی در زمان قطعی اینترنت یا فیلترینگ، فروشگاه شما همیشه در دسترس مشتریان است.',
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
      </svg>
    ),
    gradient: 'from-rose-400 to-red-500',
  },
  {
    title: 'پشتیبانی از PWA',
    description: 'فروشگاه شما مثل یک اپلیکیشن موبایل عمل می‌کند. نصب آسان و تجربه کاربری عالی.',
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
      </svg>
    ),
    gradient: 'from-cyan-400 to-teal-500',
  },
];

function FeatureCard({ feature, index }: { feature: Feature; index: number }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
        }
      },
      { threshold: 0.2 }
    );

    if (cardRef.current) {
      observer.observe(cardRef.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={cardRef}
      className={`group relative transition-all duration-700 ${
        isVisible
          ? 'opacity-100 translate-y-0'
          : 'opacity-0 translate-y-12'
      }`}
      style={{ transitionDelay: `${index * 100}ms` }}
    >
      <div className="relative h-full bg-gray-900/50 border border-white/5 rounded-3xl p-6 sm:p-8 backdrop-blur-sm overflow-hidden hover:border-white/15 transition-all duration-500 hover:shadow-2xl hover:-translate-y-1">
        {/* Hover glow */}
        <div className={`absolute inset-0 bg-gradient-to-br ${feature.gradient} opacity-0 group-hover:opacity-5 transition-opacity duration-500`} />

        {/* Icon */}
        <div className={`inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br ${feature.gradient} text-white mb-5 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
          {feature.icon}
        </div>

        {/* Title */}
        <h3 className="text-lg sm:text-xl font-bold text-white mb-3 font-iransans">
          {feature.title}
        </h3>

        {/* Description */}
        <p className="text-gray-400 text-sm sm:text-base leading-relaxed font-vazir">
          {feature.description}
        </p>

        {/* Bottom accent line */}
        <div className={`absolute bottom-0 start-0 end-0 h-0.5 bg-gradient-to-r ${feature.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />
      </div>
    </div>
  );
}

export default function FeaturesSection() {
  const titleRef = useRef<HTMLDivElement>(null);
  const [titleVisible, setTitleVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setTitleVisible(true);
      },
      { threshold: 0.3 }
    );

    if (titleRef.current) observer.observe(titleRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="features" className="relative py-20 sm:py-32 px-4 sm:px-6">
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 start-1/2 -translate-x-1/2 w-[1000px] h-[1000px] bg-sky-500/3 rounded-full blur-[200px]" />
      </div>

      <div className="relative max-w-7xl mx-auto">
        {/* Section Header */}
        <div
          ref={titleRef}
          className={`text-center mb-16 sm:mb-20 transition-all duration-1000 ${
            titleVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
          }`}
        >
          <span className="inline-block text-sky-400 text-sm font-bold font-vazir mb-4 tracking-wider">
            ویژگی‌ها
          </span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white font-iransans mb-6">
            همه چیز برای{' '}
            <span className="bg-gradient-to-l from-sky-400 to-blue-500 bg-clip-text text-transparent">
              موفقیت فروشگاه شما
            </span>
          </h2>
          <p className="text-gray-400 text-lg sm:text-xl font-vazir max-w-2xl mx-auto">
            ابزارهای حرفه‌ای که فروش آنلاین را ساده و لذت‌بخش می‌کنند
          </p>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {features.map((feature, index) => (
            <FeatureCard key={feature.title} feature={feature} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}
