# Requirements Document

## Introduction

Pasaj is a Persian (fa-IR), RTL-first, dark-mode-native B2B SaaS that lets Iranian Instagram-based shops mirror their content and run shoppable storefronts. The platform currently spans several surfaces — a marketing landing page, public storefronts (`/[username]`), a marketplace explore page (`/products`), a store-owner dashboard (`/dashboard/*`), auth flows (`/login`, `/register`, `/claim`, `/dashboard/verify`), and static info pages (`/pricing`, `/help`, `/contact`, `/terms`, `/privacy`, etc.) — built up over multiple iterations with inconsistent tokens, mixed icon sets, emoji-as-icon usage, ad-hoc spacing, and varying RTL correctness.

This spec defines a platform-wide visual and interaction overhaul that makes every surface adhere to a single, tokenized design system sourced from `design-system/pasaj/MASTER.md` (generated and persisted by the `ui-ux-pro-max` skill). The marketing landing page is governed by the existing `landing-page-redesign` spec; this spec references it as the source of truth for landing-only behavior and does not duplicate landing requirements. Out of scope: backend or API changes, database schema changes, new product features, and the 3D mall scroll mechanic itself (covered by `landing-page-redesign`).

The overhaul covers: the design-token foundation; icon-set unification; redesigns of the dashboard, storefront, marketplace explore, auth flows, and info pages; consistent global navigation; RTL and localization correctness; accessibility; performance gates; and code hygiene.

## Glossary

- **Design_System**: The single source of truth defined in `design-system/pasaj/MASTER.md` covering colors, typography, spacing, radii, shadows, motion, page patterns, and anti-patterns. Page-specific overrides live under `design-system/pasaj/pages/*.md` and override Master where present.
- **Design_Token**: A named value (CSS custom property or Tailwind theme entry) that represents a single design decision (color, spacing, radius, shadow, motion duration, easing, font size). Examples: `--brand-500`, `--surface-1`, `--space-md`, `--radius-lg`, `--motion-base`, `--ease-soft`.
- **Token_System**: The combined set of CSS custom properties (in `globals.css`) and Tailwind theme entries (in `tailwind.config.js`) that expose every Design_Token to application code.
- **Icon_Set**: A single SVG icon library used across the entire application. Either Heroicons or Lucide, chosen exactly once.
- **Landing_Page**: The marketing page at route `/`, governed by the `landing-page-redesign` spec at `.kiro/specs/landing-page-redesign/requirements.md`.
- **Dashboard**: All routes under `/dashboard/*` for authenticated store owners (analytics, content, products, branding, wallet, settings).
- **Storefront**: A public shop page at route `/[username]` that displays the shop's products and Instagram-style content.
- **Marketplace**: The public product directory at route `/products`.
- **Auth_Flows**: The pages at `/login`, `/register`, `/claim`, and `/dashboard/verify`.
- **Info_Page**: A static informational page at routes including `/pricing`, `/help`, `/contact`, `/terms`, `/privacy`, and similar.
- **Public_Surface**: Any non-authenticated surface (Landing_Page, Storefront, Marketplace, Info_Page, Auth_Flows).
- **Floating_Header**: The top navigation bar used on Public_Surfaces, edge-spaced (`top-4 inset-x-4`), with rounded corners and backdrop blur, condensing past 24px of scroll.
- **Sidebar_Shell**: The Dashboard application shell consisting of a vertical sidebar navigation plus a top utility bar.
- **Bento_Overview**: The Dashboard landing layout composed of variable-sized cards summarizing analytics, recent content, wallet, and quick actions.
- **RTL_Logical_Property**: A CSS property whose direction adapts to writing direction (e.g., `padding-inline-start`, `margin-inline-end`, `inset-inline-start`, `text-align: start`) rather than a physical property (`padding-left`, `right`).
- **Reduced_Motion**: The user OS preference expressed as `prefers-reduced-motion: reduce`.
- **Lighthouse_Audit**: A Google Lighthouse run on a production build (or `next start`) using the desktop profile by default and the mobile profile where called out, measuring Performance, Accessibility, Best Practices, and SEO.
- **Key_Page**: One of the audited routes in this spec — the Landing_Page (`/`), a representative Storefront (`/[username]`), the Marketplace (`/products`), and the Dashboard overview (`/dashboard`).
- **Persian_Numerals**: The digits ۰۱۲۳۴۵۶۷۸۹.
- **Latin_Numerals**: The digits 0123456789.
- **Hard_Coded_Color**: A literal hex, rgb, hsl, or named color value applied to UI chrome (backgrounds, borders, text, shadows, focus rings) bypassing the Token_System. Excludes brand-asset SVGs, third-party embeds, and non-UI media.
- **Component_Library**: The shared React component layer under `packages/frontend/src/components/` consumed by all surfaces.

## Requirements

### Requirement 1: Design Token Foundation

**User Story:** As a frontend developer, I want a single tokenized foundation derived from the Design_System, so that every surface renders with consistent colors, spacing, typography, radii, shadows, and motion.

#### Acceptance Criteria

1. THE Token_System SHALL expose every color role defined in `design-system/pasaj/MASTER.md` (`--surface-0`, `--surface-1`, `--surface-2`, `--brand-500`, `--brand-600`, `--brand-700`, `--success`, `--warning`, `--danger`, `--text-on-dark`, `--muted-on-dark`, `--bg-light`, `--text-on-light`, `--muted-on-light`) as CSS custom properties on the `:root` selector.
2. THE Token_System SHALL expose every spacing token defined in the Design_System (`--space-xs` 4px, `--space-sm` 8px, `--space-md` 16px, `--space-lg` 24px, `--space-xl` 32px, `--space-2xl` 48px, `--space-3xl` 64px) as CSS custom properties on the `:root` selector.
3. THE Token_System SHALL expose every radius token (`--radius-sm` 6px, `--radius-md` 10px, `--radius-lg` 16px, `--radius-pill` 9999px) as CSS custom properties on the `:root` selector.
4. THE Token_System SHALL expose every shadow token (`--shadow-sm`, `--shadow-md`, `--shadow-lg`, `--shadow-glow-brand`) with the values defined in `design-system/pasaj/MASTER.md` as CSS custom properties on the `:root` selector.
5. THE Token_System SHALL expose every motion token (`--motion-fast` 180ms, `--motion-base` 280ms, `--motion-slow` 480ms, `--ease-out`, `--ease-soft`) as CSS custom properties on the `:root` selector.
6. THE Token_System SHALL expose the fluid type-scale tokens (`--fs-display`, `--fs-h1`, `--fs-h2`, `--fs-h3`, `--fs-body`) with the `clamp()` values defined in `design-system/pasaj/MASTER.md` as CSS custom properties on the `:root` selector.
7. THE Tailwind theme SHALL reference the Token_System via `var(--token-name)` for color, spacing, borderRadius, boxShadow, transitionDuration, transitionTimingFunction, and fontSize entries that the Design_System covers, so that utility classes and custom CSS resolve to the same values.
8. WHEN `prefers-reduced-motion: reduce` is active, THE Token_System SHALL collapse `--motion-fast`, `--motion-base`, and `--motion-slow` to a value at or below 10ms.
9. THE `design-system/pasaj/MASTER.md` document SHALL be the single source of truth for token values, and any change to a token SHALL be made in the Design_System first and then propagated to the Token_System.

### Requirement 2: Icon Set Unification

**User Story:** As a designer, I want one icon set used consistently across the entire platform, so that the visual language is cohesive and emoji-as-icon usage is eliminated.

#### Acceptance Criteria

1. THE Component_Library SHALL use exactly one Icon_Set (either Heroicons or Lucide) for all UI icons, and THE chosen Icon_Set SHALL be recorded in `design-system/pasaj/MASTER.md`.
2. WHERE an icon is required in any UI surface, THE icon SHALL be rendered as an SVG component imported from the chosen Icon_Set.
3. THE platform SHALL contain zero emoji characters used as UI icons in buttons, navigation items, list bullets, status indicators, empty-state illustrations, or section headers.
4. WHEN an icon is rendered as a UI icon, THE icon SHALL use a fixed viewBox of 24×24 and SHALL be sized via Tailwind utilities (`w-4 h-4`, `w-5 h-5`, `w-6 h-6`).
5. IF a directionally meaningful icon (chevron, arrow, back/forward indicator) is rendered while `dir="rtl"` is active, THEN THE icon SHALL be mirrored using a logical-direction utility or a swapped variant.
6. THE platform SHALL NOT mirror brand glyphs, logos, charts, or media icons under RTL.
7. WHEN an icon is purely decorative, THE icon SHALL include `aria-hidden="true"`, and WHEN an icon conveys meaning without an adjacent label, THE icon SHALL include an accessible label via `aria-label` or `<title>`.

### Requirement 3: Dashboard Redesign

**User Story:** As a store owner using the Dashboard, I want a Sidebar_Shell with a Bento_Overview and consistent dense data surfaces, so that I can manage my shop efficiently in dark, RTL Persian.

#### Acceptance Criteria

1. THE Dashboard SHALL render a persistent Sidebar_Shell consisting of a vertical sidebar (placed on the inline-start side under RTL) and a top utility bar containing user menu, notifications, and locale-aware actions.
2. THE Dashboard sidebar SHALL list every authenticated section (analytics, content, products, branding, wallet, settings) with one icon from the chosen Icon_Set per item and a Persian label.
3. WHEN the viewport width is below 1024px, THE Dashboard sidebar SHALL collapse into a slide-in drawer reachable via a header toggle, and the drawer SHALL slide from the inline-start side under RTL.
4. THE Dashboard overview route (`/dashboard`) SHALL render a Bento_Overview composed of variable-sized cards covering at minimum: revenue summary, recent content, product count, wallet balance, and a quick-actions card.
5. THE Dashboard SHALL render in dark mode by default using `--surface-0`, `--surface-1`, and `--surface-2` for layered surfaces, with text using `--text-on-dark` and `--muted-on-dark`.
6. WHEN numeric values are displayed in dense data tables or chart axes within the Dashboard, THE values SHALL be rendered in Latin_Numerals to preserve column alignment and tabular figures.
7. WHEN numeric values are displayed in Dashboard prose (paragraphs, captions, headings, summary cards), THE values SHALL be rendered in Persian_Numerals.
8. THE Dashboard SHALL apply Design_System spacing tokens (`--space-md`, `--space-lg`, `--space-2xl`) for card padding and section gaps and SHALL NOT introduce ad-hoc pixel spacing values for chrome.
9. WHEN a Dashboard card is hoverable or clickable, THE card SHALL display `cursor-pointer` and SHALL transition `border-color` and `box-shadow` over `--motion-base` with `--ease-soft`, with no layout-shifting transform on hover.
10. WHEN a Dashboard navigation item represents the current route, THE item SHALL render a visible active state with at least 4.5:1 contrast against the sidebar background.

### Requirement 4: Storefront Redesign

**User Story:** As a shopper visiting a public Storefront, I want a Video-First Hero followed by a shoppable Instagram-style grid, so that I can discover and tap into products quickly on mobile in Persian RTL.

#### Acceptance Criteria

1. THE Storefront route `/[username]` SHALL render a Video-First Hero containing the shop's primary video or hero media, the shop name, a short bio, and a primary CTA, sized to occupy at least 60% of viewport height on mobile and at least 50% on desktop.
2. WHEN the Storefront hero media is a video, THE video SHALL autoplay muted with `playsInline`, SHALL loop, and SHALL pause when out of viewport.
3. THE Storefront SHALL render a shoppable grid below the hero with a mobile-first column count of 2 at widths under 640px, 3 at 640–1023px, and 4 at 1024px and above.
4. WHEN a grid item has associated product tags, THE item SHALL display a tag overlay indicator on the media that opens a tag-detail surface on activation.
5. WHEN a grid item is activated (click, tap, or keyboard Enter/Space), THE Storefront SHALL navigate to or open the linked product detail without full-page reload where the existing routing supports it.
6. THE Storefront SHALL apply Design_System color, spacing, radius, and shadow tokens for all chrome and SHALL NOT introduce Hard_Coded_Color values for chrome.
7. WHEN the Storefront renders under `dir="rtl"`, THE hero text alignment, grid order, and overlay positions SHALL use RTL_Logical_Properties so that no element leaks LTR padding or alignment.
8. WHEN a Storefront grid item image is loading, THE item SHALL display a skeleton placeholder sized to the final aspect ratio so that no cumulative layout shift occurs.
9. THE Storefront SHALL preserve existing routing, data fetching, and product data semantics; THE redesign SHALL be purely visual and interaction-level.

### Requirement 5: Marketplace Explore Redesign

**User Story:** As a shopper exploring the platform, I want a Marketplace/Directory layout with a prominent search bar, popular searches, category icons, and trust badges, so that I can find what I want without scrolling endlessly.

#### Acceptance Criteria

1. THE Marketplace route `/products` SHALL render a primary search input as the topmost interactive element above the fold, sized to occupy at least 60% of the content column width on desktop and the full column width on mobile.
2. THE Marketplace SHALL display a popular-searches row beneath the search input containing tappable chips, with at least 4 chips on mobile and at least 6 chips on desktop.
3. THE Marketplace SHALL display a category browser composed of category cards, each with one icon from the chosen Icon_Set and a Persian label.
4. THE Marketplace SHALL display at least one trust signal section (verified-shop badges, total-shop count, or curated featured row) above the long-tail product grid.
5. WHEN a user submits a search query, THE Marketplace SHALL update the visible product grid to reflect the query without full-page reload where the existing data layer supports it.
6. WHEN a category card is activated, THE Marketplace SHALL apply that category as a filter on the product grid.
7. THE Marketplace SHALL apply Design_System color, spacing, radius, and shadow tokens for all chrome and SHALL NOT introduce Hard_Coded_Color values for chrome.
8. WHEN the Marketplace renders on a viewport below 768px, THE category browser SHALL render as a horizontally scrollable row with momentum scrolling and SHALL NOT cause horizontal overflow on the page body.

### Requirement 6: Auth Flows Redesign

**User Story:** As a new or returning user on `/login`, `/register`, `/claim`, or `/dashboard/verify`, I want a Minimal & Direct layout with large input targets and clear validation, so that I can authenticate without friction.

#### Acceptance Criteria

1. THE Auth_Flows SHALL render a single centered content column with a maximum width of 480px on desktop and full-width with `--space-md` inline padding on mobile.
2. THE Auth_Flows SHALL render every form input with a minimum touch target of 44×44px and a font-size of at least 16px to prevent iOS zoom on focus.
3. WHEN a form input has a validation error, THE Auth_Flows SHALL render an inline error message immediately below the input using the `--danger` token, an icon from the chosen Icon_Set, and Persian copy.
4. WHEN a form input has a validation error, THE input SHALL set `aria-invalid="true"` and SHALL be linked to its error message via `aria-describedby`.
5. WHERE OAuth providers are supported by the existing auth backend, THE Auth_Flows SHALL render OAuth buttons above the email/phone form, separated by a labeled divider.
6. WHEN a form is submitting, THE primary submit button SHALL display a loading state (in-button spinner from the chosen Icon_Set or skeleton text) and SHALL set `aria-busy="true"`, and the form SHALL prevent duplicate submissions.
7. THE Auth_Flows SHALL set `dir="ltr"` on email, URL, and phone-number inputs while keeping `text-align: start` so that the values display LTR inside an RTL page.
8. THE Auth_Flows SHALL apply Design_System color, spacing, radius, and shadow tokens for all chrome and SHALL NOT introduce Hard_Coded_Color values for chrome.
9. WHEN a user lands on an Auth_Flow page, THE primary input SHALL receive focus on mount unless `prefers-reduced-motion` indicates an assistive flow that would conflict.

### Requirement 7: Static Info Pages

**User Story:** As a visitor reading `/pricing`, `/help`, `/contact`, `/terms`, `/privacy`, or similar Info_Page routes, I want consistent typography, spacing, and structure, so that the content is easy to scan and read.

#### Acceptance Criteria

1. THE Info_Page surfaces SHALL share a single `InfoPageLayout` component that provides a Floating_Header, a centered content column with a maximum width between 720px and 880px, and a footer.
2. THE Info_Page typography SHALL apply the Design_System fluid type scale: `--fs-h1` for the page title, `--fs-h2` for primary section headings, `--fs-h3` for sub-section headings, and `--fs-body` for body copy.
3. THE Info_Page body copy SHALL render line-height between 1.6 and 1.8 and a measure (line length) capped between 60 and 80 characters at desktop widths.
4. THE Info_Page surfaces SHALL apply at least `--space-2xl` of vertical spacing between primary sections.
5. THE Info_Page SHALL apply Design_System color tokens (`--text-on-dark`, `--muted-on-dark`, `--surface-0`, `--surface-1`) for all chrome and SHALL NOT introduce Hard_Coded_Color values for chrome.
6. WHEN the Info_Page contains tabular data (pricing tiers, comparison tables, plan limits), THE table SHALL render numeric values in Latin_Numerals where columnar alignment is required and Persian_Numerals in surrounding prose.
7. WHEN an Info_Page link points to an internal route, THE link SHALL use the platform's client-side router; WHEN an Info_Page link points to an external URL, THE link SHALL open in a new tab with `rel="noopener noreferrer"`.
8. WHEN the Info_Page renders on a viewport below 768px, THE content column SHALL apply at least `--space-md` of inline padding and SHALL NOT introduce horizontal overflow at 320px width.

### Requirement 8: Global Navigation Consistency

**User Story:** As a visitor moving between Public_Surfaces, I want a consistent Floating_Header that condenses on scroll and a distinct Sidebar_Shell on the Dashboard, so that I always know where I am and how to navigate.

#### Acceptance Criteria

1. THE Public_Surfaces (Landing_Page, Storefront, Marketplace, Info_Page, Auth_Flows) SHALL render the same Floating_Header component with edge spacing of `--space-md` from the top, inline-start, and inline-end edges.
2. WHEN the user scrolls past 24px on a Public_Surface, THE Floating_Header SHALL transition to a condensed state with reduced inline padding and stronger backdrop blur over `--motion-base` using `--ease-soft`.
3. WHEN the viewport width is below 768px on a Public_Surface, THE Floating_Header SHALL collapse desktop links into a hamburger control that opens an accessible mobile sheet sliding in from the inline-end side under RTL.
4. WHEN the mobile sheet is open, THE Floating_Header SHALL trap focus inside the sheet, lock body scroll, and close on Escape, on backdrop click, and on close-button activation.
5. THE Dashboard SHALL NOT render the Floating_Header; THE Dashboard SHALL render the Sidebar_Shell defined in Requirement 3 instead.
6. WHEN a user navigates from a Public_Surface to the Dashboard or vice versa, THE active navigation chrome SHALL switch correctly without flashing the wrong navigation between routes.
7. WHEN a Floating_Header link points to an in-page anchor, THE platform SHALL smooth-scroll to the target with an offset that accounts for the header's current condensed or expanded height.
8. WHEN landing-page-only navigation behavior is required (3D mall floor selection, scroll-driven anchors, hero CTAs), THE behavior SHALL be governed by the `landing-page-redesign` spec, and this spec SHALL NOT redefine that behavior.

### Requirement 9: RTL and Localization Correctness

**User Story:** As a Persian-speaking user, I want every surface to render correctly under RTL with appropriate numerals, mirrored chevrons, and scoped LTR for emails, URLs, and phone numbers, so that the experience feels native.

#### Acceptance Criteria

1. THE platform SHALL set `dir="rtl"` and `lang="fa"` on the document root, and every new component SHALL use RTL_Logical_Properties for inline-axis spacing, alignment, and positioning.
2. WHEN a directionally meaningful icon (chevron, arrow, back/forward indicator) is rendered, THE icon SHALL be mirrored under RTL.
3. THE platform SHALL NOT mirror brand glyphs, logos, charts, illustrations, or product media under RTL.
4. WHEN a value represents an email address, URL, or phone number, THE input or display element SHALL set `dir="ltr"` while keeping `text-align: start` so that the value renders LTR within an RTL parent.
5. WHEN a value represents a Jalali date in user-facing copy, THE value SHALL render as a Jalali-formatted string; WHEN a value represents a date in code, audit logs, or API payloads, THE value SHALL use ISO 8601.
6. WHEN a value represents currency, THE value SHALL render with Persian thousands separators (٬) and a Persian unit suffix (تومان or ریال).
7. THE platform SHALL render all Persian text without encoding artifacts; THE characters `ی` (U+06CC) and `ک` (U+06A9) SHALL be the Persian forms (not the Arabic forms `ي` U+064A or `ك` U+0643) in user-facing copy.
8. WHEN a CSS rule targets the inline axis, THE rule SHALL use logical properties (`padding-inline-*`, `margin-inline-*`, `inset-inline-*`, `border-inline-*`) and SHALL NOT use physical `left`/`right` properties, except where a physical orientation is intentional (e.g., chart axis labels, fixed-position decorative elements).

### Requirement 10: Accessibility

**User Story:** As a user relying on assistive technology or keyboard navigation, I want every interactive element reachable, focusable, and labeled, so that I can use the platform without barriers.

#### Acceptance Criteria

1. WHEN any interactive element receives keyboard focus, THE element SHALL display a visible focus ring with at least 3:1 contrast against its background and at least 2px of effective ring thickness.
2. THE platform SHALL ensure that every interactive element (buttons, links, inputs, cards acting as links, sheet triggers) is reachable via Tab in logical document order.
3. WHEN a user activates an interactive element via Enter or Space (where appropriate), THE element SHALL behave identically to a mouse click or touch tap.
4. THE platform SHALL render body text with at least 4.5:1 contrast against its background and UI element borders or icons with at least 3:1 contrast against their background, in both dark and (where supported) light surfaces.
5. WHEN an image is content-bearing (product media, profile media, hero media), THE image SHALL include an `alt` attribute describing the content; WHEN an image is purely decorative, THE image SHALL include `alt=""`.
6. WHEN a form input is rendered, THE input SHALL have a programmatically associated label via `<label htmlFor>` or `aria-labelledby`.
7. WHEN `prefers-reduced-motion: reduce` is active, THE platform SHALL collapse all transition durations to ≤ 10ms and SHALL pause continuous decorative animations (looping shimmers, ambient pulses, autoplay parallax).
8. WHEN a modal, sheet, or drawer is open, THE platform SHALL trap focus inside the surface, restore focus to the trigger on close, and close on Escape.
9. THE platform SHALL NOT rely on color alone to convey state (success, warning, danger, active, disabled); THE state SHALL also be conveyed via icon, label, pattern, or position.

### Requirement 11: Performance Gates

**User Story:** As a product owner, I want each Key_Page to meet defined Lighthouse_Audit thresholds, so that the overhauled UX does not regress speed, accessibility, best practices, or SEO.

#### Acceptance Criteria

1. WHEN a Lighthouse_Audit is run on the Landing_Page (`/`) using the desktop profile against a production build, THE Performance score SHALL be ≥ 85, the Accessibility score SHALL be ≥ 95, the Best Practices score SHALL be ≥ 95, and the SEO score SHALL be ≥ 95.
2. WHEN a Lighthouse_Audit is run on a representative Storefront (`/[username]`) using the desktop profile against a production build, THE Performance score SHALL be ≥ 85, the Accessibility score SHALL be ≥ 95, the Best Practices score SHALL be ≥ 95, and the SEO score SHALL be ≥ 95.
3. WHEN a Lighthouse_Audit is run on the Marketplace (`/products`) using the desktop profile against a production build, THE Performance score SHALL be ≥ 85, the Accessibility score SHALL be ≥ 95, the Best Practices score SHALL be ≥ 95, and the SEO score SHALL be ≥ 95.
4. WHEN a Lighthouse_Audit is run on the Dashboard overview (`/dashboard`) using the desktop profile against a production build for an authenticated session, THE Accessibility score SHALL be ≥ 95 and the Best Practices score SHALL be ≥ 95.
5. WHEN a Lighthouse_Audit is run on the Landing_Page using the mobile profile against a production build, THE Cumulative Layout Shift SHALL be ≤ 0.1 and the Largest Contentful Paint SHALL be ≤ 2.5 seconds on the simulated 4G profile.
6. WHEN any Key_Page renders, THE page SHALL NOT introduce horizontal scroll at viewport widths of 320px, 375px, 768px, 1024px, 1280px, or 1440px.
7. WHEN a Key_Page renders an above-the-fold image, THE image SHALL specify intrinsic `width` and `height` (or aspect ratio) so that no layout shift is caused by image loading.
8. WHEN a font is loaded, THE font SHALL use `font-display: swap` and the critical Vazirmatn weights (regular and medium) SHALL be preloaded from `/fonts/`.

### Requirement 12: Code Hygiene and Token Discipline

**User Story:** As a maintainer of the frontend codebase, I want duplicate UI components removed, lint clean, and every color sourced from tokens, so that future changes are predictable and the design system stays the source of truth.

#### Acceptance Criteria

1. WHEN ESLint and TypeScript are run against files touched by this overhaul, THE run SHALL complete with zero new warnings and zero new errors compared to the pre-overhaul baseline of those files.
2. WHEN the production build (`next build`) runs after the overhaul, THE build SHALL complete without errors or new warnings attributable to overhauled components.
3. THE Component_Library SHALL contain no duplicate UI components for the same role (for example, two competing button primitives, two competing card primitives, or two competing modal primitives); WHERE a duplicate is identified, THE duplicate SHALL be removed or merged with a deprecation note.
4. THE Component_Library SHALL NOT contain Hard_Coded_Color values applied to UI chrome; WHERE a Hard_Coded_Color is required (e.g., third-party brand glyph, embedded media), THE usage SHALL be exempted with a code comment naming the reason.
5. WHEN a component renders any directional spacing, alignment, or positioning, THE component SHALL use RTL_Logical_Properties unless a physical direction is intentional, and the intentional usage SHALL be exempted with a code comment naming the reason.
6. WHEN a transition or animation is declared, THE transition SHALL use a duration token (`--motion-fast`, `--motion-base`, `--motion-slow`) and an easing token (`--ease-out`, `--ease-soft`) rather than literal millisecond and `cubic-bezier` values, except for tokens that originate inside the Token_System itself.
7. WHEN a console message is emitted from any overhauled component during development or production runtime, THE message SHALL be free of unhandled errors, React warnings, and `console.log` debug statements introduced by this overhaul.

### Requirement 13: Landing Page Source-of-Truth Reference

**User Story:** As an implementer of this overhaul, I want a clear boundary between this spec and the existing `landing-page-redesign` spec, so that landing-page work is not duplicated or contradicted.

#### Acceptance Criteria

1. THE `landing-page-redesign` spec at `.kiro/specs/landing-page-redesign/requirements.md` SHALL be the source of truth for the Landing_Page (`/`), including the 3D mall scroll mechanic, floor action panels, and landing-specific section behavior.
2. WHERE a Landing_Page-specific behavior is governed by `landing-page-redesign`, THIS spec SHALL NOT redefine that behavior and SHALL defer to the existing spec.
3. WHEN a token, icon, or design rule applies platform-wide and the Landing_Page is among the surfaces affected, THE Landing_Page SHALL adhere to that platform-wide rule (Requirements 1, 2, 8, 9, 10, 11, 12 of this spec) without contradicting `landing-page-redesign`.
4. IF a conflict is identified between a platform-wide rule in this spec and a landing-specific rule in `landing-page-redesign`, THEN THE conflict SHALL be resolved by updating the Design_System (`design-system/pasaj/MASTER.md`) first, then propagating the change to both specs.
