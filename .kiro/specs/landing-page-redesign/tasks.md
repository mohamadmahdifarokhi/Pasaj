# Implementation Plan

## Overview

This plan transforms the Pasaj landing page into a polished, world-class experience by establishing shared utilities (design tokens, motion + viewport hooks, focus trap), centralizing floor data, building a portal-based dialog primitive and per-floor action panel, refactoring `PasajMall.tsx` for performance/interaction/stability, fixing header and section responsiveness, and finishing with cleanup plus quality gates. Tasks are ordered so foundational utilities ship first; later UI tasks depend on them.

## Task Dependency Graph

```
1.1 ──┐
1.2 ──┤
1.3 ──┼─► 3.1 ──► 4.1 ──► 4.2 ──┐
1.4 ──┤                          │
1.5 ──┘                          │
1.6 ──────────────► 5.3 ─────────┤
                                  │
2.1 ──► 5.1 ─────────────────────┤
2.2 ──────────► 5.5 ──────────────┤
                                  │
                  5.2 ──► 5.4 ────┤
                  5.6 ────────────┤
                  5.7 ◄──── 4.1 ──┤
                  5.8 ────────────┤
                  5.9 ────────────┤
                                  │
1.5 ──► 6.2 ──┐                   │
6.1 ──────────┤                   │
6.3 ──────────┤                   │
6.4 ──────────┤                   │
1.3 ──► 6.7 ──┤                   │
              ├───────────────────┤
6.5 ──────────┤                   │
6.6 ──────────┘                   │
                                  │
                     ─► 7.1 ──► 7.2 ──► 7.3 ──► 7.4 ──► 7.5 ──► 7.6 ──► 7.7
```

Tasks within the same wave (e.g. 1.1–1.6, 6.1–6.6) are independent and can run in parallel. Wave-2 tasks (3.1, 5.x) require their wave-1 dependencies to be complete. Cleanup tasks (7.x) run sequentially after all implementation is complete.

```json
{
  "waves": [
    {
      "name": "Wave 1 — Foundations",
      "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "2.1", "2.2"]
    },
    {
      "name": "Wave 2 — Dialog primitive",
      "tasks": ["3.1"],
      "dependsOn": ["1.2", "1.4", "1.5"]
    },
    {
      "name": "Wave 3 — Floor panel + PasajMall refactor",
      "tasks": ["4.1", "4.2", "5.1", "5.2", "5.3", "5.4", "5.5", "5.6", "5.8", "5.9"],
      "dependsOn": ["3.1", "2.1", "2.2", "1.3", "1.6"]
    },
    {
      "name": "Wave 4 — Wire panel into PasajMall",
      "tasks": ["5.7"],
      "dependsOn": ["4.1", "5.6"]
    },
    {
      "name": "Wave 5 — Header and section responsiveness",
      "tasks": ["6.1", "6.2", "6.3", "6.4", "6.5", "6.6", "6.7"],
      "dependsOn": ["1.1", "1.2", "1.3", "1.5"]
    },
    {
      "name": "Wave 6 — Cleanup and quality gates",
      "tasks": ["7.1", "7.2", "7.3", "7.4", "7.5", "7.6", "7.7"],
      "dependsOn": ["5.7", "5.8", "5.9", "6.7"]
    }
  ]
}
```

## Tasks

- [x] 1. Establish design tokens and shared utilities
- [x] 1.1 Add CSS variable token system to globals.css
  - Add `:root` block with `--header-h`, accent colors, fluid type scale (`--fs-display`, `--fs-h1`, `--fs-h2`, `--fs-h3`, `--fs-body`), motion easing/duration variables.
  - Add mobile override (`@media (max-width: 767px)`) and `prefers-reduced-motion: reduce` override that zeros motion durations.
  - Verify no existing rule is overridden; append to bottom of globals.css.
  - _Requirements: 3.7, 5.7, 1.4, 5.3_

- [x] 1.2 Create useReducedMotion hook
  - File: `packages/frontend/src/hooks/useReducedMotion.ts`.
  - Return boolean from `matchMedia('(prefers-reduced-motion: reduce)')`, SSR-safe (returns false on server), subscribes to changes.
  - Add unit tests for SSR (returns false), initial value, change event.
  - _Requirements: 1.4, 5.3, 4.10_

- [x] 1.3 Create useInView hook
  - File: `packages/frontend/src/hooks/useInView.ts`.
  - Generic over HTMLElement type, accepts `IntersectionObserverInit`, returns `{ ref, isInView }`.
  - Falls back to `isInView=true` if `IntersectionObserver` is undefined (legacy/jsdom).
  - Unit tests: returns false initially, toggles true after intersection callback, falls back when API missing.
  - _Requirements: 1.6, 1.8, 5.3, 5.5_

- [x] 1.4 Create useScrollLock hook
  - File: `packages/frontend/src/hooks/useScrollLock.ts`.
  - On lock=true: store current `window.scrollY`, apply `body { position: fixed; top: -scrollY; width: 100% }` to handle iOS bounce.
  - On lock=false: remove styles, restore scrollY via `window.scrollTo(0, savedY)`.
  - Unit tests: lock applies styles, unlock restores.
  - _Requirements: 2.3, 4.5_

- [x] 1.5 Create focusTrap utility
  - File: `packages/frontend/src/lib/landing/focusTrap.ts`.
  - Export `trapFocus(container: HTMLElement): () => void`.
  - Find first/last focusable elements inside container; intercept Tab/Shift+Tab to wrap.
  - Returns cleanup function that removes listeners.
  - Unit test using jsdom: focus stays within container when Tab pressed past last element.
  - _Requirements: 2.3, 4.5, 5.2_

- [x] 1.6 Create motion detection utilities
  - File: `packages/frontend/src/lib/landing/motion.ts`.
  - Export `prefersReducedMotion()` (queries matchMedia synchronously, SSR-safe) and `isLowPowerDevice()` (true if mobile UA + `navigator.hardwareConcurrency <= 4` + `devicePixelRatio <= 1.5`).
  - Unit tests with mocked navigator/matchMedia.
  - _Requirements: 1.4, 1.5_

- [x] 2. Centralize floor data
- [x] 2.1 Create floors data module with full content
  - File: `packages/frontend/src/lib/landing/floors.ts`.
  - Export `Floor`, `FloorCTA`, `FloorCategory` types per design.md data model.
  - Export `FLOORS` const with the four floors (LG, GF, F1, RG), each with `description`, `categories`, and `ctas` from design.md.
  - Export `getFloorByIndex(idx)` that throws on invalid index.
  - Unit tests: indexes are unique 0..3, every floor has ≥1 CTA, every CTA has non-empty href, `getFloorByIndex` throws on out-of-range.
  - _Requirements: 4.3, 4.4, 6.2_

- [x] 2.2 Create progressToFloor pure function with hysteresis
  - File: `packages/frontend/src/lib/landing/scrollProgress.ts`.
  - Export `progressToFloor(progress: number, floorCount: number, currentFloor?: number, deadband?: number): number`.
  - Implements hysteresis: switches floor only when progress crosses next floor threshold by `deadband` (default 0.05) past midpoint.
  - Bounds: clamps progress to [0,1], result clamped to [0, floorCount-1].
  - Property tests with fast-check: monotonic across ascending progress; bounded; oscillating ±0.05 around boundary keeps floor stable.
  - _Requirements: 1.3_

- [x] 3. Build dialog primitive
- [x] 3.1 Create Modal component (portal-based dialog)
  - File: `packages/frontend/src/components/ui/Modal.tsx`.
  - Props: `{ isOpen, onClose, labelledBy, describedBy?, variant: 'modal' | 'sheet', initialFocusRef?, children }`.
  - Renders into `document.body` via React portal; SSR-safe (returns null until mounted).
  - Sets `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby`.
  - Calls `useScrollLock(isOpen)`, attaches `trapFocus` while open, restores focus to opener on close.
  - Closes on Escape and backdrop click.
  - Animation timing reads from `useReducedMotion`; instant when reduced.
  - Component tests: renders only when open, escape closes, backdrop click closes, focus trapped, focus restored on close.
  - _Requirements: 4.5, 4.6, 4.10, 5.2_

- [x] 4. Build floor action panel
- [x] 4.1 Create FloorActionPanel component
  - File: `packages/frontend/src/components/landing/FloorActionPanel.tsx`.
  - Props: `{ floor: Floor | null, onClose, openerRef? }`.
  - Uses Modal primitive: `variant='sheet'` on `< 768px` (matchMedia or Tailwind responsive class strategy via mounting two layouts), `'modal'` on `>= 768px`.
  - Render: floor short badge with accent color, Persian label, English subtitle, accent gradient bar, description paragraph, categories grid (2 cols), CTA buttons (stacked on mobile, row on desktop).
  - Styling: dark theme matching landing page, RTL aware, primary CTA uses floor accent gradient.
  - Component tests: displays passed floor data, clicking CTA fires anchor navigation, close button + Escape both close, focus moves into panel on open.
  - _Requirements: 4.1, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10, 5.1, 5.2_

- [x] 4.2 Add bottom-sheet drag-to-dismiss interaction
  - Inside `FloorActionPanel`, when in sheet variant, attach `pointerdown/pointermove/pointerup` listeners on a drag handle.
  - Threshold 100px downward swipe → call `onClose`.
  - Skip drag handlers when `useReducedMotion()` returns true.
  - Component test: simulates pointer events with translateY; assertion on close call after threshold.
  - _Requirements: 4.8, 4.10_

- [x] 5. Refactor PasajMall for performance, interaction, and stability
- [x] 5.1 Migrate PasajMall to import floors from shared module
  - In `packages/frontend/src/components/landing/PasajMall.tsx`, remove the local `FLOORS` const and import from `@/lib/landing/floors`.
  - Verify worldY/short/accent fields still drive the existing scene math identically.
  - _Requirements: 6.1, 6.2_

- [x] 5.2 Add lazy initialization gate via useInView
  - Wrap the three.js setup `useEffect` so it only initializes when section enters viewport (use `useInView` with `rootMargin: '100% 0px'`).
  - Until ready, render canvas with a dark gradient placeholder so layout is stable.
  - Set local `isReady` state once initialized to switch off the placeholder.
  - _Requirements: 1.6, 1.8, 5.5, 6.4_

- [x] 5.3 Apply low-power mode and pixel ratio caps
  - Use `isLowPowerDevice()` from `motion.ts` to set `renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower ? 1 : 2))`.
  - When low-power: halve walker count per floor and rider count per shaft.
  - _Requirements: 1.5, 1.8_

- [x] 5.4 Pause render loop when section out of view
  - Use the same `useInView` flag (or a separate observer with `threshold: 0`) to set `isVisible`.
  - In `animate()`, when `!isVisible.current`, skip per-frame work but keep the RAF chain alive (or stop and restart on re-entry; choose stop/restart to free CPU).
  - _Requirements: 1.6, 5.5_

- [x] 5.5 Implement camera scroll smoothing with reduced-motion snap
  - Read `prefersReducedMotion()` once on init.
  - When reduced: set `s.camY = s.targetY` directly (no easing).
  - When not reduced: keep existing easing factor (0.06) but ensure `targetY` updates are throttled to RAF.
  - Add hysteresis using `progressToFloor()` from task 2.2 instead of `Math.floor(p * FLOORS.length)`.
  - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [x] 5.6 Add raycaster click handling for 3D floors
  - Maintain a `floorGroups: THREE.Group[]` (one per floor) populated during `buildFloor`.
  - Attach `pointerdown` and `pointerup` on the canvas; treat as click only if pointer moved < 10px between down/up.
  - On click: compute NDC, raycast against `floorGroups` recursively, choose the hit with smallest distance whose ancestor is a floor group, call `onFloorClick(floorIndex)`.
  - Pointer style: set `cursor: pointer` on canvas hover when raycast hits a floor (use `pointermove` throttled).
  - _Requirements: 4.2_

- [x] 5.7 Integrate FloorActionPanel into PasajMall
  - Add `openFloor` state. The 3D click handler and the existing floor-pill buttons set `openFloor`.
  - Render `<FloorActionPanel floor={openFloor} onClose={() => setOpenFloor(null)} openerRef={...} />` at the bottom of the component.
  - Floor pill buttons use a ref each so opener focus restoration works.
  - Keyboard support on pills already exists via `<button>`; verify Enter and Space both open the panel.
  - _Requirements: 4.1, 4.6, 4.7_

- [x] 5.8 Harden three.js disposal and HMR safety
  - On unmount: cancelAnimationFrame, remove `pointerdown/pointerup/pointermove/resize` listeners.
  - Traverse scene; for every Mesh dispose `geometry`, dispose all materials (handle `Material[]` arrays), dispose any `material.map` textures.
  - Call `renderer.dispose()` and `renderer.forceContextLoss()`.
  - Null out `stateRef.current` references and any captured arrays.
  - Test in dev with React.StrictMode: ensure double-mount/unmount produces no console errors and no second canvas lingering.
  - _Requirements: 6.3, 6.4, 6.5_

- [x] 5.9 Add WebGL fallback path
  - Wrap `new THREE.WebGLRenderer(...)` in try/catch; on error set `webglFailed=true`.
  - When `webglFailed`: render a static dark gradient + floor pills + the FloorActionPanel still wired up; HUD remains usable.
  - Log a single `console.warn` (not error) and never throw.
  - _Requirements: 6.3, 6.7_

- [x] 6. Header and section responsiveness fixes
- [x] 6.1 Fix Navbar RTL sidebar slide direction
  - In `packages/frontend/src/components/landing/Navbar.tsx`, change sidebar position/translation so it slides in from the right in RTL contexts.
  - Use `right-0` + `translate-x-full` (closed) → `translate-x-0` (open) with `dir="rtl"` consistency.
  - Verify visually at desktop and mobile RTL.
  - _Requirements: 2.8, 6.8_

- [x] 6.2 Add focus trap and focus restoration to Navbar mobile sheet
  - Store hamburger button ref. On open, call `trapFocus(asideRef.current)`. On close, return focus to hamburger.
  - Add `aria-controls="mobile-nav"` and `aria-expanded={sidebarOpen}` to the hamburger.
  - Add `id="mobile-nav"` to the `<aside>`.
  - Component test: open with click → focus moves into sheet; Escape closes; focus restored to hamburger.
  - _Requirements: 2.3, 2.7_

- [x] 6.3 Fix header height layout shift on condense
  - Reserve constant outer height equal to `--header-h`; only animate inner padding/inner-element height.
  - Update CSS so transitions never modify the outer element's box height.
  - _Requirements: 2.4, 2.5_

- [x] 6.4 Add header-aware smooth scroll for hash anchors
  - In Navbar: intercept `<a href="#...">` clicks (desktop nav and mobile sheet), prevent default, compute target offset using `--header-h` CSS variable, call `window.scrollTo({top, behavior})` (use `'auto'` when reduced motion, `'smooth'` otherwise).
  - _Requirements: 2.6, 5.3_

- [x] 6.5 Audit and fix Hero section responsiveness
  - In `HeroSection.tsx`: replace any fixed Tailwind heading classes that overflow at 320px with fluid `text-[length:var(--fs-display)]` style.
  - Add `motion-reduce:transform-none motion-reduce:animate-none` to parallax orbs and floating particles.
  - Verify CTA tap targets ≥ 44×44 on mobile.
  - _Requirements: 3.1, 3.7, 5.3_

- [x] 6.6 Audit and fix remaining sections (Features, HowItWorks, Testimonials, Pricing, CTA, Footer)
  - For each component under `packages/frontend/src/components/landing/`: confirm grid breakpoints (1 col mobile, 2 col tablet, 3+ col desktop), tap targets ≥ 44px, no fixed widths causing overflow at 320px, decorative animations gated by `motion-reduce` variants.
  - Make minimal edits only where defects exist.
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 5.3_

- [x] 6.7 Add scroll-reveal hook usage to section headings
  - Use `useInView` to add `opacity-0 translate-y-4 → opacity-100 translate-y-0` transition on section headings/subheadings.
  - Skip the transition when `useReducedMotion` returns true.
  - _Requirements: 5.3_

- [x] 7. Cleanup, verification, and quality gates
- [x] 7.1 Remove or merge LandingScrollAnimation.tsx
  - Grep for imports of `LandingScrollAnimation` across the repo.
  - If unused: delete the file.
  - If referenced: replace import sites with `PasajMall` or add a deprecation re-export, then delete after validating no callers.
  - _Requirements: 6.1_

- [x] 7.2 Run lint and type-check on touched files
  - Run `pnpm --filter @pasaj/frontend lint` and `pnpm --filter @pasaj/frontend type-check`.
  - Fix any errors or new warnings introduced by this work.
  - _Requirements: 6.2_

- [x] 7.3 Run production build and smoke
  - Run `pnpm --filter @pasaj/frontend build`.
  - Confirm zero errors and zero new warnings.
  - Open built page locally; verify hero, mall, header, and panel all render correctly.
  - _Requirements: 6.3_

- [x] 7.4 Strip debug console output
  - Search for `console.log` / `console.debug` in landing components and shared lib/hooks added by this work; remove or guard behind a development flag.
  - _Requirements: 6.7_

- [x] 7.5 Manual responsive matrix check
  - Verify in DevTools at 320, 480, 768, 1024, 1440, 1920, 2560 widths: no horizontal scroll, no overlapping text, panel sheet vs modal renders correctly.
  - Document any deferred issues in this task's notes (must be empty for completion).
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.8, 4.8_

- [x] 7.6 Memory-leak validation across mount cycles
  - In dev, navigate to `/` and away (router push to `/login` or full reload) 5 times.
  - Use Performance/Memory tab to confirm no growing heap or detached canvas nodes from `PasajMall`.
  - _Requirements: 6.4_

- [x] 7.7 Lighthouse audit
  - Run Lighthouse in Chrome DevTools (desktop preset) on `/`.
  - Confirm Performance ≥ 85, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 95.
  - Address top blockers if scores fall short.
  - _Requirements: 5.8_


## Notes

- All new files live under `packages/frontend/src/lib/landing/`, `packages/frontend/src/hooks/`, and `packages/frontend/src/components/{ui,landing}/`.
- No new runtime dependencies. Focus trap, dialog, and motion utilities are tiny custom modules.
- Visual style is preserved (dark + sky-blue + Persian RTL). Edits to existing components are surgical: bug fixes, accessibility, and responsiveness only.
- Tests use the project's existing vitest + Testing Library + jsdom + fast-check stack.
- `LandingScrollAnimation.tsx` is suspected dead code; task 7.1 confirms and removes it.
- Manual checks (responsive matrix, memory profile, Lighthouse) live in tasks 7.5–7.7 and gate completion of the spec.
