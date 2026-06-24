'use client';

import { useEffect, useRef, useState } from 'react';

export default function CTASection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setIsVisible(true);
      },
      { threshold: 0.3 }
    );

    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={sectionRef} className="relative py-20 sm:py-32 px-4 sm:px-6">
      <div
        className={`relative max-w-4xl mx-auto transition-all duration-1000 ${
          isVisible ? 'opacity-100 scale-100' : 'opacity-0 motion-safe:scale-95'
        }`}
      >
        {/* Card */}
        <div className="relative overflow-hidden rounded-[2rem] sm:rounded-[3rem] bg-gradient-to-br from-sky-500/10 to-blue-600/10 border border-sky-500/20 p-8 sm:p-12 md:p-16 text-center backdrop-blur-sm">
          {/* Background effects */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute -top-1/2 -end-1/4 w-[500px] h-[500px] bg-sky-500/10 rounded-full blur-[100px]" />
            <div className="absolute -bottom-1/2 -start-1/4 w-[400px] h-[400px] bg-blue-600/10 rounded-full blur-[100px]" />
          </div>

          {/* Content */}
          <div className="relative z-10">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white font-iransans mb-6 leading-tight">
              آماده‌اید فروشگاه‌تان را
              <br />
              <span className="bg-gradient-to-l from-sky-400 to-blue-400 bg-clip-text text-transparent">
                راه‌اندازی کنید؟
              </span>
            </h2>
            <p className="text-gray-400 text-lg sm:text-xl font-vazir max-w-2xl mx-auto mb-10">
              همین الان ثبت‌نام کنید و در کمتر از ۵ دقیقه فروشگاه آنلاین خود را داشته باشید.
              ۱۴ روز دوره آزمایشی رایگان.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <a
                href="/register"
                className="group relative inline-flex items-center gap-2 bg-gradient-to-r from-sky-500 to-blue-600 text-white px-8 py-4 sm:px-10 sm:py-5 rounded-2xl text-lg font-bold font-iransans transition-all duration-300 shadow-2xl shadow-sky-500/30 hover:shadow-sky-500/50 hover:scale-105 overflow-hidden"
              >
                <span className="absolute inset-0 bg-gradient-to-r from-sky-400 to-blue-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <span className="relative">شروع رایگان</span>
                <svg className="relative w-5 h-5 rtl:rotate-180 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </a>
              <span className="text-gray-500 text-sm font-vazir">
                بدون نیاز به کارت بانکی
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
