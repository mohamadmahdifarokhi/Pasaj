# Implementation Plan: UI/UX Overhaul

## Overview

This plan operationalizes the platform-wide UI/UX overhaul as an incremental, test-driven sequence of coding tasks for the Next.js App Router frontend at `packages/frontend/`. It follows the design's **Phase 0–5** structure as the top-level grouping: tokens and icon migration first (additive, non-breaking), then global navigation and shared layouts, then the public commerce surfaces, then the dashboard, then auth, and finally the cross-cutting accessibility, performance, and hygiene gates.

The 15 correctness properties from the design are each implemented as a single `fast-check` property-based test (`numRuns: 100` minimum) placed alongside the component it validates, tagged with `// Feature: ui-ux-overhaul, Property N: <title>`. Implementation is TypeScript/TSX; tests use Vitest + `@testing-library/react`, with Playwright + axe-core + Lighthouse CI for browser-level gates.

All tasks are code-only. No backend, API, or database work is included (out of scope per the design).

## Tasks

- [x] 1. Phase 0 — Token foundation and Lucide icon migration
  - [x] 1.1 Create the hygiene baseline-capture script
    - Add `packages/frontend/scripts/capture-baseline.mjs` that runs `eslint`, `tsc --noEmit`, and `next build` and writes a JSON snapshot (counts of warnings/errors per touched file) to `packages/frontend/.overhaul-baseline.json`
    - This snapshot is the reference point for the Req 12.1/12.2 zero-new-warning gate verified in Phase 5
    - _Requirements: 12.1, 12.2_
    - _Design: Phasing, Code hygiene_

  - [x] 1.2 Add the `:root` token map to globals.css (additive)
    - Extend `packages/frontend/src/app/globals.css` `:root` with all color, spacing, radius, shadow, motion, and fluid-type tokens sourced 1:1 from `design-system/pasaj/MASTER.md` (surfaces, brand, semantic, text, `--space-*`, `--radius-*`, `--shadow-*`, `--motion-*`, `--ease-*`, `--fs-*`)
    - Add tokens additively without removing legacy `primary.*`/`insta-*` usage so existing components keep rendering
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_
    - _Design: Token system (:root CSS custom property map)_

  - [x] 1.3 Extend tailwind.config.js theme to reference tokens via var()
    - Add token-backed `colors` (surface/brand/semantic/text), `spacing`, `borderRadius`, `boxShadow`, `transitionDuration`, `transitionTimingFunction`, and `fontSize` entries that resolve to `var(--token-name)`
    - Keep the existing `primary.*` palette and `insta-*` gradients intact
    - _Requirements: 1.7_
    - _Design: Tailwind theme extension shape_

  - [x] 1.4 Add prefers-reduced-motion motion-token override
    - Add a `@media (prefers-reduced-motion: reduce)` block in globals.css that collapses `--motion-fast`, `--motion-base`, `--motion-slow` to `0ms`
    - _Requirements: 1.8, 10.7_
    - _Design: Token system, prefers-reduced-motion fallbacks_

  - [x] 1.5 Add MASTER.md ↔ globals.css token drift-check script
    - Add `packages/frontend/scripts/check-token-drift.mjs` that parses token values from `design-system/pasaj/MASTER.md` and from the `:root` block of globals.css and exits non-zero on any value mismatch
    - Enforces MASTER.md as single source of truth
    - _Requirements: 1.9_
    - _Design: Token pipeline (one-directional)_

  - [x] 1.6 Implement the `<Icon>` Lucide wrapper with directional aliases
    - Create `packages/frontend/src/components/ui/Icon.tsx` wrapping `lucide-react`: fixed 24×24 viewBox, size prop (`xs/sm/md/lg` → `w-4/5/6/7`), `aria-hidden="true"` when no `aria-label`, `role="img"`+`aria-label` otherwise, `scaleX(-1)` mirroring when `directional` and `dir="rtl"`
    - Export `ChevronStart`, `ChevronEnd`, `ArrowStart`, `ArrowEnd` aliases with baked-in directional mirroring
    - _Requirements: 2.1, 2.2, 2.4, 2.5, 2.6, 2.7, 9.2, 9.3_
    - _Design: Icon wrapper component (`<Icon />`)_

  - [x] 1.7 Write property test for Icon accessibility invariant
    - **Property 1: Icon accessibility invariant**
    - Single `fast-check` test (`numRuns: 100`) using `arbIconProps`; assert every render has exactly one of `aria-hidden="true"` or non-empty `aria-label`, never both nor neither
    - Tag: `// Feature: ui-ux-overhaul, Property 1: Icon accessibility invariant`
    - **Validates: Requirements 2.7**

  - [x] 1.8 Implement the `<Num>` numeral-switching component
    - Create `packages/frontend/src/components/ui/Num.tsx`: `context="prose"` emits Persian digits via `toPersianDigits`; `context="tabular"` emits Latin digits in a `font-feature-settings: 'tnum'` span; support optional `separator`
    - _Requirements: 3.6, 3.7, 7.6_
    - _Design: `<Num>` component for numeral switching_

  - [x] 1.9 Write property test for Num digit alphabet
    - **Property 2: `<Num>` digit alphabet matches context**
    - Single `fast-check` test (`numRuns: 100`) using `arbNumber` + `arbContext`; assert rendered text contains only the alphabet for the context plus permitted separators/decimal
    - Tag: `// Feature: ui-ux-overhaul, Property 2: <Num> digit alphabet matches context`
    - **Validates: Requirements 3.6, 3.7, 7.6**

  - [x] 1.10 Implement i18n helpers (numerals, jalali, currency)
    - Create `src/lib/i18n/numerals.ts` (`toPersianDigits`, `toLatinDigits`), `src/lib/i18n/jalali.ts` (`formatJalali` via `dayjs`+`jalaliday`, plus `parseJalali`), and `src/lib/i18n/currency.ts` (`formatCurrencyIRR` with U+066C separator + تومان/ریال suffix)
    - _Requirements: 9.5, 9.6_
    - _Design: Helpers and utilities (shared)_

  - [x] 1.11 Write property test for formatJalali round-trip
    - **Property 12: `formatJalali` day-precision round-trip with Persian digits**
    - Single `fast-check` test (`numRuns: 100`) using `arbIsoDate`; assert output matches the Persian-digit Jalali shape and `parseJalali(formatJalali(iso))` truncated to day equals `iso` truncated to day
    - Tag: `// Feature: ui-ux-overhaul, Property 12: formatJalali day-precision round-trip with Persian digits`
    - **Validates: Requirements 9.5**

  - [x] 1.12 Write property test for formatCurrencyIRR format invariant
    - **Property 13: `formatCurrencyIRR` format invariant**
    - Single `fast-check` test (`numRuns: 100`) using `arbNonNegInt`; assert output matches the Persian-digit + `٬` separator + unit-suffix regex and parses back to the original value
    - Tag: `// Feature: ui-ux-overhaul, Property 13: formatCurrencyIRR format invariant`
    - **Validates: Requirements 9.6**

  - [x] 1.13 Run the icon-migration codemod and purge Heroicons
    - Add `packages/frontend/scripts/migrate-icons.mjs` that reports emoji-as-icon usage (`\p{Extended_Pictographic}` in button/nav/list children), `@heroicons/react` imports, and unlabeled inline SVGs; apply the emoji→Lucide and Heroicons→Lucide rewrites across `src/**/*.{ts,tsx}`
    - Remove `@heroicons/react` from `package.json`
    - _Requirements: 2.1, 2.2, 2.3_
    - _Design: Icon wrapper component → Migration plan_

  - [x] 1.14 Add ESLint rules banning Heroicons and literal chrome colors
    - Add ESLint config rules: `no-restricted-imports` for `@heroicons/react`, a `no-literal-hex` rule flagging hex/rgb/hsl literals in `className`/`style`, and the `insta-*`/`candy`/`aurora` restriction for files under `app/dashboard/` and `app/(auth)/`
    - _Requirements: 12.4, 12.6_
    - _Design: Migration plan from existing hard-coded values, Code hygiene_

- [x] 2. Checkpoint — Phase 0 token + icon foundation
  - Ensure all tests pass, ask the user if questions arise.

- [x] 3. Phase 1 — FloatingHeader and InfoPageLayout
  - [x] 3.1 Implement the `useFocusTrap` hook
    - Create `src/hooks/useFocusTrap.ts`: when `isActive`, query focusable descendants, focus first, intercept Tab/Shift+Tab to wrap; restore focus to `restoreFocusTo` on deactivate
    - _Requirements: 8.4, 10.8, 3.3_
    - _Design: Accessibility primitives → useFocusTrap hook_

  - [x] 3.2 Write property test for useFocusTrap containment
    - **Property 10: `useFocusTrap` keeps focus inside the container while active**
    - Single `fast-check` test (`numRuns: 100`) using `arbFocusableTree`; assert `K+1` Tab and `K+1` Shift+Tab keypresses always leave `activeElement` inside the container, and focus returns to `restoreFocusTo` on deactivate
    - Tag: `// Feature: ui-ux-overhaul, Property 10: useFocusTrap keeps focus inside the container while active`
    - **Validates: Requirements 3.3, 8.4, 10.8**

  - [x] 3.3 Implement shared a11y primitives (useReducedMotion, LiveRegion, focus-ring)
    - Create `src/hooks/useReducedMotion.ts` (matchMedia subscription), `src/components/ui/LiveRegion.tsx` (`role="status"`/`aria-live` sr-only), and add the sanctioned `.focus-ring` utility (Tailwind plugin or globals.css) with ≥2px ring at ≥3:1 contrast
    - _Requirements: 10.1, 10.7_
    - _Design: Accessibility primitives (focus-ring, useReducedMotion, LiveRegion)_

  - [x] 3.4 Implement the `FloatingHeader` component
    - Create `src/components/navigation/FloatingHeader.tsx`: edge spacing `top-md inset-x-md`, `rounded-2xl`, backdrop blur on `bg-surface-1/70`; expanded/condensed scroll states transitioning over `--motion-base`/`--ease-soft` with a 4px hysteresis buffer; active-route 2px underline + `aria-current="page"`; RTL mobile sheet sliding from inline-end with body-scroll lock + `useFocusTrap`, closing on Escape/backdrop/close-button; `scrollToAnchor` helper reading `--header-h`
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.7, 10.1, 10.8, 9.1_
    - _Design: Global navigation → FloatingHeader_

  - [x] 3.5 Write property test for FloatingHeader scroll predicate
    - **Property 8: FloatingHeader condensed state matches scroll predicate**
    - Single `fast-check` test (`numRuns: 100`) using `arbScrollY`; assert condensed iff `scrollY > 24` with symmetric 4px hysteresis (revert below 20)
    - Tag: `// Feature: ui-ux-overhaul, Property 8: FloatingHeader condensed state matches scroll predicate`
    - **Validates: Requirements 8.2**

  - [x] 3.6 Create route-group layouts wiring header/shell mutual exclusion
    - Create `app/(public)/layout.tsx` (FloatingHeader + main + Footer), `app/(auth)/layout.tsx` (AuthLayout shell, no header chrome), and ensure `app/dashboard/layout.tsx` renders DashboardShell only; confirm `app/layout.tsx` sets `lang="fa"`/`dir="rtl"`
    - _Requirements: 8.5, 8.6, 9.1_
    - _Design: App Router route-group strategy, Mutual exclusion guarantee_

  - [x] 3.7 Write property test for layout mutual exclusion
    - **Property 9: Layout mutual exclusion (FloatingHeader vs DashboardShell)**
    - Single `fast-check` test (`numRuns: 100`) using `arbPathname`; assert Public_Surfaces render FloatingHeader, Dashboard routes render DashboardShell, Auth routes render neither, and the three sets never overlap
    - Tag: `// Feature: ui-ux-overhaul, Property 9: Layout mutual exclusion (FloatingHeader vs DashboardShell)`
    - **Validates: Requirements 8.1, 8.5, 8.6**

  - [x] 3.8 Implement `<SmartLink>` and refactor `InfoPageLayout`
    - Create `src/components/ui/SmartLink.tsx` (internal `/`/app-origin/hash → `next/link`; external → `<a target="_blank" rel="noopener noreferrer">` + ExternalLink icon); refactor `InfoPageLayout` to compose FloatingHeader + centered `max-w-[820px]` column with fluid type (`prose-pasaj`), `--space-2xl` section gaps, `--space-md` mobile inline padding, and Jalali `lastUpdated`
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.7, 7.8_
    - _Design: Static info pages → InfoPageLayout, SmartLink_

  - [x] 3.9 Write property test for SmartLink routing
    - **Property 7: `<SmartLink>` routes by href shape**
    - Single `fast-check` test (`numRuns: 100`) using `arbHref`; assert internal/hash hrefs render `next/link` with no `target`, external hrefs render `<a target="_blank" rel="noopener noreferrer">`
    - Tag: `// Feature: ui-ux-overhaul, Property 7: <SmartLink> routes by href shape`
    - **Validates: Requirements 7.7**

  - [x] 3.10 Migrate info pages onto InfoPageLayout
    - Migrate `/pricing`, `/help`, `/contact`, `/terms`, `/privacy` (and similar) into the `(public)` group using `InfoPageLayout`, replacing per-page chrome with tokens and `SmartLink`
    - _Requirements: 7.1, 7.5, 7.6, 7.7, 7.8_
    - _Design: Static info pages_

- [x] 4. Checkpoint — Phase 1 navigation and info pages
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Phase 2 — Storefront and Marketplace
  - [x] 5.1 Implement `StorefrontHero` with video pause and poster fallback
    - Create `src/components/storefront/StorefrontHero.tsx`: video `autoPlay muted playsInline loop` with IntersectionObserver (`threshold: 0.5`) pause/play; poster preloaded as LCP candidate with explicit width/height; `next/image` fallback for image hero; `min-h-[60vh]` mobile / `min-h-[50vh]` desktop; logical-property padding and `text-align: start`
    - _Requirements: 4.1, 4.2, 7 (RTL), 9.3, 11.7_
    - _Design: Storefront → StorefrontHero_

  - [x] 5.2 Refactor the shoppable grid with skeletons and states
    - Refactor `StorefrontExplore` into `src/components/storefront/StorefrontGrid.tsx`: `grid-cols-2 sm:grid-cols-3 lg:grid-cols-4`, tag-overlay badge when `hasProductTags`, keyboard-activatable items, aspect-ratio-preserving skeletons while `isLoading`, plus empty and error states (Lucide `Inbox`/`AlertCircle`)
    - _Requirements: 4.3, 4.4, 4.5, 4.6, 4.8, 4.9, 7 (RTL logical props)_
    - _Design: Storefront → Shoppable grid_

  - [x] 5.3 Write property test for storefront grid CLS
    - **Property 3: Storefront grid skeleton preserves aspect ratio with zero CLS**
    - Single `fast-check` test (`numRuns: 100`) using `arbGridItems`; assert each skeleton bounding box equals the loaded item bounding box (CLS across the load transition is 0)
    - Tag: `// Feature: ui-ux-overhaul, Property 3: Storefront grid skeleton preserves aspect ratio with zero CLS`
    - **Validates: Requirements 4.8, 11.5, 11.7**

  - [x] 5.4 Implement `MarketplaceSearch` with popular chips and trust signals
    - Create `src/components/marketplace/MarketplaceSearch.tsx`: top-of-fold `type="search"` input (`w-full md:w-3/5`) with inline-start Lucide `Search` adornment, popular-search chips (≥4 mobile / ≥6 desktop) that fill+submit, and a trust-signal section (verified badges / shop count / featured row); reuse `useSmartSearch` data hook via adapter
    - _Requirements: 5.1, 5.2, 5.4, 5.5, 5.7_
    - _Design: Marketplace explore → MarketplaceSearch_

  - [x] 5.5 Implement `CategoryBrowser` with clipped horizontal scroll
    - Create `src/components/marketplace/CategoryBrowser.tsx`: category cards (Lucide icon + Persian label) in a flex row with scroll-snap; wrapper uses `overflow-x: clip` below 768px to prevent page-level overflow and `flex-wrap` at ≥768px; activating a card applies the category filter
    - _Requirements: 5.3, 5.6, 5.8_
    - _Design: Marketplace explore → CategoryBrowser_

  - [x] 5.6 Write property test for category browser overflow containment
    - **Property 4: Marketplace category browser scrolls without page overflow**
    - Single `fast-check` test (`numRuns: 100`) using `arbCategoryCount` + `arbViewportNarrow`; assert `document.body.scrollWidth === window.innerWidth` while `.category-browser` is internally scrollable (`scrollWidth > clientWidth`)
    - Tag: `// Feature: ui-ux-overhaul, Property 4: Marketplace category browser scrolls without page overflow`
    - **Validates: Requirements 5.8, 11.6**

  - [x] 5.7 Implement Storefront/Marketplace empty, error, and no-results states
    - Add the loading (skeleton tiles/cards), empty (`Store`), and no-results (`SearchX` + "همه فروشگاه‌ها →" link) states for the Marketplace, and wire the Storefront grid/hero error fallbacks; announce result counts via `LiveRegion`
    - _Requirements: 5.4, 5.5_
    - _Design: Marketplace → Loading/empty/no-results states; Error Handling_

  - [x] 5.8 Implement scoped-LTR `<Input>` wrapper
    - Create `src/components/ui/Input.tsx`: `dir` prop (`ltr`/`rtl`/`auto`) applied to the element while keeping `text-align: start`; label wiring for email/URL/phone scoped-LTR usage
    - _Requirements: 6.7, 9.4_
    - _Design: Scoped-LTR `<Input>` wrapper_

  - [x] 5.9 Write property test for Input dir with preserved text-align
    - **Property 11: `<Input>` `dir` prop applied with `text-align: start` preserved**
    - Single `fast-check` test (`numRuns: 100`) using `arbDirProp`; assert the rendered input has the corresponding `dir` attribute and computed `text-align: start`
    - Tag: `// Feature: ui-ux-overhaul, Property 11: <Input> dir prop applied with text-align: start preserved`
    - **Validates: Requirements 6.7, 9.4**

- [x] 6. Checkpoint — Phase 2 storefront and marketplace
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Phase 3 — DashboardShell and Bento overview
  - [x] 7.1 Implement `DashboardShell` and `DashboardSidebar`
    - Create `src/components/dashboard/DashboardShell.tsx` (CSS grid `[sidebar 280px][main 1fr]` ≥1024px) and `DashboardSidebar.tsx` with all authenticated sections (Persian labels + Lucide icons), active state via inline-start accent bar + `aria-current="page"` (non-color cue), and collapse-to-drawer below 1024px sliding from inline-start under RTL with `useFocusTrap` + body-scroll lock
    - _Requirements: 3.1, 3.2, 3.3, 3.5, 3.8, 3.10, 8.5_
    - _Design: DashboardShell, DashboardSidebar_

  - [x] 7.2 Implement `DashboardOverview` Bento grid with card states
    - Create `src/components/dashboard/DashboardOverview.tsx` (12-col Bento grid; single column < 768px) with revenue, recent-content, product-count, wallet-balance, and quick-actions cards; implement idle/hover/loading/error states using tokens, `cursor-pointer`, and border/shadow transitions over `--motion-base`/`--ease-soft` with no layout-shifting hover transform
    - _Requirements: 3.4, 3.5, 3.8, 3.9_
    - _Design: DashboardOverview Bento grid, Card states_

  - [x] 7.3 Deprecate the legacy `DashboardNav`
    - Replace `DashboardNav` usages with `DashboardSidebar`/`DashboardShell` and add a deprecation note; ensure dashboard numeral policy (Latin in dense tables/charts via `<Num context="tabular">`, Persian in prose)
    - _Requirements: 3.6, 3.7, 12.3_
    - _Design: DashboardShell; Code hygiene (duplicate components)_

- [x] 8. Checkpoint — Phase 3 dashboard shell and overview
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Phase 4 — Auth flows
  - [x] 9.1 Implement `AuthLayout` and the `<Field>` primitive
    - Create `src/components/auth/AuthLayout.tsx` (centered `max-w-[480px]` column, `px-md` mobile, no FloatingHeader) and `src/components/ui/Field.tsx` wiring `aria-describedby` to help/error nodes, `aria-invalid` when `errorFa` present, cloning children to inject `id`/`aria-describedby`/optional `dir="ltr"`; inline error with Lucide `AlertCircle` + `--danger`
    - _Requirements: 6.1, 6.3, 6.4, 6.8, 10.6_
    - _Design: Auth_Flows → AuthLayout, Field primitive_

  - [x] 9.2 Write property test for errored Field ARIA wiring
    - **Property 6: Errored `<Field>` has correct ARIA wiring**
    - Single `fast-check` test (`numRuns: 100`) using `arbFieldProps`; assert with `errorFa` the input has `aria-invalid="true"` and `aria-describedby` references an element whose text equals `errorFa`; without `errorFa`, no/false `aria-invalid` and `aria-describedby` references only help
    - Tag: `// Feature: ui-ux-overhaul, Property 6: Errored <Field> has correct ARIA wiring`
    - **Validates: Requirements 6.3, 6.4**

  - [x] 9.3 Apply auth input sizing constraints
    - Ensure every auth `<input>` (excluding checkbox/radio) renders ≥44×44px with ≥16px font-size to prevent iOS zoom, using token-based padding
    - _Requirements: 6.2_
    - _Design: Auth_Flows; Inputs (RTL-aware)_

  - [x] 9.4 Write property test for auth input sizing
    - **Property 5: Auth form input sizing invariant**
    - Single `fast-check` test (`numRuns: 100`) using `arbAuthFormProps`; assert every non-checkbox/radio input has `clientHeight ≥ 44`, `clientWidth ≥ 44`, and computed font-size ≥ 16px
    - Tag: `// Feature: ui-ux-overhaul, Property 5: Auth form input sizing invariant`
    - **Validates: Requirements 6.2**

  - [x] 9.5 Implement OAuth-first ordering, divider, and submission state machine
    - Render OAuth buttons above the email/phone form with the "یا" labeled divider (conditional on backend providers); implement the `AuthFormState` machine (idle→submitting→error/success) with in-button Lucide `Loader2` spinner, `aria-busy="true"`, duplicate-submit prevention, first-error focus, and assertive `LiveRegion` for non-field errors; focus primary input on mount
    - _Requirements: 6.5, 6.6, 6.9_
    - _Design: OAuth-first ordering, Submission state machine, Initial-focus behavior_

  - [x] 9.6 Migrate auth pages onto the new shells
    - Migrate `/login`, `/register`, `/claim`, and `/dashboard/verify` to `AuthLayout` + `<Field>` + `<Input>`, using scoped-LTR for email/phone/URL and tokens for all chrome
    - _Requirements: 6.1, 6.3, 6.7, 6.8_
    - _Design: Auth_Flows; App Router route-group strategy_

- [x] 10. Checkpoint — Phase 4 auth flows
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 11. Phase 5 — Accessibility, performance, and code hygiene
  - [x] 11.1 Implement keyboard-parity `<Button>` and `<LinkCard>` primitives
    - Create/consolidate `src/components/ui/Button.tsx` and `src/components/ui/LinkCard.tsx` so Enter/Space activation matches click activation for the same handler/arguments, with `.focus-ring` and `cursor-pointer`
    - _Requirements: 10.1, 10.3_
    - _Design: Accessibility primitives; Property 14_

  - [x] 11.2 Write property test for keyboard/click activation parity
    - **Property 14: Keyboard activation matches click activation**
    - Single `fast-check` test (`numRuns: 100`) using `arbHandlerArgs`; assert click and Enter/Space (for role button) produce identical handler call counts and arguments across rapid sequential activations
    - Tag: `// Feature: ui-ux-overhaul, Property 14: Keyboard activation matches click activation`
    - **Validates: Requirements 10.3**

  - [-] 11.3 Run the logical-property migration sweep
    - Add and run `packages/frontend/scripts/migrate-logical.mjs` rewriting physical `pl/pr/ml/mr/left/right/border-l/border-r` to logical `ps/pe/ms/me/start/end/border-s/border-e`; mark intentional physical usages with `// design-system-exempt: physical orientation intentional`
    - _Requirements: 9.8, 12.5, 11.6_
    - _Design: Logical-property convention and codemod; Property 15_

  - [x] 11.4 Write property test for no horizontal page overflow
    - **Property 15: No horizontal page overflow across surfaces and viewports**
    - Single `fast-check` + Playwright test (`numRuns: 100`) using `arbSurface × arbViewport`; assert `document.body.scrollWidth ≤ window.innerWidth + 1` after each surface reaches first idle across the cross product of surfaces × {320,375,768,1024,1280,1440}
    - Tag: `// Feature: ui-ux-overhaul, Property 15: No horizontal page overflow across surfaces and viewports`
    - **Validates: Requirements 11.6, 4.7, 5.8, 7.8**

  - [x] 11.5 Add Lighthouse CI configuration
    - Add `packages/frontend/lighthouserc.cjs` + `scripts/lighthouse-auth.mjs`: URLs `/`, seeded `/[username]`, `/products`, `/dashboard` (authenticated), `/pricing`, `/login`, `/register`; desktop profile for all gates plus mobile profile for Landing CLS/LCP; median-of-3; assertion thresholds (Perf ≥85, A11y ≥95, Best Practices ≥95, SEO ≥95, CLS ≤0.1, LCP ≤2.5s)
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.8_
    - _Design: Lighthouse CI configuration; Dashboard authenticated session_

  - [x] 11.6 Add axe-core accessibility audits per surface
    - Add `@axe-core/playwright` audits for every Public_Surface and Dashboard route, gating CI on zero violations
    - _Requirements: 10.2, 10.4, 10.5, 10.9_
    - _Design: Testing Strategy → Axe-core a11y audits_

  - [x] 11.7 Add Playwright reduced-motion regression suite
    - Add a Playwright suite using `emulateMedia({ reducedMotion: 'reduce' })` asserting motion tokens collapse to 0ms, decorative animations pause, and scroll-driven transitions snap
    - _Requirements: 1.8, 10.7_
    - _Design: Reduced-motion regression check_

  - [x] 11.8 Run duplicate-component audit and consolidation
    - Identify and merge/remove duplicate UI primitives (competing button/card/modal); consolidate `Navbar`/`InstaNav`/`StorefrontHeader` header pieces into `FloatingHeader`, leaving deprecation notes
    - _Requirements: 12.3, 8.1_
    - _Design: Global navigation; Code hygiene (duplicate components)_

  - [x] 11.9 Add stylelint physical-property rule and verify zero baseline diff
    - Add a Stylelint rule banning physical inline-axis properties in new CSS (with exemption comments), then run `capture-baseline.mjs` again and assert ESLint/TS/`next build` diff against `.overhaul-baseline.json` is zero new warnings/errors, and console output is clean
    - _Requirements: 9.8, 12.1, 12.2, 12.4, 12.5, 12.6, 12.7_
    - _Design: Code hygiene; Phasing exit criteria_

- [x] 12. Final checkpoint — full overhaul verification
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional test sub-tasks and can be skipped for a faster MVP, but each property test is the canonical verifier for its design property.
- Each property is implemented as a SINGLE `fast-check` test with `numRuns: 100` minimum and the mandatory `// Feature: ui-ux-overhaul, Property N: <title>` tag, placed alongside the component it validates.
- Property→phase mapping: P1, P2, P12, P13 → Phase 0; P7, P8, P9, P10 → Phase 1; P3, P4, P11 → Phase 2; P5, P6 → Phase 4; P14, P15 → Phase 5.
- All tasks are visual/interaction-level and code-only; no backend, API, database, deployment, or manual-QA tasks are included.
- Phase 0 token changes are additive so any later phase can be reverted without breaking the token system.
- Each task references specific requirement clauses and design sections for traceability.

## Task Dependency Graph

```mermaid
graph TD
  subgraph P0["Phase 0 — Tokens + Icons"]
    T1_1["1.1 baseline script"]
    T1_2["1.2 :root tokens"]
    T1_3["1.3 tailwind theme"]
    T1_4["1.4 reduced-motion tokens"]
    T1_5["1.5 drift check"]
    T1_6["1.6 Icon wrapper"]
    T1_7["1.7* Prop 1"]
    T1_8["1.8 Num"]
    T1_9["1.9* Prop 2"]
    T1_10["1.10 i18n helpers"]
    T1_11["1.11* Prop 12"]
    T1_12["1.12* Prop 13"]
    T1_13["1.13 icon codemod"]
    T1_14["1.14 eslint rules"]
  end

  subgraph P1["Phase 1 — Header + Info"]
    T3_1["3.1 useFocusTrap"]
    T3_2["3.2* Prop 10"]
    T3_3["3.3 a11y primitives"]
    T3_4["3.4 FloatingHeader"]
    T3_5["3.5* Prop 8"]
    T3_6["3.6 route-group layouts"]
    T3_7["3.7* Prop 9"]
    T3_8["3.8 SmartLink + InfoPageLayout"]
    T3_9["3.9* Prop 7"]
    T3_10["3.10 migrate info pages"]
  end

  subgraph P2["Phase 2 — Storefront + Marketplace"]
    T5_1["5.1 StorefrontHero"]
    T5_2["5.2 shoppable grid"]
    T5_3["5.3* Prop 3"]
    T5_4["5.4 MarketplaceSearch"]
    T5_5["5.5 CategoryBrowser"]
    T5_6["5.6* Prop 4"]
    T5_7["5.7 empty/error states"]
    T5_8["5.8 Input wrapper"]
    T5_9["5.9* Prop 11"]
  end

  subgraph P3["Phase 3 — Dashboard"]
    T7_1["7.1 DashboardShell + Sidebar"]
    T7_2["7.2 Bento overview"]
    T7_3["7.3 deprecate DashboardNav"]
  end

  subgraph P4["Phase 4 — Auth"]
    T9_1["9.1 AuthLayout + Field"]
    T9_2["9.2* Prop 6"]
    T9_3["9.3 input sizing"]
    T9_4["9.4* Prop 5"]
    T9_5["9.5 OAuth + state machine"]
    T9_6["9.6 migrate auth pages"]
  end

  subgraph P5["Phase 5 — A11y + Perf + Hygiene"]
    T11_1["11.1 Button/LinkCard"]
    T11_2["11.2* Prop 14"]
    T11_3["11.3 logical-prop sweep"]
    T11_4["11.4* Prop 15"]
    T11_5["11.5 Lighthouse CI"]
    T11_6["11.6* axe-core"]
    T11_7["11.7* reduced-motion suite"]
    T11_8["11.8 duplicate audit"]
    T11_9["11.9 stylelint + baseline diff"]
  end

  T1_1 --> T1_2
  T1_2 --> T1_3
  T1_2 --> T1_4
  T1_2 --> T1_5
  T1_3 --> T1_5
  T1_6 --> T1_7
  T1_6 --> T1_13
  T1_8 --> T1_9
  T1_10 --> T1_8
  T1_10 --> T1_11
  T1_10 --> T1_12
  T1_13 --> T1_14

  T1_3 --> T3_4
  T1_6 --> T3_4
  T3_1 --> T3_2
  T3_1 --> T3_4
  T3_3 --> T3_4
  T3_4 --> T3_5
  T3_4 --> T3_6
  T3_6 --> T3_7
  T3_4 --> T3_8
  T3_8 --> T3_9
  T3_8 --> T3_10

  T3_6 --> T5_1
  T1_6 --> T5_2
  T5_2 --> T5_3
  T5_1 --> T5_2
  T5_4 --> T5_5
  T5_5 --> T5_6
  T5_4 --> T5_7
  T5_2 --> T5_7
  T5_8 --> T5_9

  T3_6 --> T7_1
  T1_6 --> T7_1
  T3_1 --> T7_1
  T7_1 --> T7_2
  T1_8 --> T7_2
  T7_1 --> T7_3

  T3_6 --> T9_1
  T5_8 --> T9_1
  T9_1 --> T9_2
  T9_1 --> T9_3
  T9_3 --> T9_4
  T9_1 --> T9_5
  T9_5 --> T9_6

  T1_6 --> T11_1
  T11_1 --> T11_2
  T1_3 --> T11_3
  T11_3 --> T11_4
  T9_6 --> T11_5
  T7_2 --> T11_5
  T5_7 --> T11_5
  T3_10 --> T11_5
  T11_5 --> T11_6
  T1_4 --> T11_7
  T3_4 --> T11_8
  T11_8 --> T11_9
  T11_3 --> T11_9
```
```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.6", "1.10"] },
    { "id": 2, "tasks": ["1.3", "1.4", "1.7", "1.8", "1.11", "1.12", "1.13"] },
    { "id": 3, "tasks": ["1.5", "1.9", "1.14", "3.1", "3.3"] },
    { "id": 4, "tasks": ["3.2", "3.4", "5.8"] },
    { "id": 5, "tasks": ["3.5", "3.6", "5.9"] },
    { "id": 6, "tasks": ["3.7", "3.8", "5.1", "7.1"] },
    { "id": 7, "tasks": ["3.9", "3.10", "5.2", "5.4", "7.2", "7.3", "9.1", "11.1"] },
    { "id": 8, "tasks": ["5.3", "5.5", "5.7", "9.2", "9.3", "11.2", "11.3"] },
    { "id": 9, "tasks": ["5.6", "9.4", "9.5", "11.4"] },
    { "id": 10, "tasks": ["9.6", "11.8"] },
    { "id": 11, "tasks": ["11.5", "11.7"] },
    { "id": 12, "tasks": ["11.6", "11.9"] }
  ]
}
```
