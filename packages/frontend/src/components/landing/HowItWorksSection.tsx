'use client';

import { useEffect, useRef, useState } from 'react';

const steps = [
  {
    number: '۱',
    title: 'ثبت‌نام کنید',
    description: 'در کمتر از ۳۰ ثانیه حساب کاربری خود را بسازید. بدون نیاز به کارت بانکی.',
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
      </svg>
    ),
  },
  {
    number: '۲',
    title: 'اینستاگرام را وصل کنید',
    description: 'حساب اینستاگرام فروشگاهی خود را متصل کنید تا محتوا خودکار همگام شود.',
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
      </svg>
    ),
  },
  {
    number: '۳',
    title: 'فروشگاه را سفارشی کنید',
    description: 'لوگو، رنگ‌ها، دامنه و طراحی فروشگاه را مطابق برند خود تنظیم کنید.',
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
      </svg>
    ),
  },
  {
    number: '۴',
    title: 'شروع به فروش کنید!',
    description: 'فروشگاه شما آماده است. لینک را با مشتریان به اشتراک بگذارید و فروش را شروع کنید.',
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    ),
  },
];

export default function HowItWorksSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [visibleSteps, setVisibleSteps] = useState<boolean[]>(new Array(steps.length).fill(false));

  useEffect(() => {
    const observers: IntersectionObserver[] = [];
    const stepElements = sectionRef.current?.querySelectorAll('[data-step]');

    stepElements?.forEach((el, index) => {
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            setVisibleSteps(prev => {
              const next = [...prev];
              next[index] = true;
              return next;
            });
          }
        },
        { threshold: 0.3 }
      );
      observer.observe(el);
      observers.push(observer);
    });

    return () => observers.forEach(o => o.disconnect());
  }, []);

  return (
    <section id="how-it-works" ref={sectionRef} className="relative py-20 sm:py-32 px-4 sm:px-6">
      {/* Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute bottom-0 end-0 w-[600px] h-[600px] bg-purple-500/5 rounded-full blur-[150px]" />
      </div>

      <div className="relative max-w-5xl mx-auto">
        {/* Section Header */}
        <div className="text-center mb-16 sm:mb-24">
          <span className="inline-block text-sky-400 text-sm font-bold font-vazir mb-4 tracking-wider">
            نحوه کار
          </span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white font-iransans mb-6">
            در ۴ قدم ساده{' '}
            <span className="bg-gradient-to-l from-sky-400 to-blue-500 bg-clip-text text-transparent">
              شروع کنید
            </span>
          </h2>
        </div>

        {/* Steps */}
        <div className="relative">
          {/* Connecting line */}
          <div className="absolute top-0 bottom-0 end-8 sm:end-1/2 w-0.5 bg-gradient-to-b from-sky-500/50 via-blue-500/30 to-transparent hidden sm:block" />

          <div className="space-y-12 sm:space-y-20">
            {steps.map((step, index) => (
              <div
                key={step.number}
                data-step
                className={`relative flex flex-col sm:flex-row items-start sm:items-center gap-6 sm:gap-12 transition-all duration-1000 ${
                  visibleSteps[index]
                    ? 'opacity-100 translate-x-0'
                    : index % 2 === 0
                    ? 'opacity-0 translate-x-12'
                    : 'opacity-0 -translate-x-12'
                }`}
                style={{ transitionDelay: `${index * 150}ms` }}
              >
                {/* Step number circle */}
                <div className="relative flex-shrink-0 sm:absolute sm:end-1/2 sm:translate-x-1/2">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white text-2xl font-black font-iransans shadow-xl shadow-sky-500/30 ring-4 ring-black">
                    {step.number}
                  </div>
                </div>

                {/* Content */}
                <div className={`flex-1 ${index % 2 === 0 ? 'sm:pr-[calc(50%+3rem)] sm:text-right' : 'sm:pl-[calc(50%+3rem)] sm:me-auto sm:text-right'}`}>
                  <div className="bg-gray-900/50 border border-white/5 rounded-2xl p-6 sm:p-8 backdrop-blur-sm hover:border-white/15 transition-all duration-300">
                    <div className="flex items-center gap-4 mb-4">
                      <div className="text-sky-400">
                        {step.icon}
                      </div>
                      <h3 className="text-xl sm:text-2xl font-bold text-white font-iransans">
                        {step.title}
                      </h3>
                    </div>
                    <p className="text-gray-400 text-base sm:text-lg font-vazir leading-relaxed">
                      {step.description}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
