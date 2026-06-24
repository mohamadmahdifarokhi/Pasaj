# Requirements — Landing Page Redesign

## Introduction

The Pasaj landing page already presents a 3D scroll-driven mall experience, but the current implementation has rough edges: scroll feel is uneven, the header isn't fully polished on mobile, layout breaks at some breakpoints, the 3D floors aren't truly interactive (clicking them does nothing actionable), and a few bugs/dupe components exist. This spec defines a focused enhancement pass to make the landing page world-class: buttery scroll animations, a flawless responsive header, every section fully responsive, clickable floors with rich per-floor action panels, premium polish, and zero known bugs. Persian/Farsi RTL primary language and dark sky-blue theme are preserved. Scope is the public marketing landing page only; backend, auth, and dashboard are out of scope.

## Glossary

- **Mall section**: The sticky, scroll-driven 3D scene rendered by `PasajMall.tsx`.
- **Floor**: One of the four mall levels (LG, GF, F1, RG) the camera scrolls through.
- **Action panel**: Modal/sheet that opens when a user activates a floor, surfacing CTAs and floor-specific content.
- **Scroll progress**: Normalized value 0–1 representing how far the viewport has scrolled through the mall section.
- **Reduced motion**: User OS preference `prefers-reduced-motion: reduce`.

## Requirements

### Requirement 1: Smooth scroll-driven mall animation
**User Story:** As a visitor, I want the 3D mall to react smoothly and predictably to my scroll, so the experience feels premium instead of janky.

#### Acceptance Criteria
1. WHEN the user scrolls through the mall section THEN the camera SHALL move with eased interpolation (no visible step jumps between floors) at a sustained 60fps on a mid-tier laptop.
2. WHEN the user changes scroll direction quickly THEN the camera target SHALL re-converge without overshoot or stutter.
3. WHEN scroll progress crosses a floor threshold THEN the active-floor indicator SHALL update within one animation frame and apply hysteresis so micro-scrolls do not flicker the indicator.
4. WHEN the user has `prefers-reduced-motion: reduce` set THEN the camera SHALL snap to the active floor without continuous interpolation, and decorative animations (walking people, elevator riders, ambient pulses) SHALL be paused or disabled.
5. WHEN the device is detected as low-power (mobile + low DPR + reduced thread budget) THEN the renderer pixel ratio SHALL be capped at 1.0 and walker/rider counts SHALL be reduced by at least 50%.
6. WHEN the section is scrolled out of view THEN the Three.js render loop SHALL pause until it scrolls back into view.
7. WHEN the user resizes the window THEN the canvas SHALL resize within 100ms with no layout shift in surrounding sections.
8. WHEN the page loads THEN the mall canvas SHALL reach interactive within 2 seconds on broadband and 4 seconds on slow 3G simulation, deferring Three.js initialization until the section is near the viewport.

### Requirement 2: Flawless responsive navigation header
**User Story:** As a visitor on any device, I want the navigation header to look correct and behave correctly, so I can navigate without friction.

#### Acceptance Criteria
1. WHEN the page is viewed at any breakpoint from 320px to 2560px wide THEN the header SHALL render without horizontal overflow, broken alignment, or clipped text.
2. WHEN the viewport is below 768px THEN the header SHALL collapse desktop links into a hamburger menu, AND the menu SHALL open into an accessible mobile sheet.
3. WHEN the mobile menu is open THEN body scroll SHALL be locked, focus SHALL be trapped inside the menu, AND the Escape key SHALL close it.
4. WHEN the user scrolls past 24px THEN the header SHALL transition to a condensed state (smaller padding, stronger backdrop blur) with a 200–300ms eased transition.
5. WHEN the user is at the top of the page THEN the header SHALL render in its expanded state with transparent or low-opacity backdrop.
6. WHEN the user activates a primary nav link THEN smooth-scroll SHALL move to the target section with offset that accounts for the sticky header height.
7. WHEN the user navigates by keyboard THEN every interactive element in the header SHALL be reachable in logical order with a visible focus ring meeting WCAG 2.1 AA contrast.
8. WHEN RTL is active THEN logo and CTA SHALL appear on the correct side, mobile menu SHALL slide in from the right, and all icons SHALL mirror where directionally meaningful.

### Requirement 3: Every section fully responsive
**User Story:** As a visitor on a phone, tablet, or desktop, I want every landing page section to look great and stay usable, so the page feels professional on my device.

#### Acceptance Criteria
1. WHEN the viewport width is between 320px and 480px (small mobile) THEN every section SHALL render with no horizontal scroll, no overlapping text, and tap targets at least 44×44px.
2. WHEN the viewport is between 481px and 768px (large mobile / small tablet) THEN multi-column grids SHALL collapse to one column where readability requires it.
3. WHEN the viewport is between 769px and 1199px (tablet / small desktop) THEN layouts SHALL use intermediate column counts (e.g., 2 columns for features, pricing).
4. WHEN the viewport is 1200px or wider THEN layouts SHALL use the full desktop design with comfortable max-width capping at 1280–1440px centered.
5. WHEN images, videos, and the 3D canvas are present THEN they SHALL scale fluidly without aspect-ratio distortion.
6. WHEN any section uses scroll-reveal animations THEN those animations SHALL respect `prefers-reduced-motion: reduce` and fall back to instant visibility.
7. WHEN typography is rendered THEN font sizes SHALL use a fluid scale (clamp-based) so headings remain readable on small screens without overflowing.
8. WHEN the page is tested with the browser DevTools device emulator on iPhone SE, iPhone 14 Pro, iPad, and 1920×1080 desktop THEN no visual or interaction defects SHALL be present.

### Requirement 4: Clickable floors with per-floor action panel
**User Story:** As a visitor exploring the 3D mall, when I click or tap a floor I want a clear action panel describing that floor and offering meaningful next steps, so I can engage without confusion.

#### Acceptance Criteria
1. WHEN the user clicks/taps a floor selector button (LG, GF, F1, RG) THEN an action panel for that floor SHALL open within 200ms.
2. WHEN the user clicks/taps directly on a floor in the 3D scene (raycast hit) THEN the same action panel SHALL open for the hit floor.
3. WHEN the action panel is open THEN it SHALL display: floor name (Persian + English), short description, list of relevant categories/stores for that floor, and 2–3 distinct CTAs (e.g., "Explore stores on this floor", "Open a shop here", "See sample storefronts").
4. WHEN a CTA is activated THEN it SHALL route to the appropriate destination: shop registration to `/register`, sample storefronts to a username route, and category exploration to a hash-anchored section or future filtered view.
5. WHEN the action panel is open THEN background scroll SHALL be locked, focus SHALL move into the panel, and Escape OR the close button SHALL close it.
6. WHEN the panel closes THEN focus SHALL return to the trigger element that opened it.
7. WHEN the user activates a floor selector via keyboard (Enter or Space) THEN the panel SHALL open identically to mouse/touch.
8. WHEN the panel renders on mobile THEN it SHALL appear as a bottom sheet covering up to 90% viewport height with drag-to-dismiss; on desktop it SHALL appear as a centered modal at most 640px wide.
9. WHEN multiple panels are triggered in quick succession THEN only one panel SHALL be open at a time.
10. WHEN the panel opens or closes THEN the transition SHALL respect `prefers-reduced-motion: reduce` and fall back to instant show/hide.

### Requirement 5: World-class visual polish and interaction quality
**User Story:** As a visitor, I want the landing page to feel premium and inviting at every interaction, so I trust the platform and want to sign up.

#### Acceptance Criteria
1. WHEN any interactive element (button, link, floor pill, CTA card) is hovered THEN it SHALL provide a tactile feedback effect (scale, glow, border lift, or color shift) with 150–250ms easing.
2. WHEN any interactive element is focused via keyboard THEN it SHALL show a clearly visible focus ring with at least 3:1 contrast against its background.
3. WHEN sections enter the viewport THEN they SHALL fade/slide-in via IntersectionObserver with staggered children where appropriate, and SHALL respect `prefers-reduced-motion`.
4. WHEN the hero loads THEN it SHALL surface a primary CTA above the fold with a secondary CTA, both meeting tap-target and contrast standards.
5. WHEN the page is loading THEN a skeleton or graceful placeholder SHALL be visible for the 3D mall section to avoid layout shift.
6. WHEN the user idles on the hero for 3+ seconds without scrolling THEN a subtle scroll-hint affordance SHALL appear and SHALL disappear once scroll begins.
7. WHEN typography, spacing, and color tokens are applied THEN they SHALL come from a consistent design-token set (Tailwind config or CSS variables) — no hard-coded one-off values for primary palette.
8. WHEN the page is audited with Lighthouse on desktop THEN the Performance score SHALL be ≥ 85, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 95.

### Requirement 6: Bug fixes and code hygiene
**User Story:** As a developer maintaining the landing page, I want the code clean and the known issues fixed, so future changes are safe and predictable.

#### Acceptance Criteria
1. WHEN the codebase is searched THEN duplicate or unused landing components (e.g., `LandingScrollAnimation.tsx` if redundant with `PasajMall.tsx`) SHALL be removed or merged with a clear deprecation note.
2. WHEN ESLint and TypeScript are run on touched files THEN there SHALL be zero errors and zero new warnings introduced by this work.
3. WHEN the production build (`next build`) runs THEN it SHALL complete without errors or runtime warnings from the landing page or its components.
4. WHEN the page mounts and unmounts THEN Three.js resources (geometries, materials, textures, renderer, RAF) SHALL be disposed completely with no detectable memory growth across 5 mount/unmount cycles.
5. WHEN the page is loaded with strict React mode THEN no double-side-effects, listener leaks, or duplicate canvas initializations SHALL occur.
6. WHEN scroll listeners are attached THEN they SHALL use `{ passive: true }` and be debounced/RAF-throttled to avoid main-thread jank.
7. WHEN any console output is observed in development or production THEN it SHALL be free of errors, warnings, and `console.log` debugging statements from the landing components.
8. WHEN RTL is active THEN no element SHALL render with mixed/leaking LTR styling (mirrored arrows, swapped paddings, etc.).
