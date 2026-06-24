'use client';

import { useEffect, useRef, useState } from 'react';

const testimonials = [
  {
    name: 'سارا محمدی',
    role: 'صاحب بوتیک آنلاین',
    text: 'از وقتی فروشگاهم رو با پاساژ ساختم، فروشم ۳ برابر شده. مشتری‌ها راحت‌تر خرید می‌کنن و دیگه نیازی نیست همه چیز رو تو دایرکت توضیح بدم.',
    avatar: '👩‍💼',
    rating: 5,
  },
  {
    name: 'علی رضایی',
    role: 'فروشگاه لوازم الکترونیکی',
    text: 'بهترین تصمیمی که گرفتم استفاده از پاساژ بود. آپلود خودکار از اینستاگرام واقعاً وقتم رو آزاد کرده. حالا بیشتر روی محتوا تمرکز می‌کنم.',
    avatar: '👨‍💻',
    rating: 5,
  },
  {
    name: 'مریم حسینی',
    role: 'فروشگاه محصولات آرایشی',
    text: 'وقتی اینستاگرام فیلتر بود، فروشگاه پاساژم همچنان فعال بود و مشتری‌ها می‌تونستن خرید کنن. این ویژگی واقعاً نجات‌دهنده‌ست.',
    avatar: '👩‍🎨',
    rating: 5,
  },
];

export default function TestimonialsSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setIsVisible(true);
      },
      { threshold: 0.2 }
    );

    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={sectionRef} className="relative py-20 sm:py-32 px-4 sm:px-6">
      {/* Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/2 start-0 w-[500px] h-[500px] bg-blue-500/5 rounded-full blur-[150px]" />
      </div>

      <div className="relative max-w-7xl mx-auto">
        {/* Section Header */}
        <div className={`text-center mb-16 sm:mb-20 transition-all duration-1000 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
          <span className="inline-block text-sky-400 text-sm font-bold font-vazir mb-4 tracking-wider">
            نظرات مشتریان
          </span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white font-iransans mb-6">
            فروشندگان موفق{' '}
            <span className="bg-gradient-to-l from-sky-400 to-blue-500 bg-clip-text text-transparent">
              چه می‌گویند؟
            </span>
          </h2>
        </div>

        {/* Testimonials Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          {testimonials.map((testimonial, index) => (
            <div
              key={testimonial.name}
              className={`relative transition-all duration-700 ${
                isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-12'
              }`}
              style={{ transitionDelay: `${index * 200}ms` }}
            >
              <div className="h-full bg-gray-900/50 border border-white/5 rounded-3xl p-6 sm:p-8 backdrop-blur-sm hover:border-white/15 transition-all duration-300 hover:shadow-xl">
                {/* Stars */}
                <div className="flex gap-1 mb-4">
                  {[...Array(testimonial.rating)].map((_, i) => (
                    <svg key={i} className="w-5 h-5 text-amber-400" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  ))}
                </div>

                {/* Quote */}
                <p className="text-gray-300 text-base sm:text-lg leading-relaxed font-vazir mb-6">
                  &ldquo;{testimonial.text}&rdquo;
                </p>

                {/* Author */}
                <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                  <div className="w-12 h-12 rounded-full bg-gray-800 flex items-center justify-center text-2xl">
                    {testimonial.avatar}
                  </div>
                  <div>
                    <div className="text-white font-bold font-iransans text-sm">
                      {testimonial.name}
                    </div>
                    <div className="text-gray-500 text-xs font-vazir">
                      {testimonial.role}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
