# Design — Landing Page Redesign

## Overview

We are upgrading the Pasaj landing page (`packages/frontend/src/app/page.tsx`) into a polished, world-class experience while keeping the existing component decomposition. The work is organized in four pillars:

1. **Animation engine**: refactor `PasajMall.tsx`'s scroll loop into an isolated controller that handles smooth interpolation, reduced-motion, lazy init, render gating, and full disposal.
2. **Header polish**: harden `Navbar.tsx` for accessibility (focus trap, restore-focus, aria-controls), correct RTL slide direction, condensed-on-scroll behavior, and consistent hash anchor offsetting.
3. **Responsive system**: introduce a small set of design tokens (CSS custom properties) plus fluid `clamp()` typography and audited Tailwind breakpoint usage across every section.
4. **Floor interaction**: add a new `FloorActionPanel` component plus three.js raycasting so clicking a floor (selector or 3D scene) opens a per-floor action sheet/modal with CTAs.

We are not rewriting any working component. We surgically edit existing components, add small new ones, and delete dead code (`LandingScrollAnimation.tsx` if confirmed unused).

## Architecture

### High-level component map

```
src/app/page.tsx (root)
└── <Navbar />                          (sticky, scroll-progress, mobile sheet)
└── <HeroSection />                     (parallax orbs, CTAs, stats)
└── <PasajMall />                       (sticky 500vh, three.js scene)
│   ├─ uses MallScrollController       (NEW: animation engine)
│   ├─ uses MallScene (three.js)       (NEW extraction from inline useEffect)
│   ├─ uses MallRaycaster              (NEW: floor click detection)
│   └─ renders <FloorActionPanel />    (NEW: per-floor modal/sheet)
└── <FeaturesSection />
└── <HowItWorksSection />
└── <TestimonialsSection />
└── <PricingSection />
└── <CTASection />
└── <Footer />

src/lib/landing/                        (NEW directory)
├── floors.ts                           (single source of truth for FLOORS data + CTAs)
├── motion.ts                           (prefers-reduced-motion + low-power detection)
├── scrollProgress.ts                   (RAF-throttled scroll progress hook)
└── focusTrap.ts                        (small focus-trap utility)

src/hooks/
├── useReducedMotion.ts                 (NEW)
├── useInView.ts                        (NEW: IntersectionObserver hook)
└── useScrollLock.ts                    (NEW)

src/components/
├── ui/Modal.tsx                        (NEW: dialog primitive used by FloorActionPanel)
└── landing/FloorActionPanel.tsx        (NEW)
```

### Data flow for floor interaction

```
User clicks floor pill (Navbar / PasajMall HUD)
        │
        ▼
PasajMall sets activeFloor (existing) AND openFloor (NEW state)
        │
        ▼
<FloorActionPanel floor={openFloor} onClose={...} />
        │
        ├─ portal renders into <body>
        ├─ traps focus, locks body scroll
        ├─ shows floor data from src/lib/landing/floors.ts
        └─ CTAs route to /register, /<sample-username>, or hash anchors

User clicks 3D floor mesh
        │
        ▼
MallRaycaster.onCanvasClick(event) → hits floor group → setOpenFloor(idx)
        │
        ▼
(same FloorActionPanel flow as above)
```

### Animation/render lifecycle (PasajMall)

```
mount
  └─ Three.js init runs only when section is within 1.5x viewport (IntersectionObserver gate)
  └─ animate() loop runs only when `intersecting === true`
  └─ if reduced-motion: walkers/elev animation amplitude = 0; camera snaps (no easing)
  └─ if low-power: pixelRatio capped at 1, walker/rider counts halved

scroll
  └─ updateScroll() RAF-throttled
  └─ writes targetY into stateRef (existing)
  └─ activeFloor hysteresis: switch only when progress crosses floorIdx + 0.1 toward neighbor

unmount
  └─ cancelAnimationFrame
  └─ remove all listeners
  └─ scene.traverse → dispose geometry, material, textures
  └─ renderer.dispose(), renderer.forceContextLoss()
  └─ null all refs to break GC cycles
```

## Components and Interfaces

### `src/lib/landing/floors.ts` (NEW)

Single source of truth for floor metadata, used by `PasajMall`, `FloorActionPanel`, and any future filter pages. Replaces the local `FLOORS` const inside `PasajMall.tsx`.

```ts
export interface FloorCTA {
  id: string;
  label: string;       // Persian label
  labelEn?: string;    // optional English label
  href: string;        // destination URL or hash
  variant: 'primary' | 'secondary' | 'ghost';
  external?: boolean;
}

export interface FloorCategory {
  id: string;
  label: string;
  iconKey?: string;    // matches icon registry in FloorActionPanel
}

export interface Floor {
  index: number;
  short: 'LG' | 'GF' | 'F1' | 'RG';
  label: string;       // Persian
  sub: string;         // English
  description: string; // short Persian description (1–2 sentences)
  worldY: number;      // three.js y position (existing)
  accent: string;      // hex color (existing)
  categories: FloorCategory[];
  ctas: FloorCTA[];
}

export const FLOORS: readonly Floor[];
export function getFloorByIndex(idx: number): Floor;
```

CTAs per floor are configured here (not hardcoded in components) so marketing can adjust copy/links without touching components.

### `src/lib/landing/motion.ts` (NEW)

```ts
export function prefersReducedMotion(): boolean;
export function isLowPowerDevice(): boolean; // mobile + DPR <= 1.5 + hardwareConcurrency <= 4
```

### `src/hooks/useReducedMotion.ts` (NEW)

```ts
export function useReducedMotion(): boolean;
// subscribes to mediaQuery 'prefers-reduced-motion: reduce'; SSR-safe (returns false on server)
```

### `src/hooks/useInView.ts` (NEW)

```ts
export function useInView<T extends HTMLElement>(
  options?: IntersectionObserverInit
): { ref: React.RefObject<T>; isInView: boolean };
```

Used by `PasajMall` (gate render loop), section reveal animations, and the lazy-init guard.

### `src/hooks/useScrollLock.ts` (NEW)

```ts
export function useScrollLock(locked: boolean): void;
// Saves/restores scrollY and applies `position: fixed` strategy to avoid iOS bounce
```

### `src/lib/landing/focusTrap.ts` (NEW)

Tiny focus-trap helper (no dependency). Activates when modal opens, restores focus on close.

```ts
export function trapFocus(container: HTMLElement): () => void; // returns cleanup
```

### `src/components/ui/Modal.tsx` (NEW)

Generic dialog primitive used by `FloorActionPanel`. Headless behavior; styling lives in `FloorActionPanel`.

```tsx
interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  labelledBy: string;     // id of the title element
  describedBy?: string;
  variant?: 'modal' | 'sheet'; // sheet => bottom sheet on mobile
  initialFocusRef?: React.RefObject<HTMLElement>;
  children: React.ReactNode;
}
```

Behavior:
- `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby`
- Renders via React portal to `document.body`
- Locks scroll via `useScrollLock`
- Traps focus via `focusTrap.ts`
- Closes on backdrop click and Escape
- Restores focus to the element that opened it (passed via opener ref pattern in caller)
- Respects `useReducedMotion` (instant show/hide)

### `src/components/landing/FloorActionPanel.tsx` (NEW)

```tsx
interface FloorActionPanelProps {
  floor: Floor | null;        // null => closed
  onClose: () => void;
  openerRef?: React.RefObject<HTMLElement>;
}
```

Layout:
- **Header**: floor short code badge (with accent color), Persian label, English subtitle, accent gradient bar
- **Description paragraph** (RTL)
- **Categories grid**: 2-column grid of pills with icon + label, tappable, navigate to `#mall?cat=...` or future filter
- **CTAs**: stacked on mobile, row on desktop; primary CTA gets full accent gradient, secondary gets bordered ghost style
- **Close button**: top-left in RTL (which is visually right), large 44px tap target, X icon

Responsive behavior:
- `< 768px`: bottom sheet, animates up from bottom; max-height 90vh; rounded top corners; drag handle visible (drag-down to close uses pointer events, threshold 100px)
- `>= 768px`: centered modal, max-width 640px, animated scale + fade

Animation:
- Default: 220ms cubic-bezier easing
- `prefers-reduced-motion`: instant

### `src/components/landing/PasajMall.tsx` (REFACTORED)

Surgical edits, not rewrite. Changes:

1. **Import FLOORS from `src/lib/landing/floors.ts`** (remove local const).
2. **Wrap mount in lazy guard**: only run three.js setup when `useInView({ rootMargin: '100% 0px' })` reports `isInView === true`. Guard render loop with same flag.
3. **Add MallScrollController class** (private to file or extracted) encapsulating `targetY`, `camY`, easing factor, `prefersReducedMotion` snap mode.
4. **Add hysteresis to active-floor switching** (small dead-band: switch when `(progress * FLOORS.length) - floorIdx > 0.6` toward next floor).
5. **Cap pixelRatio**: use `Math.min(window.devicePixelRatio, isLowPowerDevice() ? 1 : 2)`.
6. **Reduce walker/rider counts on low-power**.
7. **Pause animate() when not in view** (skip RAF callback work; still scheduled to keep responsiveness when scrolled back).
8. **Add raycaster** on canvas pointerup: maintain a `Map<floorIndex, THREE.Group>` of floor groups (added during `buildFloor`); `raycaster.intersectObjects(floorGroups, true)` → call `onFloorClick(idx)` prop.
9. **Add `openFloor` state**; show `<FloorActionPanel>`; clicking pill or 3D mesh sets it; closing clears it.
10. **Improve disposal**: traverse and dispose `MeshLambertMaterial` (calls `.map?.dispose()` on textures), call `renderer.forceContextLoss()`.
11. **Throttle scroll listener** with single-RAF guard (already partially present — keep + verify).
12. **Fix RTL sidebar slide direction in Navbar** (separate file, see below).

Public API (props): currently none, stays self-contained. Internal state additions:

```ts
const [openFloor, setOpenFloor] = useState<Floor | null>(null);
const [isReady, setIsReady] = useState(false); // true after lazy init
```

### `src/components/landing/Navbar.tsx` (PATCHED)

Edits:

1. **RTL slide direction**: in RTL the sidebar should slide in from the right (where the hamburger button visually lives in RTL). Current code positions the panel at `left-0` and translates `-translate-x-full`. Switch to logical positioning using `right-0` + `translate-x-full` or use `inset-inline-end-0` with logical CSS. Keep both LTR and RTL working via `dir`-aware classes.
2. **Focus trap**: when sidebar opens, trap focus inside `<aside>`; on close, restore focus to the hamburger button (store ref).
3. **aria-controls / aria-expanded** on hamburger pointing to sidebar id.
4. **Scroll progress correctness**: existing `ScrollProgress` is fine; verify that it doesn't trigger memory churn (it doesn't — single state).
5. **Smooth scroll with header offset**: intercept anchor link clicks and scroll using `getBoundingClientRect().top + window.scrollY - HEADER_HEIGHT` (HEADER_HEIGHT = 72px desktop / 64px mobile, derived from a CSS variable `--header-h`).
6. **No layout shift on condense**: the height change from 72px → 60px on scroll currently causes a small shift on the hero. Fix by always reserving 72px layout height and animating only padding/inner content height.
7. **Prefetch optimization**: `<a href>` for `/register` and `/login` should remain anchors (no client routing required); they're fine.

### Section components (Hero, Features, HowItWorks, Testimonials, Pricing, CTA, Footer) — RESPONSIVE PASS

Each section gets a small audit-and-fix pass (not rewrite):

- Replace any hardcoded `text-4xl` heading with fluid `text-[clamp(...)]` using a shared scale.
- Ensure any flex row uses `flex-col md:flex-row` patterns where stacking improves mobile readability.
- Tap targets `< 44px` get padded.
- Confirm horizontal scrolling never appears at 320px (audit by adding `overflow-x: clip` on `<main>` if needed; already `overflow-x-hidden`).
- Add `motion-reduce:transform-none motion-reduce:animate-none` Tailwind variants where decorative animations exist.

We will not change the visual design language; only fix breakages and add reduced-motion fallbacks.

## Data Models

### `Floor` (defined above)

Concrete data:

```ts
[
  { index: 0, short: 'LG', label: 'پارکینگ و خدمات',  sub: 'Lower Ground', worldY: 0,    accent: '#38bdf8',
    description: 'خدمات لجستیک، پارکینگ، انبار و پشتیبانی فروشگاه‌ها در طبقه پایین.',
    categories: [{id:'logistics',label:'لجستیک'},{id:'support',label:'پشتیبانی'},{id:'storage',label:'انبار'}],
    ctas: [
      {id:'register', label:'افتتاح فروشگاه رایگان', href:'/register', variant:'primary'},
      {id:'pricing', label:'مشاهده تعرفه‌ها', href:'#pricing', variant:'secondary'},
    ],
  },
  { index: 1, short: 'GF', label: 'مد و سبک زندگی',  sub: 'Ground Floor', worldY: 4.4,  accent: '#fbbf24',
    description: 'پوشاک، اکسسوری و سبک زندگی — جایی که برندهای محبوب اینستاگرامی فروشگاه راه‌اندازی می‌کنند.',
    categories: [{id:'fashion',label:'پوشاک'},{id:'beauty',label:'زیبایی'},{id:'jewelry',label:'جواهرات'},{id:'home',label:'خانه'}],
    ctas: [
      {id:'register', label:'فروشگاه مد خود را بسازید', href:'/register', variant:'primary'},
      {id:'sample', label:'نمونه فروشگاه‌ها', href:'/demoshop', variant:'secondary'},
    ],
  },
  { index: 2, short: 'F1', label: 'ورزش و سرگرمی',   sub: 'First Floor',  worldY: 8.8,  accent: '#c084fc',
    description: 'لوازم ورزشی، گجت‌ها و سرگرمی — برای کسب‌و‌کارهای فعال در این حوزه.',
    categories: [{id:'sports',label:'ورزشی'},{id:'tech',label:'گجت'},{id:'gaming',label:'گیمینگ'},{id:'music',label:'موسیقی'}],
    ctas: [
      {id:'register', label:'افتتاح فروشگاه ورزشی', href:'/register', variant:'primary'},
      {id:'features', label:'ویژگی‌های پلتفرم', href:'#features', variant:'secondary'},
    ],
  },
  { index: 3, short: 'RG', label: 'باغ و کافه پشت‌بام', sub: 'Roof Garden', worldY: 13.2, accent: '#34d399',
    description: 'فضای ویژه برای کسب‌و‌کارهای غذا، نوشیدنی و کافه — با حال‌و‌هوای روف‌گاردن.',
    categories: [{id:'cafe',label:'کافه'},{id:'food',label:'غذا'},{id:'drinks',label:'نوشیدنی'},{id:'sweets',label:'شیرینی'}],
    ctas: [
      {id:'register', label:'فروشگاه کافه خود را بسازید', href:'/register', variant:'primary'},
      {id:'how', label:'نحوه کار', href:'#how-it-works', variant:'secondary'},
    ],
  },
]
```

### Token system (CSS variables in `globals.css`)

```css
:root {
  --header-h: 72px;
  --header-h-mobile: 64px;
  --accent-sky: #38bdf8;
  --accent-amber: #fbbf24;
  --accent-violet: #c084fc;
  --accent-green: #34d399;

  /* Fluid type scale */
  --fs-display: clamp(2.25rem, 4vw + 1rem, 5rem);
  --fs-h1:      clamp(1.75rem, 3vw + 0.75rem, 3.5rem);
  --fs-h2:      clamp(1.5rem, 2vw + 0.5rem, 2.5rem);
  --fs-h3:      clamp(1.25rem, 1.5vw + 0.25rem, 1.75rem);
  --fs-body:    clamp(0.95rem, 0.4vw + 0.85rem, 1.125rem);

  /* Motion */
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-soft: cubic-bezier(0.4, 0, 0.2, 1);
  --motion-fast: 180ms;
  --motion-base: 280ms;
  --motion-slow: 480ms;
}

@media (max-width: 767px) {
  :root { --header-h: var(--header-h-mobile); }
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --motion-fast: 0ms; --motion-base: 0ms; --motion-slow: 0ms;
  }
}
```

## Error Handling

- **WebGL unavailable / context lost**: `MallScene` checks `renderer = new THREE.WebGLRenderer(...)` with try/catch; on failure renders a static fallback image/poster + scroll indicator + same `<FloorActionPanel>` triggers (HUD remains usable). Log a single warning, no thrown error.
- **`renderer.forceContextLoss()` on unmount** prevents lingering GL resources during HMR.
- **IntersectionObserver unsupported (legacy)**: fall back to mounting the scene immediately.
- **Modal portal SSR**: `Modal` returns `null` on first render if `typeof window === 'undefined'`, then mounts post-hydration to avoid SSR mismatch.
- **Hash anchor missing**: smooth-scroll handler no-ops when target id not found, never throws.
- **Reduced motion failures**: every animation path checks the hook's value; we never assume motion is allowed.

## Testing Strategy

We will use the project's existing test stack (vitest + Testing Library + jsdom) plus `fast-check` for property-based correctness on the scroll/floor mapping logic.

### Correctness properties (PBT)

1. **Scroll → floor mapping is monotonic and bounded**
   For any normalized progress `p ∈ [0, 1]`, `progressToFloor(p)` returns an integer in `[0, FLOORS.length - 1]`, and is non-decreasing as `p` increases.

2. **Hysteresis prevents flicker**
   For any sequence of progress values that oscillate within ±0.05 around a floor boundary, the active-floor index changes at most once. Encoded as: starting from a boundary `b`, applying noise `(b ± ε)` with `ε ≤ DEADBAND` produces a constant active floor.

3. **Floor data integrity**
   For every `Floor` in `FLOORS`: `index ∈ [0, length-1]`, `worldY` is non-negative, `ctas.length ≥ 1`, every CTA `href` is non-empty.

4. **Modal focus invariant**
   When `<FloorActionPanel floor={x}>` is open, `document.activeElement` is contained within the panel; closing returns focus to the opener (verified via Testing Library + `userEvent`).

5. **Scroll-lock invariant**
   When any modal is open, `document.body.style.overflow === 'hidden'` (or position-fixed strategy active). When all modals are closed, body scrolling is restored.

### Unit tests

- `useReducedMotion` returns the matching media query value, updates on change.
- `useInView` toggles on intersection events.
- `useScrollLock` saves and restores scrollY on iOS-style strategy.
- `floors.ts` exports stable, unique `index` values 0..3.
- `progressToFloor()` table tests.

### Component tests

- `Navbar`: opens sheet on hamburger click, closes on Escape, focus trapped, focus restored to hamburger on close.
- `FloorActionPanel`: renders title/description/CTAs from a `Floor` prop; close button works; backdrop click closes; Escape closes; CTAs link to expected hrefs.
- `PasajMall` smoke test: mounts without throwing in jsdom (three.js render loop is skipped because IntersectionObserver always reports false in jsdom by default; we mock it to false to verify gating).

### Integration / visual checks (manual)

- Resize through 320 / 480 / 768 / 1024 / 1440 / 1920 / 2560 widths with no horizontal scroll.
- Lighthouse run: Performance ≥ 85 desktop, Accessibility ≥ 95.
- Throttled CPU + slow-3G network: page interactive within targets from Requirement 1.
- DevTools "emulate prefers-reduced-motion: reduce" → all decorative animation stops; modal opens instantly.
- Memory profile: 5 navigations into and out of `/` show no growing detached DOM nodes for the canvas.

### Browser matrix

Chrome 120+, Safari 17+, Firefox 120+, Edge 120+, iOS Safari 16+, Android Chrome 120+.

## Implementation Notes

- Keep all changes additive where possible; avoid touching component visual styles unless required to fix a bug or responsiveness issue.
- Confirm `LandingScrollAnimation.tsx` is unused (grep imports) before deletion. If unused, delete; if referenced, mark deprecated and route callers to `PasajMall`.
- All new files under `src/lib/landing/` and `src/hooks/` to keep the components folder lean.
- New code follows existing project conventions: TypeScript, function components, Tailwind, no new runtime dependencies (focus-trap and dialog primitives are tiny custom utilities).
