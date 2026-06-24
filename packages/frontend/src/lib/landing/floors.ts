/**
 * floors.ts — single source of truth for Pasaj Mall floor data.
 *
 * Used by PasajMall (3D scene), FloorActionPanel (interactive panel),
 * and any future filter/category pages.
 *
 * Requirements: 4.3, 4.4, 6.2
 */

export interface FloorCTA {
  id: string;
  label: string;       // Persian label shown on the button
  labelEn?: string;    // optional English label
  href: string;        // destination URL or hash anchor
  variant: 'primary' | 'secondary' | 'ghost';
  external?: boolean;
}

export interface FloorCategory {
  id: string;
  label: string;       // Persian category name
  iconKey?: string;    // maps to icon registry in FloorActionPanel
}

export interface Floor {
  index: number;
  short: 'LG' | 'GF' | 'F1' | 'RG';
  label: string;       // Persian floor name
  sub: string;         // English subtitle
  description: string; // short Persian description (1–2 sentences)
  worldY: number;      // Three.js Y position
  accent: string;      // hex accent color
  categories: FloorCategory[];
  ctas: FloorCTA[];
}

export const FLOORS: readonly Floor[] = [
  {
    index: 0,
    short: 'LG',
    label: 'پارکینگ و خدمات',
    sub: 'Lower Ground',
    worldY: 0,
    accent: '#38bdf8',
    description:
      'خدمات لجستیک، پارکینگ، انبار و پشتیبانی فروشگاه‌ها در طبقه پایین. هر آنچه برای راه‌اندازی کسب‌و‌کار نیاز دارید.',
    categories: [
      { id: 'logistics', label: 'لجستیک', iconKey: 'truck' },
      { id: 'support',   label: 'پشتیبانی', iconKey: 'headset' },
      { id: 'storage',   label: 'انبار',    iconKey: 'box' },
      { id: 'payment',   label: 'درگاه پرداخت', iconKey: 'credit-card' },
    ],
    ctas: [
      {
        id: 'register',
        label: 'افتتاح فروشگاه رایگان',
        href: '/register',
        variant: 'primary',
      },
      {
        id: 'pricing',
        label: 'مشاهده تعرفه‌ها',
        href: '#pricing',
        variant: 'secondary',
      },
    ],
  },
  {
    index: 1,
    short: 'GF',
    label: 'مد و سبک زندگی',
    sub: 'Ground Floor',
    worldY: 4.4,
    accent: '#fbbf24',
    description:
      'پوشاک، اکسسوری و سبک زندگی — جایی که برندهای محبوب اینستاگرامی فروشگاه راه‌اندازی می‌کنند.',
    categories: [
      { id: 'fashion', label: 'پوشاک',     iconKey: 'shirt' },
      { id: 'beauty',  label: 'زیبایی',    iconKey: 'sparkles' },
      { id: 'jewelry', label: 'جواهرات',   iconKey: 'gem' },
      { id: 'home',    label: 'خانه',      iconKey: 'home' },
    ],
    ctas: [
      {
        id: 'register',
        label: 'فروشگاه مد خود را بسازید',
        href: '/register',
        variant: 'primary',
      },
      {
        id: 'sample',
        label: 'نمونه فروشگاه‌ها',
        href: '/demoshop',
        variant: 'secondary',
      },
    ],
  },
  {
    index: 2,
    short: 'F1',
    label: 'ورزش و سرگرمی',
    sub: 'First Floor',
    worldY: 8.8,
    accent: '#c084fc',
    description:
      'لوازم ورزشی، گجت‌ها و سرگرمی — برای کسب‌و‌کارهای فعال در این حوزه.',
    categories: [
      { id: 'sports',  label: 'ورزشی',    iconKey: 'dumbbell' },
      { id: 'tech',    label: 'گجت',      iconKey: 'cpu' },
      { id: 'gaming',  label: 'گیمینگ',   iconKey: 'gamepad' },
      { id: 'music',   label: 'موسیقی',   iconKey: 'music' },
    ],
    ctas: [
      {
        id: 'register',
        label: 'افتتاح فروشگاه ورزشی',
        href: '/register',
        variant: 'primary',
      },
      {
        id: 'features',
        label: 'ویژگی‌های پلتفرم',
        href: '#features',
        variant: 'secondary',
      },
    ],
  },
  {
    index: 3,
    short: 'RG',
    label: 'باغ و کافه پشت‌بام',
    sub: 'Roof Garden',
    worldY: 13.2,
    accent: '#34d399',
    description:
      'فضای ویژه برای کسب‌و‌کارهای غذا، نوشیدنی و کافه — با حال‌و‌هوای روف‌گاردن.',
    categories: [
      { id: 'cafe',    label: 'کافه',     iconKey: 'coffee' },
      { id: 'food',    label: 'غذا',      iconKey: 'utensils' },
      { id: 'drinks',  label: 'نوشیدنی', iconKey: 'glass' },
      { id: 'sweets',  label: 'شیرینی',  iconKey: 'cake' },
    ],
    ctas: [
      {
        id: 'register',
        label: 'فروشگاه کافه خود را بسازید',
        href: '/register',
        variant: 'primary',
      },
      {
        id: 'how',
        label: 'نحوه کار',
        href: '#how-it-works',
        variant: 'secondary',
      },
    ],
  },
] as const;

/**
 * Get a floor by its 0-based index. Throws if the index is out of range.
 */
export function getFloorByIndex(idx: number): Floor {
  const floor = FLOORS[idx];
  if (!floor) {
    throw new RangeError(
      `getFloorByIndex: index ${idx} is out of range (0–${FLOORS.length - 1})`
    );
  }
  return floor;
}
