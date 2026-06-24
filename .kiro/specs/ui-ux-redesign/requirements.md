# Requirements — Pasaj UI/UX Redesign

## Introduction

Pasaj is a Persian/Farsi-first marketplace platform with multiple surfaces: a public landing page, public storefronts (`/[username]`), product detail pages, search, authentication and claim flows, a seller dashboard, an admin console, and informational pages (pricing, help, legal). Today the experience is functionally complete but visually and behaviorally inconsistent across surfaces — components are duplicated, spacing and color usage drift between pages, accessibility coverage is partial, RTL handling is uneven, dark mode is not formalized, and several flows lack clear empty/loading/error states.

This spec defines a platform-wide UI/UX redesign that introduces a single source of truth (a design system with documented tokens and a unified component library) and applies modern UI/UX best practices to every surface except the public landing page. The landing page is intentionally out of scope here because it is covered by the separate `landing-page-redesign` spec; the design tokens produced by this spec, however, will be consumed by that spec once both are merged.

In scope: design tokens, theming (light/dark), responsive layout system, RTL/LTR direction handling, accessibility (WCAG 2.1 AA), the shared component library used across the app, the storefront experience (`/[username]`, product detail), the seller dashboard, authentication and claim flows, navigation, forms, search, notifications/toasts, and global empty/loading/error patterns.

Out of scope: backend API changes, business logic changes, the public marketing landing page (handled by `landing-page-redesign`), and net-new features that do not exist in the current product.

## Glossary

- **Pasaj_Platform**: The Pasaj marketplace web application as a whole, excluding the marketing landing page.
- **Design_System**: The published set of design tokens (color, typography, spacing, radius, shadow, motion, z-index), documentation, and usage rules consumed by the codebase.
- **Design_Token**: A named, versioned design value (e.g., `color.brand.500`, `space.4`, `radius.md`) exposed to code via CSS variables and Tailwind theme extensions.
- **Component_Library**: The set of reusable UI primitives (Button, Input, Select, Checkbox, Radio, Modal, Sheet, Toast, Tooltip, Tabs, Card, Avatar, Badge, Skeleton, etc.) shipped under `packages/frontend/src/components/ui/`.
- **Theme_System**: The runtime mechanism that switches between light and dark color modes by toggling a `data-theme` attribute and remapping CSS variables.
- **Motion_System**: The documented set of animation easings, durations, and patterns (entrance, exit, hover, press, layout) used by the app.
- **Navigation_System**: The top header, side navigation, breadcrumbs, mobile drawer, and footer used across authenticated and public surfaces (excluding the marketing landing page).
- **Storefront_UI**: The public-facing screens at `/[username]` and `/[username]/products/[id]` that visitors browse to view a seller's products.
- **Dashboard_UI**: The authenticated seller-facing screens under `/dashboard` for managing storefront, products, branding, and analytics.
- **Auth_UI**: The screens at `/login`, `/register`, `/claim`, and any password reset flow.
- **Form_System**: The shared form primitives, validation patterns, helper text, and error-rendering rules used across all forms in Pasaj_Platform.
- **Notification_System**: The transient toast/snackbar surface and the persistent in-app notification list, used to communicate success, warning, error, and informational messages.
- **Search_UI**: The search input, results list, filters, and empty/loading states used to find storefronts, products, and content within Pasaj_Platform.
- **RTL**: Right-to-left text direction, the primary direction for Persian/Farsi content.
- **LTR**: Left-to-right text direction, used when the active locale is English.
- **Reduced_Motion**: The user preference exposed via the CSS media query `prefers-reduced-motion: reduce`.
- **Tap_Target**: The minimum pointer hit area for interactive elements, measured as the rendered bounding box including padding.
- **WCAG_AA**: Web Content Accessibility Guidelines version 2.1, conformance level AA.
- **LCP**: Largest Contentful Paint, a Core Web Vitals metric.
- **INP**: Interaction to Next Paint, a Core Web Vitals metric.
- **CLS**: Cumulative Layout Shift, a Core Web Vitals metric.

## Requirements

### Requirement 1: Design tokens as the single source of truth

**User Story:** As a frontend engineer, I want every color, spacing, type, radius, shadow, and motion value in the codebase to come from a named token, so that visual changes are made in one place and the UI stays consistent.

#### Acceptance Criteria

1. THE Design_System SHALL define a token set covering color, typography (font family, size, line-height, weight, letter-spacing), spacing scale, radius scale, shadow scale, z-index scale, motion durations, and motion easings.
2. THE Design_System SHALL expose every Design_Token to runtime code as a CSS custom property under the `--pasaj-` namespace.
3. THE Design_System SHALL expose every Design_Token to Tailwind via `theme.extend` so utility classes resolve to the same values as the CSS variables.
4. WHEN a component renders any color, spacing, radius, shadow, font-size, line-height, font-weight, motion duration, or motion easing value, THE Component_Library SHALL reference a Design_Token rather than a literal value.
5. WHERE a literal color, spacing, or radius value appears in `packages/frontend/src/**/*.{ts,tsx,css}` outside of token definition files, THE Pasaj_Platform SHALL fail its lint step with an actionable error identifying the file and line.
6. THE Design_System SHALL document every Design_Token in a single human-readable reference file under `packages/frontend/src/lib/design-system/` that lists token name, value in light mode, value in dark mode, and intended usage.

### Requirement 2: Light and dark theme with no flash

**User Story:** As a visitor or seller, I want to choose between light, dark, and system-matched themes and have my choice respected immediately on every page load, so that the interface matches my preference without jarring color flashes.

#### Acceptance Criteria

1. THE Theme_System SHALL support three theme modes: `light`, `dark`, and `system`.
2. WHEN the user selects a theme mode, THE Theme_System SHALL persist the selection in `localStorage` under the key `pasaj.theme`.
3. WHEN any page in Pasaj_Platform is requested, THE Theme_System SHALL apply the persisted theme (or the OS preference when mode is `system`) before the first paint by running an inline script in the `<head>`.
4. WHEN the OS preference changes and the user's stored mode is `system`, THE Theme_System SHALL update the active theme within 200ms without a full page reload.
5. WHEN the active theme is `dark`, THE Theme_System SHALL set `data-theme="dark"` on the `<html>` element and remap every color Design_Token to the dark palette.
6. THE Component_Library SHALL render every component correctly in both light and dark themes, with all interactive states (default, hover, focus, active, disabled, error) verified in both themes.
7. IF the user's stored theme value is missing or unrecognized, THEN THE Theme_System SHALL default to `system` mode.

### Requirement 3: WCAG 2.1 AA accessibility compliance

**User Story:** As a user relying on assistive technology, keyboard navigation, or specific accessibility settings, I want every screen in Pasaj_Platform to be operable and understandable, so that I can use the product on equal footing.

#### Acceptance Criteria

1. WHEN any screen in Pasaj_Platform renders foreground text on a background, THE Design_System SHALL ensure contrast ratios meet WCAG_AA: at least 4.5:1 for body text and at least 3:1 for text 18pt or larger and for icons that convey meaning.
2. WHEN any interactive element receives keyboard focus, THE Component_Library SHALL render a focus indicator with a contrast ratio of at least 3:1 against its adjacent background.
3. WHEN the user navigates with the Tab key on any screen in Pasaj_Platform, THE Pasaj_Platform SHALL move focus through interactive elements in DOM order matching the visible reading order.
4. THE Pasaj_Platform SHALL provide a "Skip to main content" link as the first focusable element on every page.
5. WHEN a Tap_Target is rendered on a touch viewport, THE Component_Library SHALL ensure its hit area is at least 44×44 CSS pixels.
6. WHEN any non-text content (image, icon, illustration) conveys information, THE Component_Library SHALL render an `alt` attribute or `aria-label` describing the conveyed information; decorative content SHALL use `alt=""` or `aria-hidden="true"`.
7. WHEN a form field has an error, THE Form_System SHALL associate the error message with the field via `aria-describedby` and set `aria-invalid="true"` on the field.
8. WHEN a modal or sheet opens, THE Component_Library SHALL move focus into the surface, trap focus within it until close, and restore focus to the trigger element on close.
9. WHEN Reduced_Motion is set, THE Motion_System SHALL replace transform- and opacity-based animations longer than 200ms with instant state changes.
10. WHEN `pnpm lint:a11y` runs against the built site, THE Pasaj_Platform SHALL produce zero `axe-core` violations of severity `serious` or `critical` on the routes listed in `packages/frontend/scripts/a11y-routes.json`.

### Requirement 4: Responsive layout across the supported viewport range

**User Story:** As a user on a phone, tablet, laptop, or large desktop, I want every screen in Pasaj_Platform to lay out cleanly at my viewport size, so that I never see horizontal scroll, clipped text, or overlapping controls.

#### Acceptance Criteria

1. THE Design_System SHALL define five named breakpoints: `xs` (≥320px), `sm` (≥480px), `md` (≥768px), `lg` (≥1024px), and `xl` (≥1280px).
2. WHEN any viewport width between 320px and 2560px is rendered, THE Pasaj_Platform SHALL produce no horizontal page scroll on the root document.
3. WHEN a viewport is narrower than the `md` breakpoint, THE Navigation_System SHALL collapse primary navigation links into a drawer or sheet.
4. WHEN a viewport is at least the `lg` breakpoint, THE Navigation_System SHALL render primary navigation links inline in the header.
5. THE Design_System SHALL define heading and body type scales using `clamp()` so font sizes scale fluidly between the `xs` and `xl` breakpoints without manual breakpoint overrides per heading.
6. WHEN content exceeds the available width, THE Component_Library SHALL apply word-break and overflow rules from the Design_System rather than ad hoc styles.
7. WHEN the viewport is rotated or resized, THE Pasaj_Platform SHALL re-flow within 300ms with a CLS contribution of at most 0.05 from layout-only changes.

### Requirement 5: First-class RTL and locale handling

**User Story:** As a Persian-speaking user, I want every screen, component, and animation to feel native in right-to-left, so that the product reads, flows, and animates correctly in my language.

#### Acceptance Criteria

1. WHEN the active locale is Persian (`fa`), THE Pasaj_Platform SHALL set `dir="rtl"` and `lang="fa"` on the `<html>` element.
2. WHEN the active locale is English (`en`), THE Pasaj_Platform SHALL set `dir="ltr"` and `lang="en"` on the `<html>` element.
3. WHEN a component uses physical CSS properties (`margin-left`, `padding-right`, `left`, `right`, `border-left`, `border-right`, `text-align: left/right`, `transform: translateX(...)`), THE Component_Library SHALL replace them with logical properties (`margin-inline-*`, `padding-inline-*`, `inset-inline-*`, `border-inline-*`, `text-align: start/end`) or RTL-aware utilities.
4. WHEN an icon conveys directionality (back, forward, next, previous, chevron-left, chevron-right), THE Component_Library SHALL mirror the icon under RTL.
5. WHEN an icon does not convey directionality (search, settings, user, bell, check, x), THE Component_Library SHALL NOT mirror the icon under RTL.
6. WHEN numbers are displayed in user-facing copy, THE Pasaj_Platform SHALL format numbers using the locale's preferred numeral system via `Intl.NumberFormat`.
7. WHEN a user switches locale, THE Pasaj_Platform SHALL apply the new direction and copy without requiring a hard reload, and SHALL persist the choice in a cookie named `pasaj_locale`.

### Requirement 6: Unified component library

**User Story:** As a frontend engineer, I want a single, documented set of UI primitives for every common interaction, so that I never re-implement a button, input, or modal and the experience stays consistent across surfaces.

#### Acceptance Criteria

1. THE Component_Library SHALL include the following primitives: Button, IconButton, Link, Input, Textarea, Select, Combobox, Checkbox, RadioGroup, Switch, Slider, FormField (label + control + helper + error), Modal, Sheet, Drawer, Popover, Tooltip, Tabs, Accordion, Toast, Snackbar, Card, Avatar, Badge, Tag, Breadcrumb, Pagination, EmptyState, Skeleton, Spinner, ProgressBar, Alert, Banner, Table, Menu, ContextMenu.
2. THE Component_Library SHALL render every primitive with consistent default, hover, focus-visible, active, disabled, and (where applicable) error visual states sourced from Design_Tokens.
3. WHEN a component variant is needed, THE Component_Library SHALL expose the variant via a typed `variant` or `size` prop with values defined in the component's TypeScript types.
4. THE Component_Library SHALL document every primitive with a usage example and a props table in `packages/frontend/src/components/ui/README.md` or an equivalent documentation surface.
5. WHEN any feature surface (Storefront_UI, Dashboard_UI, Auth_UI, Search_UI, Navigation_System) renders a button, input, modal, dialog, toast, or other primitive listed in criterion 1, THE Pasaj_Platform SHALL use the corresponding Component_Library primitive rather than a one-off implementation.
6. WHEN a primitive in the Component_Library changes, THE Component_Library SHALL maintain backward-compatible props for at least one minor release before removing them.

### Requirement 7: Navigation and information architecture

**User Story:** As a user, I want navigation to be predictable, accessible, and present on every screen, so that I can move between sections without getting lost.

#### Acceptance Criteria

1. THE Navigation_System SHALL render a top header on every screen of Pasaj_Platform, containing the Pasaj logo, primary navigation, locale switcher, theme switcher, and an authentication-aware action area (Login/Register vs. account menu).
2. WHEN the user is authenticated and viewing a Dashboard_UI route, THE Navigation_System SHALL additionally render a side navigation listing dashboard sections with the active section visibly indicated.
3. WHEN the viewport is narrower than the `md` breakpoint, THE Navigation_System SHALL collapse the side navigation into a drawer accessible via a labeled menu button.
4. WHEN the user is on a route at least two levels deep (e.g., `/dashboard/products/[id]`), THE Navigation_System SHALL render a breadcrumb trail showing every level above the current page.
5. WHEN the user activates a primary navigation item, THE Navigation_System SHALL move focus to the destination page's main heading after navigation completes.
6. WHEN the user opens the account menu, THE Navigation_System SHALL render a popover containing profile, settings, billing, help, and sign-out actions, each navigable by keyboard.
7. WHEN the active route matches a navigation item, THE Navigation_System SHALL apply the `aria-current="page"` attribute to that item.

### Requirement 8: Storefront and product discovery experience

**User Story:** As a visitor browsing a seller's storefront, I want to scan products quickly, see clear pricing and details, and reach the purchase link with minimal friction, so that I can decide and act without confusion.

#### Acceptance Criteria

1. WHEN a visitor opens `/[username]`, THE Storefront_UI SHALL render the storefront header (avatar, display name, bio, social links) above the fold on viewports at least 768×640.
2. WHEN a storefront has at least one active product, THE Storefront_UI SHALL render the products as a responsive grid using one column below the `sm` breakpoint, two columns below the `md` breakpoint, three columns below the `lg` breakpoint, and four columns at or above the `lg` breakpoint.
3. WHEN a product card is rendered, THE Storefront_UI SHALL show product image, name, price (formatted in IRR with locale numerals), and a call-to-action that opens the product detail surface.
4. WHEN a visitor opens a product detail surface, THE Storefront_UI SHALL render product image gallery, name, description, price, compare-at price (when present), tags, and the seller's purchase links with each link's destination platform clearly labeled.
5. WHEN a storefront has zero active products, THE Storefront_UI SHALL render an EmptyState explaining the storefront has no products yet and linking to other storefronts to explore.
6. WHEN a product image fails to load, THE Storefront_UI SHALL render a placeholder image from the Design_System with the product name as alt text.
7. WHEN a visitor hovers a product card on a non-touch device, THE Storefront_UI SHALL apply the Motion_System's "lift" interaction (transform and shadow change) within the documented duration.
8. WHEN the visitor's viewport is below the `md` breakpoint, THE Storefront_UI SHALL render the product detail surface as a full-screen view rather than a modal.

### Requirement 9: Seller dashboard experience

**User Story:** As a seller managing my storefront, I want a clear, focused dashboard that surfaces what to do next, lets me edit content quickly, and shows me how my store is performing, so that I can run my shop without friction.

#### Acceptance Criteria

1. WHEN an authenticated seller opens `/dashboard`, THE Dashboard_UI SHALL render an overview screen showing storefront status, total products, total views, and the next recommended action.
2. WHEN a seller has not completed onboarding (missing storefront slug, missing branding, or zero products), THE Dashboard_UI SHALL render a checklist at the top of the overview listing each incomplete step with a direct link to complete it.
3. WHEN a seller views the products section, THE Dashboard_UI SHALL render products in a paginated table with columns for image, name, price, status, and last updated, sorted by last updated descending by default.
4. WHEN a seller activates a row's edit action, THE Dashboard_UI SHALL open the product editor, pre-populated with the row's current values.
5. WHEN a seller saves a change, THE Dashboard_UI SHALL render a success Toast within 200ms of the save response and update the underlying view without requiring a manual refresh.
6. IF a save fails, THEN THE Dashboard_UI SHALL render an error Toast describing the failure and SHALL preserve the seller's unsaved input in the editor.
7. WHEN a seller views the analytics section, THE Dashboard_UI SHALL render charts with accessible color choices (no information conveyed by color alone) and provide a tabular alternative for screen reader users.
8. WHEN a seller's session is unauthenticated for a Dashboard_UI route, THE Dashboard_UI SHALL redirect to `/login` with a `redirect` query parameter pointing to the originally requested URL.

### Requirement 10: Authentication and onboarding experience

**User Story:** As a new or returning user, I want sign-up, sign-in, and account claim flows that are simple, give me clear errors, and respect my time, so that I can get into the product with minimal friction.

#### Acceptance Criteria

1. THE Auth_UI SHALL render `/login`, `/register`, and `/claim` with a consistent layout: brand mark, page heading, form, submit button, and secondary action link.
2. WHEN a user submits the registration form, THE Auth_UI SHALL validate username (lowercase letters, digits, hyphen, underscore; 3–30 characters), email (RFC 5322 format), and password (at least 8 characters with at least one letter and one digit) before sending the request.
3. WHEN a validation error occurs, THE Form_System SHALL render the error message directly under the offending field and shift focus to the first invalid field.
4. WHEN the user requests a password visibility toggle, THE Auth_UI SHALL toggle the password field type between `password` and `text` and update the toggle's `aria-pressed` state.
5. WHEN a user successfully registers, THE Auth_UI SHALL redirect to the dashboard onboarding screen within 500ms of the success response.
6. WHEN a user submits a login form with invalid credentials, THE Auth_UI SHALL render a non-field-specific error ("Username or password is incorrect") above the submit button and SHALL NOT indicate which credential was wrong.
7. WHEN the claim flow detects an unclaimed username, THE Auth_UI SHALL surface a banner on the storefront with a clear "Claim this storefront" action.
8. WHEN a form is being submitted, THE Auth_UI SHALL disable the submit button and replace its label with a spinner plus loading text until the response arrives.

### Requirement 11: Forms and validation patterns

**User Story:** As a user filling out forms, I want consistent, accessible validation behavior across the product, so that I always understand what is wrong and how to fix it.

#### Acceptance Criteria

1. THE Form_System SHALL render every form field as a FormField primitive composed of label, control, helper text (optional), and error message (optional).
2. WHEN a field is required, THE Form_System SHALL render a visible required indicator next to the label and SHALL set `aria-required="true"` on the control.
3. WHEN a user blurs a field, THE Form_System SHALL run that field's validators and render any error message in the field's error slot.
4. WHEN a form is submitted with errors, THE Form_System SHALL prevent submission, render an error summary above the form linking to each invalid field, and move focus to the first invalid field.
5. WHEN a field's value becomes valid after previously being invalid, THE Form_System SHALL remove the error message and SHALL set `aria-invalid="false"` on the control.
6. WHEN a server-side validation error is returned for a field, THE Form_System SHALL render the server's error message in that field's error slot using the same visual treatment as client-side errors.
7. WHEN a form contains sensitive input (passwords, payment data), THE Form_System SHALL set `autocomplete` to the appropriate WHATWG token (e.g., `current-password`, `new-password`, `cc-number`).

### Requirement 12: Performance and perceived performance

**User Story:** As a user, I want screens to load quickly and feel responsive when I interact, so that the product never feels slow or frozen.

#### Acceptance Criteria

1. WHEN a Storefront_UI, Dashboard_UI, Auth_UI, or Search_UI route is measured with WebPageTest "Mobile - Slow 4G" against a production build, THE Pasaj_Platform SHALL achieve LCP ≤ 2.5s at the 75th percentile.
2. WHEN a Storefront_UI, Dashboard_UI, Auth_UI, or Search_UI route is measured under the same conditions, THE Pasaj_Platform SHALL achieve INP ≤ 200ms at the 75th percentile.
3. WHEN any route in Pasaj_Platform is measured under the same conditions, THE Pasaj_Platform SHALL achieve CLS ≤ 0.1 at the 75th percentile.
4. WHEN data for a screen is being fetched, THE Component_Library SHALL render Skeleton primitives whose shape matches the eventual content within 100ms of route navigation.
5. WHEN the user navigates between routes, THE Pasaj_Platform SHALL render the destination route's first paint within 300ms on a desktop broadband connection by using Next.js streaming or route prefetching.
6. THE Pasaj_Platform SHALL serve all storefront and product images via Next.js `<Image>` with explicit `width` and `height` attributes and `sizes` configured per breakpoint.
7. WHEN a user repeats a navigation within a single session, THE Pasaj_Platform SHALL serve cached data from the in-memory router cache when the cached value is at most 60 seconds old.

### Requirement 13: Motion and micro-interactions

**User Story:** As a user, I want interactions to feel alive and intentional but never distracting, so that the product feels modern without slowing me down or causing motion discomfort.

#### Acceptance Criteria

1. THE Motion_System SHALL define four named durations (`fast` 120ms, `base` 200ms, `slow` 320ms, `slower` 480ms) and three named easings (`standard`, `emphasized`, `decelerate`).
2. WHEN a hover, press, or focus state changes, THE Component_Library SHALL animate the change using `fast` duration and `standard` easing.
3. WHEN a modal, sheet, or drawer opens, THE Component_Library SHALL animate the surface using `base` duration and `decelerate` easing for entrance, and `fast` duration and `standard` easing for exit.
4. WHEN a layout shift is needed (list reorder, item add/remove), THE Motion_System SHALL animate the change using `base` duration and `standard` easing.
5. WHEN Reduced_Motion is set, THE Motion_System SHALL collapse durations longer than 200ms to instant state changes and SHALL disable parallax, auto-play, and decorative looping animations.
6. THE Motion_System SHALL NOT use motion to convey information unless an accessible non-motion alternative is provided in parallel.

### Requirement 14: Empty, loading, and error states everywhere

**User Story:** As a user, I want every screen to tell me what is happening when there is no data, when data is loading, or when something goes wrong, so that I am never left staring at a blank or broken view.

#### Acceptance Criteria

1. WHEN a list, table, or grid surface in Pasaj_Platform has zero items, THE Component_Library SHALL render an EmptyState containing an illustration or icon, a headline explaining the empty state, and at least one suggested action.
2. WHEN data for any screen is in flight and not yet available, THE Component_Library SHALL render a Skeleton or Spinner appropriate to the surface type within 100ms of the request starting.
3. IF a data fetch fails with a recoverable error, THEN THE Component_Library SHALL render an inline Alert with the error message and a "Try again" action that retries the fetch.
4. IF a data fetch fails with a 401 or 403, THEN THE Pasaj_Platform SHALL redirect the user to `/login` with a `redirect` query parameter for 401 and SHALL render a "You don't have access" surface for 403.
5. IF a data fetch fails with a 404, THEN THE Pasaj_Platform SHALL render the standard `not-found.tsx` page for that route segment.
6. IF an unexpected client-side error is thrown inside a route segment, THEN THE Pasaj_Platform SHALL render the route's `error.tsx` boundary with a friendly message and a "Reload" action.

### Requirement 15: Notification and toast system

**User Story:** As a user, I want short, clear feedback when something I did succeeded or failed, so that I am confident about the outcome of my actions.

#### Acceptance Criteria

1. THE Notification_System SHALL provide a single global Toast surface mounted at the application root.
2. WHEN a Toast is shown, THE Notification_System SHALL render the Toast in the top-right corner under LTR and the top-left corner under RTL, offset from the viewport edge by the Design_System's `space.4` token.
3. WHEN a Toast is shown, THE Notification_System SHALL auto-dismiss the Toast after 5 seconds for `info` and `success` variants, and SHALL require explicit dismissal for `warning` and `error` variants.
4. WHEN multiple Toasts are queued, THE Notification_System SHALL stack at most three Toasts visibly and queue the rest, advancing the queue as visible Toasts dismiss.
5. WHEN a Toast contains an action, THE Notification_System SHALL render the action as a Button primitive and SHALL keep the Toast visible until the action is taken or dismissed.
6. WHEN a Toast appears, THE Notification_System SHALL announce its content to assistive technology via an `aria-live` region with politeness `polite` for `info` and `success`, and `assertive` for `warning` and `error`.
7. WHEN the user hovers or focuses a Toast, THE Notification_System SHALL pause the auto-dismiss timer and resume on blur.

### Requirement 16: Search experience

**User Story:** As a user looking for storefronts or products, I want a fast, forgiving search that handles Persian and English input, surfaces relevant results, and tells me clearly when there are none, so that I can find what I want without retyping.

#### Acceptance Criteria

1. THE Search_UI SHALL render a search input in the top header on all viewports at or above the `md` breakpoint, and inside a search trigger that opens a full-screen search sheet on viewports below the `md` breakpoint.
2. WHEN the user types in the search input, THE Search_UI SHALL debounce queries by 250ms and issue a search request only for the latest input.
3. WHEN search results return, THE Search_UI SHALL render results grouped by entity type (storefronts, products) with at most five results per group visible by default and a "See all" action per group.
4. WHEN the search query yields zero results, THE Search_UI SHALL render an EmptyState with the original query echoed back and at least one suggested alternative search.
5. WHEN the user types Persian text containing variant characters (`ي` vs `ی`, `ك` vs `ک`), THE Search_UI SHALL normalize the query using the same Persian normalization the backend applies before sending it.
6. WHEN the user navigates results with the arrow keys, THE Search_UI SHALL move a roving focus through results, announce the focused item to assistive technology, and submit on `Enter`.
7. WHEN the user closes the search surface, THE Search_UI SHALL restore focus to the trigger that opened it.
