'use client';

import { useEffect, useRef, useState } from 'react';

export default function HeroSection() {
  const heroRef = useRef<HTMLDivElement>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth - 0.5) * 2;
      const y = (e.clientY / window.innerHeight - 0.5) * 2;
      setMousePos({ x, y });
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  return (
    <section
      ref={heroRef}
      className="relative min-h-screen flex items-center justify-center overflow-hidden pt-20"
    >
      {/* Animated Background */}
      <div className="absolute inset-0">
        {/* Gradient orbs */}
        <div
          className="absolute top-1/4 end-1/4 w-[500px] h-[500px] rounded-full bg-sky-500/20 blur-[120px] animate-pulse"
          style={{
            transform: `translate(${mousePos.x * 20}px, ${mousePos.y * 20}px)`,
            transition: 'transform 0.3s ease-out',
          }}
        />
        <div
          className="absolute bottom-1/4 start-1/4 w-[400px] h-[400px] rounded-full bg-blue-600/15 blur-[100px] motion-safe:animate-pulse"
          style={{
            animationDelay: '1s',
            transform: `translate(${mousePos.x * -15}px, ${mousePos.y * -15}px)`,
            transition: 'transform 0.3s ease-out',
          }}
        />
        <div
          className="absolute top-1/2 start-1/2 w-[300px] h-[300px] rounded-full bg-purple-500/10 blur-[80px] motion-safe:animate-pulse"
          style={{
            animationDelay: '2s',
            transform: `translate(${mousePos.x * 10}px, ${mousePos.y * 10}px)`,
            transition: 'transform 0.3s ease-out',
          }}
        />

        {/* Grid pattern */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)`,
            backgroundSize: '60px 60px',
          }}
        />

        {/* Floating particles */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute w-1 h-1 bg-sky-400/40 rounded-full motion-safe:animate-float" style={{ left: '10%', top: '20%', animationDelay: '0s', animationDuration: '5s' }} />
          <div className="absolute w-1 h-1 bg-sky-400/40 rounded-full motion-safe:animate-float" style={{ left: '25%', top: '60%', animationDelay: '1s', animationDuration: '6s' }} />
          <div className="absolute w-1 h-1 bg-sky-400/40 rounded-full motion-safe:animate-float" style={{ left: '40%', top: '30%', animationDelay: '2s', animationDuration: '4s' }} />
          <div className="absolute w-1 h-1 bg-sky-400/40 rounded-full motion-safe:animate-float" style={{ left: '55%', top: '70%', animationDelay: '0.5s', animationDuration: '7s' }} />
          <div className="absolute w-1 h-1 bg-sky-400/40 rounded-full motion-safe:animate-float" style={{ left: '70%', top: '15%', animationDelay: '1.5s', animationDuration: '5.5s' }} />
          <div className="absolute w-1 h-1 bg-sky-400/40 rounded-full motion-safe:animate-float" style={{ left: '85%', top: '45%', animationDelay: '3s', animationDuration: '6.5s' }} />
          <div className="absolute w-1 h-1 bg-sky-400/40 rounded-full motion-safe:animate-float" style={{ left: '15%', top: '80%', animationDelay: '2.5s', animationDuration: '4.5s' }} />
          <div className="absolute w-1 h-1 bg-sky-400/40 rounded-full motion-safe:animate-float" style={{ left: '60%', top: '50%', animationDelay: '4s', animationDuration: '5s' }} />
          <div className="absolute w-1 h-1 bg-sky-400/40 rounded-full motion-safe:animate-float" style={{ left: '90%', top: '85%', animationDelay: '1.2s', animationDuration: '6s' }} />
          <div className="absolute w-1 h-1 bg-sky-400/40 rounded-full motion-safe:animate-float" style={{ left: '35%', top: '10%', animationDelay: '3.5s', animationDuration: '7s' }} />
        </div>
      </div>

      {/* Hero Content */}
      <div className="relative z-10 text-center px-4 sm:px-6 max-w-5xl mx-auto">
        {/* Badge */}
        <div className="inline-flex items-center gap-2 bg-white/5 border border-white/10 rounded-full px-4 py-2 mb-8 backdrop-blur-sm animate-fade-in-up">
          <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
          <span className="text-sm text-gray-300 font-vazir">پلتفرم شماره ۱ فروشگاه‌های اینستاگرامی ایران</span>
        </div>

        {/* Main Title */}
        <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-8xl font-black text-white mb-6 font-iransans leading-tight animate-fade-in-up animation-delay-200">
          <span className="bg-gradient-to-l from-sky-400 via-blue-400 to-purple-400 bg-clip-text text-transparent">
            پاساژ
          </span>
          <br />
          <span className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-white/90">
            فروشگاه آنلاین شما
          </span>
        </h1>

        {/* Subtitle */}
        <p className="text-lg sm:text-xl md:text-2xl text-gray-400 max-w-3xl mx-auto mb-10 font-vazir leading-relaxed animate-fade-in-up animation-delay-400">
          اینستاگرام‌تان را به یک فروشگاه حرفه‌ای تبدیل کنید.
          <br className="hidden sm:block" />
          بدون نیاز به دانش فنی، در چند دقیقه شروع کنید.
        </p>

        {/* CTA Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6 animate-fade-in-up animation-delay-600">
          <a
            href="/register"
            className="group relative inline-flex items-center gap-2 bg-gradient-to-r from-sky-500 to-blue-600 text-white px-8 py-4 sm:px-10 sm:py-5 rounded-2xl text-lg sm:text-xl font-bold font-iransans transition-all duration-300 shadow-2xl shadow-sky-500/30 hover:shadow-sky-500/50 hover:scale-105 overflow-hidden"
          >
            <span className="absolute inset-0 bg-gradient-to-r from-sky-400 to-blue-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <span className="relative">ساخت فروشگاه رایگان</span>
            <svg className="relative w-5 h-5 rtl:rotate-180 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
            </svg>
          </a>
          <a
            href="#how-it-works"
            className="inline-flex items-center gap-2 text-gray-300 hover:text-white px-6 py-4 rounded-2xl text-lg font-vazir transition-all duration-300 border border-white/10 hover:border-white/30 hover:bg-white/5"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>مشاهده دمو</span>
          </a>
        </div>

        {/* Stats */}
        <div className="mt-16 sm:mt-20 grid grid-cols-3 gap-6 sm:gap-12 max-w-2xl mx-auto animate-fade-in-up animation-delay-800">
          <div className="text-center">
            <div className="text-2xl sm:text-3xl md:text-4xl font-black text-white font-iransans">+۵۰۰</div>
            <div className="text-xs sm:text-sm text-gray-500 mt-1 font-vazir">فروشگاه فعال</div>
          </div>
          <div className="text-center">
            <div className="text-2xl sm:text-3xl md:text-4xl font-black text-white font-iransans">۹۹٪</div>
            <div className="text-xs sm:text-sm text-gray-500 mt-1 font-vazir">آپتایم</div>
          </div>
          <div className="text-center">
            <div className="text-2xl sm:text-3xl md:text-4xl font-black text-white font-iransans">+۱۰K</div>
            <div className="text-xs sm:text-sm text-gray-500 mt-1 font-vazir">محصول فروخته شده</div>
          </div>
        </div>
      </div>

      {/* Scroll indicator */}
      <div className="absolute bottom-8 start-1/2 -translate-x-1/2 animate-bounce">
        <div className="w-6 h-10 border-2 border-white/30 rounded-full flex items-start justify-center p-1.5">
          <div className="w-1.5 h-3 bg-white/60 rounded-full animate-scroll-dot" />
        </div>
      </div>
    </section>
  );
}
