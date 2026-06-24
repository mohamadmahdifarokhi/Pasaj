'use client';

import { useEffect, useState } from 'react';

import Logo from './Logo';

/**
 * SplashScreen — branded first-load overlay.
 *
 * Shows the animated Pasaj logo over the dark shell while the app hydrates,
 * then fades out. Renders only once per browser session (sessionStorage flag)
 * so subsequent client-side navigations don't replay it. Honors
 * `prefers-reduced-motion` by skipping the entrance animation.
 */
export default function SplashScreen() {
  // Start hidden during SSR; decide on mount whether to show.
  const [show, setShow] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Only on the very first visit of the session.
    if (sessionStorage.getItem('pasaj_splash_seen') === '1') return;

    setShow(true);
    sessionStorage.setItem('pasaj_splash_seen', '1');

    // Begin fade-out, then unmount.
    const t1 = setTimeout(() => setLeaving(true), 1100);
    const t2 = setTimeout(() => setShow(false), 1700);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  if (!show) return null;

  return (
    <div
      aria-hidden
      className={`fixed inset-0 z-[200] flex flex-col items-center justify-center bg-[#0a0a12] ${
        leaving ? 'animate-splash-out' : ''
      }`}
    >
      {/* Subtle neutral ambient glow behind the logo */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute top-1/2 start-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full bg-white/[0.04] blur-3xl" />
      </div>

      {/* Frosted glass card */}
      <div className="relative animate-splash-pop rounded-[2rem] border border-white/10 bg-white/[0.04] px-12 py-10 shadow-[0_8px_60px_rgba(0,0,0,0.5)] backdrop-blur-2xl">
        <div className="flex flex-col items-center">
          <Logo size={88} withWordmark />

          {/* Indeterminate loading line (monochrome) */}
          <div className="relative mt-8 h-1 w-40 overflow-hidden rounded-full bg-white/[0.08]">
            <div className="absolute inset-y-0 w-1/2 rounded-full bg-white/70 animate-splash-bar" />
          </div>
        </div>
      </div>
    </div>
  );
}
