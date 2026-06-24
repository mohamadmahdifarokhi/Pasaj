# Design Document — UI/UX Overhaul

## Overview

This design operationalizes the platform-wide UI/UX overhaul defined in `requirements.md`. Every Public_Surface (Landing, Storefront, Marketplace, Info_Page, Auth_Flows) and the authenticated Dashboard becomes a thin consumer of a single Design_System whose source of truth is `design-system/pasaj/MASTER.md`. Tokens flow from MASTER.md → `:root` CSS custom properties in `globals.css` → Tailwind theme entries that reference those custom properties → utility classes used by components. One icon set (Lucide) replaces emoji-as-icons and the current Heroicons mix. RTL correctness, accessibility, and performance gates are enforced as cross-cutting concerns, not per-surface afterthoughts.

The marketing landing page (`/`) participates in this overhaul **only** at the platform-wide layer (tokens, icons, Floating_Header, RTL/a11y). Its 3D mall scroll mechanic, floor selection, action panels, and hero CTA timing remain governed by `.kiro/specs/landing-page-redesign/requirements.md` and are explicitly out of scope for this design.

### Goals

1. Eliminate Hard_Coded_Color values from UI chrome by routing every chrome decision through a token.
2. Eliminate emoji-as-icon usage and split icon sets by standardizing on Lucide.
3. Redesign Dashboard, Storefront, Marketplace, Auth_Flows, and Info_Pages against the patterns recorded in MASTER.md.
4. Make RTL, accessibility, and performance gates reproducible (lint rules, Lighthouse CI, Playwright checks).
5. Preserve existing routing, data fetching, and product semantics; the overhaul is purely visual and interaction-level.

### Non-Goals

- Backend, API, or database design (out of scope).
- Landing page internals (3D mall mechanic, floor panels, hero CTA timing) — owned by `landing-page-redesign`.
- New product features (e.g., new dashboard widgets beyond the Bento_Overview, new storefront capabilities).
- Light-mode polish beyond what MASTER.md already specifies; the platform stays dark-first.

### Surface Ownership Map

| Surface                          | Route                | Owning spec for behavior   | Owning spec for chrome (tokens/icons/header) |
|----------------------------------|----------------------|----------------------------|-----------------------------------------------|
| Landing                          | `/`                  | `landing-page-redesign`    | This spec                                     |
| Storefront                       | `/[username]`        | This spec                  | This spec                                     |
| Marketplace                      | `/products`          | This spec                  | This spec                                     |
| Auth_Flows                       | `/login`, `/register`, `/claim`, `/dashboard/verify` | This spec | This spec |
| Info_Page                        | `/pricing`, `/help`, `/contact`, `/terms`, `/privacy`, … | This spec | This spec |
| Dashboard                        | `/dashboard/*`       | This spec                  | This spec                                     |

---

## Architecture

### Token pipeline

```mermaid
flowchart LR
  A[design-system/pasaj/MASTER.md<br/>Single source of truth] -->|values| B[globals.css<br/>:root CSS custom properties]
  A -->|values| C[design-system/pasaj/pages/*.md<br/>Page-specific overrides]
  B --> D[tailwind.config.js<br/>theme extends with var(--token)]
  D --> E[Utility classes<br/>bg-surface-1, p-md, rounded-lg, …]
  B --> F[Component CSS modules<br/>direct var(--token) references]
  E --> G[React components]
  F --> G
  C -.scoped overrides.-> G
  G --> H[Rendered Public_Surfaces and Dashboard]

  subgraph user_pref [User preference]
    R[prefers-reduced-motion]
  end
  R -->|@media query| B
```

The pipeline is one-directional. Components never bypass tokens to apply chrome colors; lint rules (Section 13) enforce this at PR time.

### App Router route-group strategy

Next.js App Router lets us colocate two distinct shell layouts without conditional logic at render time. The Dashboard and the Public_Surfaces never share a parent layout, which makes "exactly one of FloatingHeader or DashboardShell renders" a structural guarantee, not a runtime check.

```mermaid
flowchart TB
  R[app/layout.tsx<br/>RootLayout: html lang=fa dir=rtl, fonts, providers]
  R --> P[app/(public)/layout.tsx<br/>FloatingHeader + main + Footer]
  R --> D[app/dashboard/layout.tsx<br/>DashboardShell: Sidebar + TopBar]
  R --> A[app/(auth)/layout.tsx<br/>AuthLayout: centered column, no header chrome]

  P --> P1[app/(public)/page.tsx — Landing /]
  P --> P2["app/(public)/[username]/page.tsx — Storefront"]
  P --> P3[app/(public)/products/page.tsx — Marketplace]
  P --> P4[app/(public)/pricing/page.tsx + help, contact, terms, privacy]

  D --> D1[app/dashboard/page.tsx — Bento_Overview]
  D --> D2[app/dashboard/analytics/page.tsx]
  D --> D3[app/dashboard/content/page.tsx]
  D --> D4[app/dashboard/products/page.tsx]
  D --> D5[app/dashboard/branding/page.tsx]
  D --> D6[app/dashboard/wallet/page.tsx]
  D --> D7[app/dashboard/settings/page.tsx]
  D --> D8[app/dashboard/verify/page.tsx — uses AuthLayout slot]

  A --> A1[app/(auth)/login/page.tsx]
  A --> A2[app/(auth)/register/page.tsx]
  A --> A3[app/(auth)/claim/page.tsx]
```

Route groups `(public)` and `(auth)` do not contribute URL segments. The Dashboard already has its real `/dashboard` segment, so it does not need a group. `dashboard/verify` uses the `AuthLayout` shape but lives under the `dashboard` segment because of existing routing — its layout file imports the same `AuthLayout` component.

### Per-surface application of the Design_System

| Surface       | Pattern (MASTER.md)            | Header chrome    | Numeral policy                              |
|---------------|--------------------------------|------------------|---------------------------------------------|
| Landing       | Hero-Centric + 3D Mall          | FloatingHeader   | Persian in prose, Latin in stat counters     |
| Storefront    | Video-First Hero + Shoppable    | FloatingHeader   | Persian in prose, Latin in price tabular    |
| Marketplace   | Marketplace / Directory         | FloatingHeader   | Persian in prose, Latin in result counts    |
| Auth_Flows    | Minimal & Direct                | AuthLayout (no nav) | Persian in copy, Latin in inputs scoped LTR |
| Info_Page     | Centered prose column           | FloatingHeader   | Persian in prose, Latin in pricing tables   |
| Dashboard     | Sidebar shell + Bento overview  | DashboardShell   | Persian in prose, Latin in dense tables/charts |

### Page-specific overrides retrieval rule

When a component is being styled for a specific surface, the retrieval rule from MASTER.md applies: check `design-system/pasaj/pages/<surface>.md` first; if present, its rules override MASTER. If absent, MASTER applies. The retrieval helper lives in `design-system/pasaj/README.md` and is consulted by the implementer — it is not loaded at runtime by the app.

**Validates: Requirements 1, 8, 13**

---

## Components and Interfaces

### 1. Token system

#### `:root` CSS custom property map (sourced 1:1 from MASTER.md)

```css
:root {
  /* Surfaces */
  --surface-0: #0a0a12;
  --surface-1: #0f172a;
  --surface-2: #1e293b;

  /* Brand */
  --brand-500: #0ea5e9;
  --brand-600: #0284c7;
  --brand-700: #0369a1;

  /* Semantic */
  --success: #22c55e;
  --warning: #f59e0b;
  --danger:  #ef4444;

  /* Text */
  --text-on-dark:  #f8fafc;
  --muted-on-dark: #94a3b8;
  --bg-light:      #f8fafc;
  --text-on-light: #020617;
  --muted-on-light:#475569;

  /* Spacing */
  --space-xs:  4px;
  --space-sm:  8px;
  --space-md:  16px;
  --space-lg:  24px;
  --space-xl:  32px;
  --space-2xl: 48px;
  --space-3xl: 64px;

  /* Radii */
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 16px;
  --radius-pill: 9999px;

  /* Shadows */
  --shadow-sm: 0 1px 2px rgba(2, 6, 23, 0.4);
  --shadow-md: 0 6px 16px rgba(2, 6, 23, 0.45);
  --shadow-lg: 0 18px 40px rgba(2, 6, 23, 0.55);
  --shadow-glow-brand: 0 0 32px rgba(14, 165, 233, 0.45);

  /* Motion */
  --motion-fast: 180ms;
  --motion-base: 280ms;
  --motion-slow: 480ms;
  --ease-out:  cubic-bezier(0.16, 1, 0.3, 1);
  --ease-soft: cubic-bezier(0.4, 0, 0.2, 1);

  /* Fluid type */
  --fs-display: clamp(2.25rem, 4vw + 1rem, 5rem);
  --fs-h1:      clamp(1.75rem, 3vw + 0.75rem, 3.5rem);
  --fs-h2:      clamp(1.5rem, 2vw + 0.5rem, 2.5rem);
  --fs-h3:      clamp(1.25rem, 1.5vw + 0.25rem, 1.75rem);
  --fs-body:    clamp(0.95rem, 0.4vw + 0.85rem, 1.125rem);

  /* Layout */
  --header-h: 72px;
  --header-h-mobile: 64px;
}

@media (max-width: 767px) {
  :root { --header-h: var(--header-h-mobile); }
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --motion-fast: 0ms;
    --motion-base: 0ms;
    --motion-slow: 0ms;
  }
}
```

#### Tailwind theme extension shape

```js
// tailwind.config.js (excerpt)
module.exports = {
  theme: {
    extend: {
      colors: {
        // Existing primary.* palette retained — Pasaj brand identity.
        primary: { /* unchanged 50–900 sky scale */ },

        // New token-backed roles. Use these for chrome.
        surface: {
          0: 'var(--surface-0)',
          1: 'var(--surface-1)',
          2: 'var(--surface-2)',
        },
        brand: {
          500: 'var(--brand-500)',
          600: 'var(--brand-600)',
          700: 'var(--brand-700)',
        },
        success: 'var(--success)',
        warning: 'var(--warning)',
        danger:  'var(--danger)',
        'text-dark':  'var(--text-on-dark)',
        'muted-dark': 'var(--muted-on-dark)',
        'text-light':  'var(--text-on-light)',
        'muted-light': 'var(--muted-on-light)',
      },
      spacing: {
        xs: 'var(--space-xs)',
        sm: 'var(--space-sm)',
        md: 'var(--space-md)',
        lg: 'var(--space-lg)',
        xl: 'var(--space-xl)',
        '2xl': 'var(--space-2xl)',
        '3xl': 'var(--space-3xl)',
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        pill: 'var(--radius-pill)',
      },
      boxShadow: {
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
        'glow-brand': 'var(--shadow-glow-brand)',
      },
      transitionDuration: {
        fast: 'var(--motion-fast)',
        base: 'var(--motion-base)',
        slow: 'var(--motion-slow)',
      },
      transitionTimingFunction: {
        out:  'var(--ease-out)',
        soft: 'var(--ease-soft)',
      },
      fontSize: {
        display: 'var(--fs-display)',
        h1:      'var(--fs-h1)',
        h2:      'var(--fs-h2)',
        h3:      'var(--fs-h3)',
        body:    'var(--fs-body)',
      },
    },
  },
};
```

#### Migration plan from existing hard-coded values

- The existing `primary.50–900` palette **stays** — it is the platform's brand identity and already aligns with `--brand-500/600/700`. Components keep using `bg-primary-500` etc. New chrome consumes the `bg-brand-500` / `bg-surface-1` aliases when the role is semantic rather than brand-pinned.
- Legacy gradients (`insta-gradient`, `insta-gradient-tr`, `insta-story`, `candy`, `aurora`, `ocean`, `sunset`) are **scoped to social-commerce surfaces only** (Storefront hero, marketing landing decorative layers, Instagram-style content cards). They are forbidden in Dashboard chrome and Auth_Flows. A lint rule (`no-restricted-classes`) flags `insta-*`, `candy`, `aurora` usage in files under `app/dashboard/` and `app/(auth)/`.
- Existing `text-gradient-insta`, `text-gradient-candy`, `text-gradient-aurora` utilities stay in `globals.css` but get a `/* design-system: scoped to social commerce surfaces */` comment.
- Hard_Coded_Color audit script (Section 12) lists every literal hex/rgb in `className`/`style` attributes and CSS modules; the migration consumes that list as a TODO backlog.

**Validates: Requirements 1, 12**

---

### 2. Icon wrapper component (`<Icon />`)

#### Decision: Lucide

We pick **Lucide** over Heroicons for three reasons. Lucide ships per-icon ESM modules so `import { ChevronRight } from 'lucide-react'` produces a tree-shaken bundle of only what is used; coverage is broader (1,400+ icons) than Heroicons' ~300; and the shadcn ecosystem (which we may adopt incrementally) defaults to Lucide. MASTER.md's "Anti-Patterns" line "Mixed icon sets (only Heroicons OR Lucide, not both)" is updated in the same change to record the decision.

#### Component shape

```ts
// packages/frontend/src/components/ui/Icon.tsx
import * as Lucide from 'lucide-react';
import type { LucideProps } from 'lucide-react';

export type IconName = keyof typeof Lucide;

export interface IconProps extends Omit<LucideProps, 'ref'> {
  /** Lucide icon name, e.g. "ChevronRight". */
  name: IconName;
  /**
   * If true, the icon mirrors under RTL (chevrons, arrows, back/forward).
   * Defaults to false. Use ChevronStart / ChevronEnd aliases for the common
   * inline-axis pattern instead of setting this manually.
   */
  directional?: boolean;
  /**
   * Visible label for screen readers when the icon is the only content.
   * If omitted, the icon is treated as decorative (aria-hidden="true").
   */
  'aria-label'?: string;
  /** Tailwind size — defaults to w-5 h-5. */
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

export function Icon({
  name,
  directional = false,
  size = 'md',
  className,
  ...rest
}: IconProps): JSX.Element;

// Convenience aliases that bake in directional mirroring.
export const ChevronStart: React.FC<Omit<IconProps, 'name' | 'directional'>>;
export const ChevronEnd:   React.FC<Omit<IconProps, 'name' | 'directional'>>;
export const ArrowStart:   React.FC<Omit<IconProps, 'name' | 'directional'>>;
export const ArrowEnd:     React.FC<Omit<IconProps, 'name' | 'directional'>>;
```

Behavior:

- Defaults `aria-hidden="true"` when no `aria-label` is provided; sets `role="img"` and `aria-label` when it is.
- When `directional` is true and the document has `dir="rtl"`, applies `transform: scaleX(-1)`.
- Sizes resolve to `w-4 h-4`, `w-5 h-5`, `w-6 h-6`, `w-7 h-7` for xs/sm/md/lg respectively. ViewBox is fixed at 24×24 (Lucide default).
- Brand glyphs (Instagram, Telegram) are imported from a separate `<BrandIcon />` helper and **never** mirror under RTL.

#### Migration plan

1. Codemod `scripts/migrate-icons.mjs` walks `packages/frontend/src/**/*.{ts,tsx}` and reports occurrences of:
   - emoji characters used inside button/nav/list-item children (Unicode property escape: `\p{Extended_Pictographic}`),
   - `import * from '@heroicons/react/...'` statements,
   - inline SVG elements with no `aria-hidden` and no `aria-label`.
2. Each report row maps emoji → Lucide name (manual review per row; e.g. `🛒` → `ShoppingCart`, `📊` → `BarChart3`, `⚙️` → `Settings`).
3. Heroicons imports are rewritten to Lucide names by table lookup.
4. The codemod runs in a single PR per phase (token foundation phase migrates Dashboard chrome; the Storefront/Marketplace phases migrate their respective surfaces).
5. After migration, `@heroicons/react` is removed from `package.json` and an ESLint rule bans re-importing it.

#### MASTER.md update

The "Component Specs" section of MASTER.md gains a row recording the choice: "Icon set: **Lucide** (`lucide-react`) — fixed 24×24 viewBox, sized via `w-4/5/6/7 h-4/5/6/7`". Anti-patterns entry "Mixed icon sets (only Heroicons OR Lucide, not both)" is amended to "Mixed icon sets — **Lucide is the chosen set**".

**Validates: Requirements 2, 9 (chevron mirroring)**

---

### 3. DashboardShell

#### Composition

```ts
// packages/frontend/src/components/dashboard/DashboardShell.tsx
export interface DashboardShellProps {
  user: { displayName: string; avatarUrl?: string };
  children: React.ReactNode;
}

export function DashboardShell(props: DashboardShellProps): JSX.Element;
// Renders: <aside DashboardSidebar /> + <header DashboardTopBar /> + <main>{children}</main>
// Layout: CSS grid, [sidebar 280px] [main 1fr] on >=1024px; [main 1fr] on <1024px (sidebar becomes drawer)
```

#### `DashboardSidebar`

```ts
export interface DashboardSidebarItem {
  href: string;            // e.g. "/dashboard/analytics"
  labelFa: string;         // e.g. "تحلیل‌ها"
  icon: IconName;          // Lucide name
  badge?: number | string; // optional notification badge
}

export interface DashboardSidebarProps {
  items: DashboardSidebarItem[];
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}
```

Items (initial set, Persian labels): `پیشخوان` (LayoutDashboard), `تحلیل‌ها` (BarChart3), `محتوا` (LayoutGrid), `محصولات` (Package), `برندینگ` (Palette), `کیف پول` (Wallet), `تنظیمات` (Settings).

Active-state visual: a 3px inline-start accent bar in `--brand-500`, item background fills with `--surface-2`, label color is `--text-on-dark`. The non-color cue is the inline-start bar (Requirement 10.9). `aria-current="page"` is set on the active link.

Collapse-to-drawer at `<1024px`: the aside is removed from layout flow and rendered as a fixed-position panel that translates in from `inset-inline-start` (under RTL this is the right edge). The drawer reuses `useFocusTrap` (Section 11) and `useBodyScrollLock` (a small wrapper around `document.body.style.overflow`).

#### `DashboardOverview` Bento grid

```css
.bento {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  grid-auto-rows: 120px;
  gap: var(--space-md);
}
.bento > .card-revenue   { grid-column: span 6; grid-row: span 2; }
.bento > .card-recent    { grid-column: span 6; grid-row: span 2; }
.bento > .card-products  { grid-column: span 4; grid-row: span 1; }
.bento > .card-wallet    { grid-column: span 4; grid-row: span 1; }
.bento > .card-actions   { grid-column: span 4; grid-row: span 1; }

@media (max-width: 767px) {
  .bento { grid-template-columns: 1fr; }
  .bento > * { grid-column: 1 / -1; grid-row: auto; }
}
```

The grid uses CSS Grid `grid-column: span N` because tracks must be explicit (Tailwind's `col-span-*` works fine; the CSS above is the canonical reference). Mobile collapses to single column.

#### Card states

Every Dashboard card renders one of four states, selected at the parent component:

| State    | Visual                                                                          |
|----------|----------------------------------------------------------------------------------|
| idle     | `bg-surface-1 border border-white/10 rounded-lg p-lg`                            |
| hover    | `border-color: rgba(14,165,233,0.4); box-shadow: var(--shadow-md)` over `--motion-base` |
| loading  | Skeleton: shimmering placeholder bars at the same dimensions as the final content |
| error    | `border-color: var(--danger)`, error message + retry button (Lucide `RotateCcw`) |

#### `<Num>` component for numeral switching

```ts
// packages/frontend/src/components/ui/Num.tsx
export interface NumProps {
  value: number | string;
  /**
   * "prose" → Persian numerals (۱۲۳).
   * "tabular" → Latin numerals + tabular figures (123).
   */
  context: 'prose' | 'tabular';
  /** Optional thousands separator. Defaults to '٬' (Persian) for prose, ',' for tabular. */
  separator?: string;
}

export function Num(props: NumProps): JSX.Element;
```

Implementation calls `toPersianDigits` (Section 10) for prose and emits `<span style="font-feature-settings: 'tnum'">` for tabular.

**Validates: Requirements 3, 9 (numeral policy), 10**

---

### 4. Storefront

#### `StorefrontHero`

```ts
export interface StorefrontHeroProps {
  shop: {
    username: string;
    nameFa: string;
    bioFa: string;
    heroMedia: { kind: 'video'; src: string; posterSrc: string }
             | { kind: 'image'; src: string; alt: string };
  };
  primaryCtaHref: string;
}
```

Behavior:

- `kind === 'video'`: renders `<video autoPlay muted playsInline loop poster={posterSrc} />` with an IntersectionObserver (`threshold: 0.5`) that calls `pause()` when intersection ratio drops below 0.5 and `play()` when it rises above 0.5.
- Poster image is preloaded as the LCP candidate (`<link rel="preload" as="image" />` injected via `next/head` for the hero route). Width/height attributes are mandatory to prevent CLS (Requirement 11.7).
- `kind === 'image'`: renders `next/image` with explicit `width`/`height` and `priority`.
- Hero occupies `min-height: 60vh` on mobile and `min-height: 50vh` on desktop, matching Requirement 4.1.
- Text alignment uses `text-align: start`. Padding uses `padding-inline-*`.

#### Shoppable grid (refactor of `StorefrontExplore`)

```ts
export interface StorefrontGridProps {
  items: StorefrontGridItem[];
  isLoading: boolean;
  emptyState?: React.ReactNode;
}
export interface StorefrontGridItem {
  id: string;
  mediaSrc: string;
  mediaAlt: string;
  hasProductTags: boolean;
  href: string; // product detail or modal trigger
}
```

Grid columns: 2 below 640px, 3 at 640–1023px, 4 at 1024px+ (Tailwind `grid-cols-2 sm:grid-cols-3 lg:grid-cols-4`). When `hasProductTags` is true, an inline-end-aligned tag badge (Lucide `Tag`) overlays the media. While `isLoading`, items render skeleton placeholders sized to the final aspect ratio (`aspect-square` by default) so CLS stays at zero. Empty state renders the provided node or a default `<EmptyState>` with a Lucide `Inbox` icon and Persian copy "هنوز پستی منتشر نشده".

Error state: a centered card with Lucide `AlertCircle`, a Persian error message, and a retry button.

**Validates: Requirements 4, 11 (CLS, LCP)**

---

### 5. Marketplace explore

#### `MarketplaceSearch`

```ts
export interface MarketplaceSearchProps {
  initialQuery?: string;
  popularSearches: string[]; // ≥ 6 desktop, ≥ 4 mobile (slice on render)
  onSubmit: (query: string) => void;
}
```

Renders on top of the page above the fold. The `<input>` is the topmost interactive element, sized `w-full md:w-3/5`, type `search`, with a Lucide `Search` icon as the inline-start adornment. On submit the parent updates the URL search param and refetches; we reuse the existing `SmartSearch.tsx` data hook if its API matches (it currently exports a `useSmartSearch(query)` hook; adapter wraps it). Popular-search chips render below as buttons; activating one fills the input and submits.

#### `CategoryBrowser` — horizontal scroll on mobile, no page leakage

```css
.category-browser {
  display: flex;
  gap: var(--space-md);
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  -webkit-overflow-scrolling: touch;
}
.category-browser > * { scroll-snap-align: start; flex: 0 0 auto; }

/* Critical: parent must clip horizontal overflow so the scroll doesn't leak
   to the page body. We use overflow: clip (not hidden) because clip preserves
   the inline-axis scroll on the child while preventing parent ancestors from
   being asked to scroll horizontally. */
.category-browser-wrapper { overflow-x: clip; }

@media (min-width: 768px) {
  .category-browser { overflow-x: visible; flex-wrap: wrap; }
  .category-browser-wrapper { overflow-x: visible; }
}
```

The `overflow: clip` on the wrapper is the key Requirement 5.8 satisfier — it prevents the inner scroll from causing horizontal overflow at the document level while still allowing the inner row to scroll.

#### Loading / empty / no-results states

- Loading: 6 skeleton category tiles + 9 skeleton product cards (sized to final aspect ratio).
- Empty (no shops indexed yet): centered card, Lucide `Store`, Persian copy "هنوز فروشگاهی ثبت نشده".
- No-results (search returned 0): centered card, Lucide `SearchX`, Persian copy "نتیجه‌ای پیدا نشد"+ link "همه فروشگاه‌ها →".

#### Reuse strategy

`SmartSearch.tsx` is reused as the data layer if its public hook surface matches; if it embeds chrome, the chrome is extracted into `MarketplaceSearch` and `SmartSearch` becomes the data-only utility.

**Validates: Requirements 5, 11**

---

### 6. Auth_Flows

#### Shared `AuthLayout`

```ts
export interface AuthLayoutProps {
  children: React.ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className="min-h-screen grid place-items-center px-md md:px-0">
      <div className="w-full max-w-[480px]">
        <Logo className="mx-auto mb-xl" />
        {children}
      </div>
    </main>
  );
}
```

Centered column, max 480px on desktop, full-width with `--space-md` inline padding on mobile. No `FloatingHeader` (Requirement 8 mutual exclusion).

#### `AuthForm` patterns: `<Field>` primitive

```ts
export interface FieldProps {
  id: string;
  labelFa: string;
  helpFa?: string;
  errorFa?: string;
  children: React.ReactElement;     // the input element
  /** When true, scopes the inline value direction to LTR (email, URL, phone). */
  ltrValue?: boolean;
}

export function Field(props: FieldProps): JSX.Element;
```

`<Field>` wires `aria-describedby` to the help and error nodes, sets `aria-invalid` when `errorFa` is present, and clones `children` to inject `id`, `aria-describedby`, and (when `ltrValue`) `dir="ltr"` plus `style={{ textAlign: 'start' }}`.

Error rendering: inline below the input, Lucide `AlertCircle` icon, Persian copy, color `var(--danger)`.

#### OAuth-first ordering

The auth pages render OAuth provider buttons (whichever the backend supports — initially Google and possibly GitHub for shop-owner accounts; the spec is conditional on backend support per Requirement 6.5) above the email/phone form, separated by a horizontal divider with the label "یا" centered on the line:

```html
<div class="my-lg flex items-center gap-md text-muted-dark text-sm">
  <span class="h-px flex-1 bg-white/10"></span>
  <span>یا</span>
  <span class="h-px flex-1 bg-white/10"></span>
</div>
```

If the backend supports zero OAuth providers at runtime, the divider and provider buttons are not rendered.

#### Submission state machine

```ts
type AuthState =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'error'; firstErrorFieldId: string; errors: Record<string, string> }
  | { kind: 'success' };
```

Transitions:

- `idle → submitting` on submit; primary button shows in-button spinner (Lucide `Loader2` with `animate-spin`), button sets `aria-busy="true"`, form rejects further submits.
- `submitting → error` on validation/server failure; focus moves to `firstErrorFieldId` via `document.getElementById(id)?.focus()`. Password fields preserve their value (we do **not** clear the password on error — UX courtesy).
- `submitting → success` on successful response; navigate via `router.push(...)`.

#### Initial-focus behavior

On mount, the first input receives focus via a `useEffect` that calls `inputRef.current?.focus({ preventScroll: true })`. When `prefers-reduced-motion: reduce` is set the focus is still applied (it is not motion-related). The `useReducedMotion` hook is consulted only for any *animated* focus indicator we might add — not for whether to focus.

**Validates: Requirements 6, 9 (LTR scoping), 10**

---

### 7. Static info pages

#### Refactored `InfoPageLayout`

```ts
export interface InfoPageLayoutProps {
  titleFa: string;            // becomes <h1>
  lastUpdatedIso?: string;    // ISO date in code, formatted Jalali in UI
  children: React.ReactNode;
}

export function InfoPageLayout(props: InfoPageLayoutProps): JSX.Element;
```

Composition:

```tsx
<>
  <FloatingHeader />
  <main className="mx-auto max-w-[820px] px-md md:px-lg pt-3xl pb-2xl">
    <h1 className="text-h1 font-bold mb-lg">{titleFa}</h1>
    {lastUpdatedIso && (
      <p className="text-muted-dark text-sm mb-xl">
        آخرین به‌روزرسانی: {formatJalali(lastUpdatedIso)}
      </p>
    )}
    <article className="prose-pasaj">{children}</article>
  </main>
  <Footer />
</>
```

The `prose-pasaj` class scopes typography:

- Headings bound to fluid type tokens (`--fs-h1` on the page title, `--fs-h2` on `<h2>`, `--fs-h3` on `<h3>`).
- Body line-height between 1.6 and 1.8 (`leading-7`); measure capped via `max-w-[820px]` on the wrapper (Requirement 7.3).
- Vertical spacing between sections is `--space-2xl` (`mt-2xl` on `<h2>`).
- Exactly one `<h1>` per page — enforced by lint rule and code review (no nested `<h1>` permitted in MDX content).

#### Internal vs external link helper

```ts
// packages/frontend/src/components/ui/SmartLink.tsx
export interface SmartLinkProps {
  href: string;
  children: React.ReactNode;
  className?: string;
}
export function SmartLink({ href, ... }: SmartLinkProps): JSX.Element;
// Internal (starts with "/" or matches process.env.NEXT_PUBLIC_APP_ORIGIN):
//   uses next/link, no target.
// External:
//   <a target="_blank" rel="noopener noreferrer">…<Icon name="ExternalLink" /></a>
```

**Validates: Requirements 7**

---

### 8. Global navigation

#### `FloatingHeader`

```ts
export interface FloatingHeaderProps {
  /** Optional active-route override. Defaults to usePathname(). */
  activeHref?: string;
}
```

Visual rules:

- Edge spacing: `top-md inset-x-md` (`top: var(--space-md); inset-inline: var(--space-md)`).
- Border radius: `rounded-pill` (or `rounded-2xl` per MASTER.md aesthetic — chosen `rounded-2xl` to match existing landing).
- Backdrop: `backdrop-blur-md` + translucent `bg-surface-1/70`.
- Two scroll states: **expanded** (>0–24px scroll), **condensed** (>24px scroll). Both transitions run for `var(--motion-base)` with `var(--ease-soft)`. The transition is reversed when scroll position drops back below 24px (no hysteresis beyond a 4px buffer to avoid flicker).
- Active-route indicator: link gets a 2px underline in `--brand-500` plus `aria-current="page"`. The underline is the non-color cue (Requirement 10.9).

Mobile sheet:

- Slides from `inset-inline-end` (right edge under RTL is the inline-end edge). Width `min(85vw, 360px)`.
- Body scroll locked via `useBodyScrollLock`.
- Focus trapped via `useFocusTrap`.
- Closes on Escape, on backdrop click, and on close-button activation. Each path calls `onClose` which restores focus to the hamburger trigger (Requirement 10.8).
- Backdrop is `bg-black/60` with `backdrop-blur-sm`.

Smooth-scroll helper for in-page anchors:

```ts
function scrollToAnchor(hash: string) {
  const el = document.querySelector(hash);
  if (!el) return;
  const headerHeight = parseInt(
    getComputedStyle(document.documentElement).getPropertyValue('--header-h'),
    10,
  ) || 72;
  const top = el.getBoundingClientRect().top + window.scrollY - headerHeight - 8;
  window.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}
```

The header height is read from the live CSS variable, which is what the `--header-h` media-query already adjusts on mobile, so the offset is correct on every breakpoint.

#### Mutual exclusion guarantee

The route-group strategy diagrammed in Architecture means the App Router never instantiates both `FloatingHeader` and `DashboardShell` in the same tree. A unit-level smoke test asserts that `app/(public)/layout.tsx` imports `FloatingHeader` and `app/dashboard/layout.tsx` does not, and vice versa for `DashboardShell`. (Requirement 8.5, 8.6.)

**Validates: Requirements 8, 9 (RTL sheet direction), 10**

---

### 9. Helpers and utilities (shared)

```ts
// packages/frontend/src/lib/i18n/numerals.ts
export function toPersianDigits(value: number | string): string;
export function toLatinDigits(value: number | string): string;

// packages/frontend/src/lib/i18n/jalali.ts
export function formatJalali(iso: string, opts?: { withTime?: boolean }): string;
// e.g. "۱۴۰۳/۰۹/۱۸"  or  "۱۴۰۳/۰۹/۱۸ — ۲۰:۱۵"

// packages/frontend/src/lib/i18n/currency.ts
export function formatCurrencyIRR(
  amountToman: number,
  opts?: { unit?: 'تومان' | 'ریال' }
): string;
// e.g. "۱٬۲۳۴٬۵۶۷ تومان"
```

Implementation notes:

- `toPersianDigits` walks the input as a string and replaces each `0–9` ASCII digit with the corresponding Persian digit U+06F0–U+06F9. It is a string-level operation; it does not parse numbers.
- `toLatinDigits` is its inverse, replacing U+06F0–U+06F9 with `0–9`.
- `formatJalali` uses `dayjs` with `jalaliday` (already a dependency) under the hood; result is fed through `toPersianDigits`.
- `formatCurrencyIRR` formats with the Persian thousands separator U+066C (`٬`), then runs through `toPersianDigits`, then suffixes the unit.

#### Persian `ی` / `ک` enforcement

A repository-wide grep covers `**/*.{ts,tsx,md,mdx,json}` searching for the Arabic forms `\u064A` (`ي`) and `\u0643` (`ك`). Findings are normalized to `\u06CC` and `\u06A9`. Two countermeasures:

1. **Pre-commit hook** (lint-staged + a tiny script) blocks commits that introduce Arabic-form chars in any of those file types.
2. **ESLint custom rule** `no-arabic-yeh-kaf` runs on `**/*.{ts,tsx}` and reports literal Arabic-form chars in JSX text and string literals.

#### Scoped-LTR `<Input>` wrapper

```ts
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Visible Persian label, required for accessibility unless aria-label is passed. */
  labelFa?: string;
  /** Force inline value direction. For email/url/phone, set "ltr". */
  dir?: 'ltr' | 'rtl' | 'auto';
}
```

`<Input dir="ltr">` keeps `text-align: start` so the value reads naturally inside an RTL parent.

#### Logical-property convention and codemod

Existing components use `pl-*`, `pr-*`, `ml-*`, `mr-*`, `left-*`, `right-*`. The codemod `scripts/migrate-logical.mjs` rewrites:

- `pl-X` → `ps-X`, `pr-X` → `pe-X` (Tailwind logical equivalents)
- `ml-X` → `ms-X`, `mr-X` → `me-X`
- `left-X` → `start-X`, `right-X` → `end-X`
- `border-l*` → `border-s*`, etc.

A small set of intentionally physical usages (chart axes, decorative absolute-positioned tilt elements) carry the exemption marker `// design-system-exempt: physical orientation intentional` (Section 13).

**Validates: Requirements 9, 12**

---

### 10. Accessibility primitives

#### Focus-ring utility

```css
.focus-ring {
  outline: none;
}
.focus-ring:focus-visible {
  /* 3:1 against any of our surfaces; ≥2px effective thickness */
  box-shadow:
    0 0 0 2px var(--surface-0),
    0 0 0 4px var(--brand-500);
}
```

Applied via Tailwind plugin: `focus-visible:ring-[2px] focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-0`. Documented as the only sanctioned focus-ring pattern.

#### `useFocusTrap` hook

```ts
export interface UseFocusTrapOptions {
  /** Whether the trap is active (e.g. modal open). */
  isActive: boolean;
  /** Element to restore focus to when the trap deactivates. */
  restoreFocusTo?: HTMLElement | null;
}
export function useFocusTrap<T extends HTMLElement>(
  containerRef: React.RefObject<T>,
  opts: UseFocusTrapOptions,
): void;
```

Behavior: when `isActive` flips true, queries focusable descendants (`a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])`), focuses the first one, intercepts Tab/Shift+Tab to wrap. On flip to false, calls `restoreFocusTo?.focus()`.

#### `useReducedMotion` hook

```ts
export function useReducedMotion(): boolean;
// Returns matchMedia('(prefers-reduced-motion: reduce)').matches, with subscription.
```

Used to gate decorative animations only. Token-level motion is already collapsed via the `:root` media query.

#### `<LiveRegion>` pattern

```ts
export interface LiveRegionProps {
  politeness: 'polite' | 'assertive';
  children: React.ReactNode;
}
export function LiveRegion(props: LiveRegionProps): JSX.Element;
// Renders <div role="status" aria-live={politeness} aria-atomic="true" className="sr-only">…</div>
```

Used by Auth_Flows (announce submission state changes), Marketplace (announce result counts after search), and Storefront grid (announce loading completion).

#### Heading hierarchy and landmarks per surface

| Surface     | Landmarks                                           | Heading rules                                             |
|-------------|-----------------------------------------------------|------------------------------------------------------------|
| Landing     | `<header>` `<main>` `<footer>`                      | One `<h1>` (hero), section `<h2>`s                        |
| Storefront  | `<header>` `<main>` `<footer>`                      | One `<h1>` (shop name), product subtitles `<h2>`          |
| Marketplace | `<header>` `<main>` `<aside>` (filters) `<footer>`  | One `<h1>` ("کاوش بازار"), category `<h2>`s              |
| Info_Page   | `<header>` `<main>` `<footer>`                      | One `<h1>` (page title), section `<h2>`s, sub `<h3>`s     |
| Auth_Flow   | `<main>`                                            | One `<h1>` (page title)                                   |
| Dashboard   | `<header>` `<aside>` (sidebar) `<main>`             | One `<h1>` per route, card titles `<h2>`/`<h3>`           |

#### 44×44 touch target

Existing `.touch-target` utility in `globals.css` is preserved unchanged. Where icon-only buttons need a guaranteed tap target without inflating their visual size, `.touch-target` is added.

**Validates: Requirements 10**

---

## Data Models

This overhaul does not introduce backend or persistence schema. The data shapes that matter live in the component contracts above. For reference, here are the platform-internal shapes consumed by the redesigned UIs:

```ts
// Token map (compile-time constant, mirrored in design-system/pasaj/MASTER.md)
export interface TokenMap {
  surface: { 0: string; 1: string; 2: string };
  brand:   { 500: string; 600: string; 700: string };
  semantic:{ success: string; warning: string; danger: string };
  text:    { dark: string; mutedDark: string; light: string; mutedLight: string };
  space:   Record<'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl', string>;
  radius:  Record<'sm' | 'md' | 'lg' | 'pill', string>;
  shadow:  Record<'sm' | 'md' | 'lg' | 'glow-brand', string>;
  motion:  { fast: string; base: string; slow: string; out: string; soft: string };
  type:    Record<'display' | 'h1' | 'h2' | 'h3' | 'body', string>;
}

// DashboardCard — what every Bento_Overview card needs
export interface DashboardCard<TPayload> {
  id: string;
  titleFa: string;
  state: 'idle' | 'hover' | 'loading' | 'error';
  payload: TPayload | null;
  errorFa?: string;
  onRetry?: () => void;
}

// AuthFormState — the auth submission state machine
export type AuthFormState =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'error'; firstErrorFieldId: string; errors: Record<string, string> }
  | { kind: 'success' };

// LocalizationContext — passed via React context, not new persisted state
export interface LocalizationContextValue {
  locale: 'fa-IR';
  direction: 'rtl';
  formatJalali: (iso: string) => string;
  formatCurrencyIRR: (amountToman: number) => string;
  toPersianDigits: (v: number | string) => string;
  toLatinDigits: (v: number | string) => string;
}

// Storefront grid item (already exists in current code; redesigned UI consumes it as-is)
export interface StorefrontGridItem {
  id: string;
  mediaSrc: string;
  mediaAlt: string;
  hasProductTags: boolean;
  href: string;
}

// Marketplace search query (already exists; redesigned UI does not change its semantics)
export interface MarketplaceQuery {
  q?: string;
  category?: string;
  page?: number;
}
```

**Validates: Requirements 1, 3, 4, 5, 6, 9**

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

This overhaul mixes three test classes:

- **PROPERTY** (universal, run with a property-based runner like `fast-check`): pure helpers and component-contract invariants where input variation reveals edge cases.
- **EXAMPLE / INTEGRATION** (Vitest, Testing Library, Playwright, axe-core, Lighthouse CI): rendering, layout, scroll behavior, performance — covered in the Testing Strategy section, not as properties.
- **SMOKE** (CI scripts, ESLint rules): static configuration and codebase invariants — covered in Code Hygiene.

The properties below are the universal contracts. Each is validated by exactly one property-based test (Section "Testing Strategy → Property test configuration").

### Property 1: Icon accessibility invariant

*For any* `<Icon>` render, the resulting DOM element has either `aria-hidden="true"` or a non-empty `aria-label` attribute, but never both nor neither.

**Validates: Requirements 2.7**

### Property 2: `<Num>` digit alphabet matches context

*For any* finite number `n` and context `c ∈ { 'prose', 'tabular' }`, the rendered text of `<Num value={n} context={c}>` contains only digits from the alphabet associated with `c` (Persian U+06F0–U+06F9 for `'prose'`, ASCII `0–9` for `'tabular'`), plus permitted separators and decimal points.

**Validates: Requirements 3.6, 3.7, 7.6**

### Property 3: Storefront grid skeleton preserves aspect ratio with zero CLS

*For any* list of `StorefrontGridItem` with arbitrary aspect ratios and count, the bounding box of each skeleton placeholder during `isLoading=true` equals the bounding box of the loaded item once `isLoading=false`, so the cumulative layout shift across the load transition is 0.

**Validates: Requirements 4.8, 11.5, 11.7**

### Property 4: Marketplace category browser scrolls without page overflow

*For any* number of categories `N ≥ 1` and any viewport width `w < 768px`, the document satisfies `document.body.scrollWidth === window.innerWidth` (no page-level horizontal overflow) while the inner `.category-browser` satisfies `scrollWidth > clientWidth` (it is internally scrollable). The wrapper's `overflow: clip` is the load-bearing CSS rule.

**Validates: Requirements 5.8, 11.6**

### Property 5: Auth form input sizing invariant

*For any* rendered Auth_Flow form, every `<input>` (excluding `type="checkbox"` and `type="radio"`) has `clientHeight ≥ 44`, `clientWidth ≥ 44`, and a computed `font-size` of at least 16px.

**Validates: Requirements 6.2**

### Property 6: Errored `<Field>` has correct ARIA wiring

*For any* `<Field>` rendered with a non-empty `errorFa`, the inner input element has `aria-invalid="true"`, and its `aria-describedby` references an existing element whose text content equals `errorFa`. *For any* `<Field>` without `errorFa`, the input has either no `aria-invalid` or `aria-invalid="false"`, and `aria-describedby` (if present) references only the help element.

**Validates: Requirements 6.3, 6.4**

### Property 7: `<SmartLink>` routes by href shape

*For any* `href`, when `href` starts with `'/'` or matches the configured app origin, `<SmartLink>` renders a `next/link` `<Link>` with no `target` attribute; otherwise it renders an `<a>` with `target="_blank"` and `rel="noopener noreferrer"`. Hash-only hrefs (`#anchor`) are treated as internal.

**Validates: Requirements 7.7**

### Property 8: FloatingHeader condensed state matches scroll predicate

*For any* `scrollY` value, the FloatingHeader is in the condensed state if and only if `scrollY > 24` (with a 4px hysteresis buffer applied symmetrically — once condensed, the header reverts to expanded only when `scrollY < 20`; once expanded, it condenses only when `scrollY > 24`).

**Validates: Requirements 8.2**

### Property 9: Layout mutual exclusion (FloatingHeader vs DashboardShell)

*For any* pathname drawn from the App Router route map, the rendered React tree contains exactly one of `<FloatingHeader>` or `<DashboardShell>`, never both, never neither (Auth_Flow routes render neither — the `(auth)` group renders `<AuthLayout>` only, which does not include either chrome; this is a third disjoint case explicitly accepted by the property: rather, the property asserts that *Public_Surfaces render `<FloatingHeader>`*, *Dashboard routes render `<DashboardShell>`*, *Auth routes render neither*, and the three sets do not overlap).

**Validates: Requirements 8.1, 8.5, 8.6**

### Property 10: `useFocusTrap` keeps focus inside the container while active

*For any* container with `useFocusTrap({ isActive: true })` containing `K ≥ 1` focusable descendants, simulating `K + 1` consecutive Tab keypresses results in `document.activeElement` always being a descendant of the container; the same holds for `K + 1` consecutive Shift+Tab keypresses. When `isActive` flips to false, focus returns to `restoreFocusTo` (when provided).

**Validates: Requirements 3.3, 8.4, 10.8**

### Property 11: `<Input>` `dir` prop applied with `text-align: start` preserved

*For any* `dir` value in `{ 'ltr', 'rtl', 'auto' }`, the rendered `<input>` element has the corresponding `dir` attribute and a computed `text-align` of `start` (or its bidi-resolved equivalent for that direction inside the surrounding RTL document).

**Validates: Requirements 6.7, 9.4**

### Property 12: `formatJalali` day-precision round-trip with Persian digits

*For any* ISO 8601 date string `iso` representing a date in the Jalali-supported range (Gregorian 1583 onward), `formatJalali(iso)` matches `/^[۰-۹]{4}\/[۰-۹]{2}\/[۰-۹]{2}/` (Persian-digit Jalali shape) and `parseJalali(formatJalali(iso))` truncated to day equals `iso` truncated to day.

**Validates: Requirements 9.5**

### Property 13: `formatCurrencyIRR` format invariant

*For any* non-negative integer `amountToman`, `formatCurrencyIRR(amountToman)` matches `/^[۰-۹]{1,3}(٬[۰-۹]{3})*\sتومان$/`: the integer part uses only Persian digits, thousands are separated by U+066C `٬`, and the suffix is exactly `' تومان'` (or `' ریال'` when `unit: 'ریال'` is passed). The numeric value parsed back from the output equals `amountToman`.

**Validates: Requirements 9.6**

### Property 14: Keyboard activation matches click activation

*For any* invocation of the platform's `<Button>` or `<LinkCard>` primitive with handler `f`, firing a `click` event and firing a keyboard `Enter` (or `Space`, where the role is `button`) event produce the same number of calls to `f` with the same arguments. This holds across rapid sequential activations and ensures keyboard parity for every interactive primitive.

**Validates: Requirements 10.3**

### Property 15: No horizontal page overflow across surfaces and viewports

*For any* `(surface, viewport)` pair drawn from the cross product of `{ Landing, Storefront, Marketplace, Info_Page, Auth_Flow, Dashboard }` × `{ 320, 375, 768, 1024, 1280, 1440 }`, after the surface mounts and reaches first idle, `document.body.scrollWidth ≤ window.innerWidth + 1px` (the 1px slack accounts for sub-pixel rounding in some browsers).

**Validates: Requirements 11.6, 4.7, 5.8, 7.8**

---

## Error Handling

### Token-level fallbacks

CSS custom properties already provide a graceful degradation path: any `var(--token, fallback)` reference includes a literal fallback for the case where the token is undefined (e.g., a stale CDN-cached `globals.css` that misses a new token). Components that consume tokens directly use the fallback form for tokens added after Phase 0:

```css
/* Example: a phase-1 component using the radius scale */
.card { border-radius: var(--radius-lg, 16px); }
```

The fallback list is short (a handful of tokens added per phase) and is removed once the phase ships and the token presence smoke test passes for two consecutive deploys.

### Component-level error states

Every redesigned component surface declares an explicit error state alongside idle/loading/success. The contract:

| Component             | Error trigger                                | Error UI                                                                      |
|-----------------------|----------------------------------------------|-------------------------------------------------------------------------------|
| Dashboard card        | data fetch fails                              | Lucide `AlertCircle`, Persian message, retry button, `border-color: var(--danger)` |
| StorefrontGrid        | media fetch fails for an item                 | Item replaced with broken-media placeholder; grid keeps rendering siblings    |
| StorefrontHero (video)| video load fails or codec unsupported         | Falls back to `posterSrc` rendered as `next/image`                            |
| MarketplaceSearch     | search backend fails                          | Inline error banner above grid, "تلاش مجدد" button, last-known results retained |
| AuthForm              | server validation fails                      | Inline `<Field errorFa>` per failing field, focus moves to first errored field |
| AuthForm              | network or server error not field-specific    | Top-of-form `<LiveRegion politeness="assertive">` announces the error, primary button returns to idle |
| InfoPageLayout        | MDX render error                             | Boundary fallback: "این صفحه در دسترس نیست" + link to `/help`                |

A shared `<ErrorBoundary>` wraps each layout (`(public)`, `dashboard`, `(auth)`). The boundary renders a minimal Persian fallback ("خطایی رخ داد. لطفاً صفحه را تازه کنید.") with a Lucide `RotateCcw` retry button. Boundary failures are reported to the existing telemetry channel without changing its API.

### `prefers-reduced-motion` and `prefers-reduced-data` fallbacks

The `:root` media query already collapses motion tokens. Components additionally consult `useReducedMotion()` to skip *decorative* animations (e.g., the FloatingHeader's condensed-state easing still runs at 0ms; a homepage particle field is skipped entirely). For `prefers-reduced-data`, the existing `globals.css` rule that disables non-essential animations stays untouched.

### Hard-coded fallback exemptions

Where a third-party SDK injects HTML with literal colors that we cannot reach via tokens (e.g., a Google reCAPTCHA badge), we accept the third-party chrome as-is and add the exemption comment described in Section "Code hygiene → Exemption marker". The Hard_Coded_Color audit script honors the exemption.

---

## Testing Strategy

### Tooling

| Layer                           | Tool                                          | Notes                                                              |
|---------------------------------|-----------------------------------------------|--------------------------------------------------------------------|
| Property-based testing          | `fast-check` + Vitest                         | Already used elsewhere in the repo (consistent with existing PBT). |
| Component rendering             | Vitest + `@testing-library/react`             | Existing setup.                                                    |
| Browser-level integration       | Playwright                                    | New: viewport sweeps, scroll behavior, focus trap, reduced motion. |
| Accessibility                   | `@axe-core/playwright`                        | Run on every Public_Surface and Dashboard route.                   |
| Lighthouse                      | `@lhci/cli` (Lighthouse CI) with budgets file | Desktop and mobile profiles, median-of-3 strategy.                 |
| Visual regression (optional)    | Playwright screenshot diffs                    | Used for token migration sanity, not as a gate.                    |

### Property test configuration

Each Correctness Property maps to exactly one property-based test. Configuration:

- **Library**: `fast-check`. We do not implement PBT from scratch.
- **Iterations**: minimum 100 per property (`fc.assert(prop, { numRuns: 100 })`).
- **Tag format** (mandatory comment on each property test):

  ```ts
  // Feature: ui-ux-overhaul, Property 2: <Num> digit alphabet matches context
  ```

- **Generators**: live in `packages/frontend/src/__tests__/generators/` and are reused across property tests (e.g., `arbIconProps`, `arbStorefrontGridItem`, `arbHref`, `arbScrollY`, `arbViewport`, `arbPathname`).

### Mapping properties to tests

| Property | Test file (proposed)                                                | Generator(s)                              | Library                          |
|----------|---------------------------------------------------------------------|-------------------------------------------|----------------------------------|
| 1        | `Icon.property.test.tsx`                                            | `arbIconProps`                            | fast-check + RTL                 |
| 2        | `Num.property.test.tsx`                                             | `arbNumber`, `arbContext`                 | fast-check + RTL                 |
| 3        | `StorefrontGrid.cls.property.test.tsx`                              | `arbGridItems`                            | fast-check + Playwright          |
| 4        | `CategoryBrowser.overflow.property.test.tsx`                        | `arbCategoryCount`, `arbViewportNarrow`   | fast-check + Playwright          |
| 5        | `AuthForm.sizing.property.test.tsx`                                 | `arbAuthFormProps`                        | fast-check + RTL + jsdom layout  |
| 6        | `Field.aria.property.test.tsx`                                      | `arbFieldProps`                           | fast-check + RTL                 |
| 7        | `SmartLink.property.test.tsx`                                       | `arbHref`                                 | fast-check + RTL                 |
| 8        | `FloatingHeader.scroll.property.test.tsx`                           | `arbScrollY`                              | fast-check + RTL                 |
| 9        | `LayoutMutualExclusion.property.test.tsx`                           | `arbPathname`                             | fast-check + RTL                 |
| 10       | `useFocusTrap.property.test.tsx`                                    | `arbFocusableTree`                        | fast-check + RTL                 |
| 11       | `Input.dir.property.test.tsx`                                       | `arbDirProp`                              | fast-check + RTL                 |
| 12       | `formatJalali.property.test.ts`                                     | `arbIsoDate`                              | fast-check                       |
| 13       | `formatCurrencyIRR.property.test.ts`                                | `arbNonNegInt`                            | fast-check                       |
| 14       | `Button.keyboard.property.test.tsx`                                 | `arbHandlerArgs`                          | fast-check + RTL                 |
| 15       | `NoHorizontalOverflow.property.test.ts`                             | `arbSurface × arbViewport`                | fast-check + Playwright          |

### Example-based and integration tests

The full coverage matrix from the prework also includes:

- **Vitest + RTL example tests** for: 3.1, 3.2, 3.4, 3.5, 3.9, 3.10; 4.1, 4.3, 4.4, 4.5, 4.9; 5.1, 5.2, 5.3, 5.4, 5.5, 5.6; 6.1, 6.3, 6.5, 6.6, 6.7, 6.9; 7.1, 7.2, 7.3, 7.4, 7.8; 8.1, 8.3, 8.7; 10.1, 10.4, 10.9.
- **Playwright integration tests** for: 1.8 (reduced-motion), 3.3 (drawer direction), 4.2 (video pause), 8.6 (no-flash route transitions), 10.2 (Tab order), 10.7 (reduced-motion gating), 12.7 (console-clean assertion).
- **Axe-core a11y audits** on every Public_Surface and Dashboard route, gating CI.
- **Lighthouse CI** budgets file enforcing the thresholds in Requirement 11.

### Lighthouse CI configuration

`scripts/lighthouse.mjs` (or equivalent `lighthouserc.cjs`) defines:

- **URLs**: `/`, a representative `/[username]` (a deterministic seeded shop), `/products`, `/dashboard` (with a Puppeteer-driven login step), `/pricing`, `/login`, `/register`.
- **Profiles**: desktop (default for all gates) and mobile (added for Landing CLS/LCP gates per 11.5).
- **Strategy**: median of 3 runs to dampen network/CPU jitter; the median run's scores are compared against thresholds.
- **Thresholds** (assertions block):
  - Performance ≥ 85 on Landing, Storefront, Marketplace (desktop).
  - Accessibility ≥ 95 everywhere including Dashboard.
  - Best Practices ≥ 95.
  - SEO ≥ 95 on public pages.
  - CLS ≤ 0.1 and LCP ≤ 2.5s on Landing mobile.

### Reduced-motion regression check

Playwright's `page.emulateMedia({ reducedMotion: 'reduce' })` is the entry point. A dedicated suite asserts:

- All three motion tokens collapse to 0ms.
- Decorative animations (FloatingHeader hover glow, particle fields, marquee, blob) are paused.
- Scroll-driven transitions (FloatingHeader expand→condense) snap rather than ease.

### Dashboard authenticated Lighthouse session

The Lighthouse Dashboard run uses a Puppeteer auth flow:

```js
// scripts/lighthouse-auth.mjs
async function authenticate(browser) {
  const page = await browser.newPage();
  await page.goto(`${BASE_URL}/login`);
  await page.type('#email', process.env.LH_TEST_EMAIL);
  await page.type('#password', process.env.LH_TEST_PASSWORD);
  await page.click('#submit');
  await page.waitForURL(`${BASE_URL}/dashboard`);
  return page;
}
```

The session cookie is extracted and passed to Lighthouse via its `extraHeaders` option. Test credentials live in CI secrets, never in the repo.

### Property test discipline

- Each property is implemented with **a single** property-based test (Requirement: "Implement each correctness property with a SINGLE property-based test").
- Property tests are configured with `numRuns: 100` minimum.
- Each test carries the `// Feature: ui-ux-overhaul, Property N: …` comment.
- Generators are pure and documented; they never reach the network or filesystem.

---

## Phasing

| Phase | Scope                                                   | Exit criteria                                                                     |
|-------|---------------------------------------------------------|------------------------------------------------------------------------------------|
| 0     | Token foundation + Lucide migration                     | All Req 1.x SMOKE tests pass; no `@heroicons/*` import remains; ESLint chrome-color rule active |
| 1     | FloatingHeader + InfoPageLayout                         | Req 7, 8 example tests pass; landing-page-redesign team confirms FloatingHeader contract |
| 2     | Storefront + Marketplace                                | Req 4, 5 properties pass; CLS ≤ 0.1 on Storefront                                 |
| 3     | DashboardShell + Bento overview                         | Req 3 properties pass; Dashboard a11y ≥95                                         |
| 4     | Auth flows                                               | Req 6 properties pass; OAuth-first ordering shipped                                |
| 5     | A11y, performance, duplicate cleanup                    | Lighthouse gates green; duplicate-component audit empty; baseline diff = 0         |

Each phase ships behind no new feature flag at the application level, but Phase 0's token migration is staged: `globals.css` adds the new tokens *additively* before any component switches over, so a `git revert` of a phase-N component change leaves the token system intact.

## Risks and Rollback

| Risk                                                                | Mitigation                                                                                                          | Rollback path                                                                                              |
|---------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------|
| Token migration breaks legacy component appearance                  | Tokens are added additively in Phase 0; legacy `primary.*` and `insta-*` classes stay untouched.                    | Revert the per-component PR. `globals.css` token additions are inert without consumers.                    |
| Lucide bundle size inflates first-load JS                           | Per-icon imports only (`import { ChevronRight } from 'lucide-react'`); ESLint rule bans namespace imports of Lucide; bundle-analyzer step in CI. | Pin `lucide-react` to a known version; if regression appears, switch to dynamic-imported icons for Dashboard. |
| Reduced-motion regressions slip through review                      | Playwright reduced-motion suite runs in CI on every PR.                                                             | Tokens already collapse via media query; adding `useReducedMotion` to a regressed component is a one-line fix. |
| Dashboard authenticated Lighthouse run flakes                       | Median-of-3 runs; retry budget of 1; auth flow uses a dedicated test user.                                          | Mark the Dashboard Lighthouse gate as a soft gate (warning, not blocking) for one sprint while stabilizing. |
| `PasajMall.tsx` first-load weight blocks Landing perf gate          | Dynamic-import boundary: `const PasajMall = dynamic(() => import('@/components/landing/PasajMall'), { ssr: false })`. | Already isolated; revert the dynamic-import wrapper if it causes a hydration regression.                   |
| `overflow: clip` not supported on older Safari                      | `overflow: clip` falls back to `overflow: hidden` on unsupported browsers (acceptable visual difference; no overflow leakage); MDN baseline coverage is sufficient as of late 2024. | If a target Safari version is still on the support matrix, swap to `overflow-x: hidden` with a contain-layout shim. |
| MASTER.md / globals.css drift                                       | CI script `scripts/diff-master-tokens.mjs` parses MASTER.md tables and asserts globals.css contains matching values. | Drift is caught in CI; the fix is a one-line CSS edit. The script's failure message identifies the divergent token. |
| ESLint rule false-positives on third-party code                     | Exemption marker `// design-system-exempt: <reason>` honored by the lint rule and the audit script.                 | Exemption diff stays small; reviewable per PR.                                                              |

---

## Code hygiene

### Baseline capture

Before Phase 0 lands, `scripts/capture-baseline.mjs` records:

- ESLint output as JSON (`eslint --format json` over `packages/frontend/src/**`).
- TypeScript output (`tsc --noEmit --pretty false`).
- `next build` stdout (warnings line count).
- A list of files modified in this overhaul (computed from the phased plan).

The baseline JSON is committed under `.kiro/specs/ui-ux-overhaul/baseline/` and is consulted by the CI diff step (Requirement 12.1, 12.2).

### Duplicate-component audit

`scripts/audit-duplicates.mjs` enumerates components by role and flags duplicates:

| Role                        | Initial finding                                                                  | Resolution                                                                              |
|-----------------------------|----------------------------------------------------------------------------------|------------------------------------------------------------------------------------------|
| Public navigation           | `landing/Navbar.tsx`, `InstaNav.tsx`, header pieces inside `StorefrontHeader.tsx`| Consolidate into `<FloatingHeader>` for all Public_Surfaces; `StorefrontHeader` keeps shop-specific chrome below the header. |
| Dashboard navigation        | `DashboardNav.tsx`                                                              | Replace with `<DashboardSidebar>`; mark `DashboardNav` as deprecated.                   |
| Modals/sheets               | `ContentModal.tsx`, `ExploreItemModal.tsx`, ad-hoc landing action panels        | Keep landing's action panel (governed by landing-page-redesign); converge other modals on a shared `<Sheet>` primitive in a future phase (out of scope here, recorded as TODO). |
| Search                      | `SmartSearch.tsx`                                                                | Wrap with `<MarketplaceSearch>` chrome; reuse `SmartSearch` as the data hook.           |

### ESLint additions

The following rules are added to `.eslintrc.json` (with workspace overrides under `packages/frontend/`):

```json
{
  "rules": {
    "no-restricted-imports": ["error", {
      "paths": [{ "name": "@heroicons/react", "message": "Use lucide-react via @/components/ui/Icon instead." }],
      "patterns": ["@heroicons/react/*"]
    }],
    "no-restricted-syntax": [
      "error",
      {
        "selector": "JSXAttribute[name.name='className'] Literal[value=/#[0-9a-fA-F]{3,8}\\b/]",
        "message": "Use design tokens (bg-surface-*, text-*, etc.) instead of literal hex colors in className."
      },
      {
        "selector": "JSXAttribute[name.name='style'] Property[key.name=/^(color|backgroundColor|borderColor|boxShadow)$/] Literal[value=/#[0-9a-fA-F]{3,8}\\b|rgb\\(|rgba\\(/]",
        "message": "Use design tokens via var(--token) instead of literal colors in inline style."
      }
    ]
  }
}
```

For physical CSS properties in CSS modules, a Stylelint rule is added:

```json
{
  "rules": {
    "declaration-property-value-disallowed-list": {
      "/^(left|right|margin-(left|right)|padding-(left|right)|border-(left|right))/": [".+"]
    }
  }
}
```

with a per-file disable comment available where the physical orientation is intentional.

### Exemption marker

```ts
// design-system-exempt: <reason — e.g. "physical orientation intentional for chart axis labels">
```

The marker:

- Disables the chrome-color and logical-property rules for the **immediately following statement only**.
- Is parsed by the audit script (`scripts/audit-hardcoded-colors.mjs`) so exempted lines do not appear in the duplicate report.
- Is reviewed in PRs — exemptions accumulate visibly in `git grep design-system-exempt`.

---

## Performance gates

### Audit harness

`scripts/lighthouse.mjs` (or `lighthouserc.cjs` for `@lhci/cli`):

```js
module.exports = {
  ci: {
    collect: {
      url: [
        'http://localhost:3000/',
        'http://localhost:3000/test-shop',     // seeded representative storefront
        'http://localhost:3000/products',
        'http://localhost:3000/pricing',
        'http://localhost:3000/login',
        'http://localhost:3000/register',
      ],
      authenticatedUrl: ['http://localhost:3000/dashboard'],
      numberOfRuns: 3,                          // median-of-3
      settings: { preset: 'desktop' },
    },
    assert: {
      assertions: {
        'categories:performance':    ['error', { minScore: 0.85 }],
        'categories:accessibility':  ['error', { minScore: 0.95 }],
        'categories:best-practices': ['error', { minScore: 0.95 }],
        'categories:seo':            ['error', { minScore: 0.95 }],
      },
    },
  },
};
```

A second config (`lighthouserc.mobile.cjs`) targets only Landing, applies the mobile preset, and adds:

```js
'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
'largest-contentful-paint': ['error', { maxNumericValue: 2500 }],
```

The Dashboard URL uses Lighthouse's `extraHeaders` field to carry the session cookie produced by `scripts/lighthouse-auth.mjs`.

### Image policy

- Every above-the-fold image uses `next/image` with explicit `width`/`height` props or `fill` + a parent with `aspect-ratio`. ESLint rule `@next/next/no-img-element` is already enabled; the new rule additionally requires that `<Image>` carries `width`+`height` or `fill`.
- Storefront hero poster image is preloaded.

### Font policy

- `font-display: swap` is already set on every `@font-face` (preserved unchanged).
- Vazirmatn 400 and 500 are already preloaded in `app/layout.tsx`. The current preload references `/fonts/Vazir.woff2` and `/fonts/Vazir-Medium.woff2`; if the font is renamed to Vazirmatn officially, the preload paths follow.
- Latin numerals on Dashboard tables use the existing Plus Jakarta Sans family, loaded with the same `swap` strategy. This is added in Phase 3.

### Bundle hygiene

- `PasajMall.tsx` is dynamically imported (`next/dynamic` with `ssr: false`) so its Three.js payload is excluded from initial Landing JS — already partially the case; the design records this as a hard rule.
- Lucide imports are per-icon (`import { ChevronRight } from 'lucide-react'`) and never `import * as Lucide`. The `<Icon name>` wrapper internally maps `name` to the correct module via a static lookup table generated at build time, not via a dynamic require, so the bundler can tree-shake.
- Route-level code splitting follows the App Router default; we do not add a custom split layer.

---

## Landing-spec boundary

This spec touches the Landing surface (`/`) **only** at the platform-wide layer:

| Touched by this spec on Landing                          | Owned by `landing-page-redesign`                       |
|-----------------------------------------------------------|--------------------------------------------------------|
| FloatingHeader (the single component for Public_Surfaces) | 3D mall scroll mechanic in `PasajMall.tsx`             |
| Token system applied to Landing chrome                    | Per-floor action panels (LG/GF/F1/RG) and their CTAs   |
| Lucide icon migration on Landing                          | Hero CTA timing, scroll-hint affordance, scroll-driven anchors |
| RTL helpers and lint rules applied to Landing files       | Floor selection (clickable floors, raycast hits)        |
| Accessibility primitives (focus ring, useFocusTrap) on Landing | Three.js renderer pause/resume on visibility       |

### Conflict-resolution flow

1. A platform-wide rule (this spec, Req 1/2/8/9/10/11/12) is found to conflict with a landing-specific rule in `landing-page-redesign`.
2. The conflict is resolved by updating `design-system/pasaj/MASTER.md` first (per Req 13.4).
3. The MASTER.md change is propagated to:
   - this spec's design / requirements (a single PR), and
   - `landing-page-redesign`'s design / requirements (a coordinated PR).
4. Implementation only begins after both spec PRs merge.

### Guarantee

This design does **not** redefine `landing-page-redesign` internals. Where a Landing requirement here (e.g., "Landing renders FloatingHeader", "Landing consumes the token system", "Landing icons are Lucide") could conflict with a Landing-specific behavior, the platform-wide rule applies because Req 13.3 explicitly defers landing internals to the other spec while requiring platform-wide adherence.

**Validates: Requirements 13**
