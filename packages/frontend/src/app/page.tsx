'use client';

import { Suspense } from 'react';

import AppHeader from '../components/AppHeader';
import ExploreSection from '../components/landing/ExploreSection';
import { Aurora } from '../components/ui';

export default function Home() {
  return (
    <main className="relative min-h-screen bg-[#0a0a12] overflow-x-hidden">
      {/* Flat dark background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-0">
        <Aurora />
      </div>

      <div className="relative z-10">
        <AppHeader />
        <Suspense fallback={<div className="min-h-screen" />}>
          <ExploreSection />
        </Suspense>
      </div>
    </main>
  );
}
