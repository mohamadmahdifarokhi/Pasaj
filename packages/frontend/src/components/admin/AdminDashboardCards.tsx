'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

import { Reveal, TiltCard } from '../ui';

interface AdminCard {
  href: string;
  title: string;
  subtitle: string;
  desc: string;
  cta: string;
  gradient: string;
  glow: string;
  icon: ReactNode;
}

export default function AdminDashboardCards({ cards }: { cards: AdminCard[] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {cards.map((card, i) => (
        <Reveal key={card.href} direction="up" delay={i * 0.08}>
          <TiltCard intensity={8}>
            <Link
              href={card.href}
              className={`group block glass-card rounded-2xl p-6 transition-all duration-300 ${card.glow}`}
            >
              <div className="flex items-center gap-4 mb-4">
                <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${card.gradient} flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:rotate-3 transition-all`}>
                  {card.icon}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white font-iransans">{card.title}</h2>
                  <p className="text-sm text-gray-400 font-vazir">{card.subtitle}</p>
                </div>
              </div>
              <p className="text-gray-400 text-sm font-vazir leading-relaxed">{card.desc}</p>
              <div className={`mt-4 text-sm font-bold font-vazir bg-gradient-to-r ${card.gradient} bg-clip-text text-transparent`}>
                {card.cta}
              </div>
            </Link>
          </TiltCard>
        </Reveal>
      ))}
    </div>
  );
}
