# Requirements Document

## Introduction

This feature covers three connected pieces of work on the Pasaj platform:

1. **Admin panel fixes** — the admin panel (moderation, instagram-verify, marketing,
   pricing, login) must work end-to-end without broken flows.
2. **Creator (dashboard) panel completion** — every creator-facing dashboard page
   (products, content, branding, shop-settings, wallet, instagram, verify, social,
   referral, analytics) must work flawlessly, with automated tests covering them.
3. **Real Telegram activation via OTP** — Telegram linking must move from "add a
   handle" to genuine verification. The site issues an OTP code, the user sends that
   code to a designated Telegram bot, and only after the bot receives and matches the
   code does the account become **activated/verified** — mirroring the existing
   Instagram/Bale verification flow.

The platform already has a Bale bot verification flow (`BaleBotService` +
`/api/auth/bale/webhook`) and a generic social-verification flow
(`VerificationService`, `/api/auth/verification/social-request`). Telegram is listed
as a valid platform but does not yet have a working bot-driven OTP activation. This
spec extends that foundation to Telegram and hardens the admin and creator panels.

## Glossary

- **OTP / verification code**: a short, unique, single-use alphanumeric code issued
  by the site to prove control of a social account.
- **Activation**: the social account transitions to `verified: true` (or platform
  status `active`) only after the OTP is confirmed through the bot — not merely added.
- **Creator panel**: the `/dashboard/*` pages used by storefront owners.
- **Admin panel**: the `/admin/*` pages used by platform administrators.

### Non-Goals

- Building a brand-new admin UI from scratch (only fix/complete existing pages).
- Migrating away from Bale; Bale stays. Telegram is added/activated alongside it.
- Production deployment of bot webhooks (covered operationally, not in code scope).

---

## Requirements

### Requirement 1: Admin panel loads and authenticates correctly

**User Story:** As an administrator, I want the admin panel to load and gate access
correctly, so that only authorized admins can manage the platform.

#### Acceptance Criteria

1. WHEN an unauthenticated user navigates to any `/admin/*` page THEN the system SHALL redirect them to `/admin/login`.
2. WHEN a user without the admin role authenticates and navigates to `/admin/*` THEN the system SHALL deny access and SHALL NOT render admin data.
3. WHEN a valid admin logs in via `/admin/login` THEN the system SHALL grant access and render the admin dashboard.
4. WHEN the admin dashboard loads THEN the system SHALL display the dashboard cards without runtime errors or unhandled rejected promises.
5. IF an admin API request fails (network/4xx/5xx) THEN the admin UI SHALL show an error state instead of a blank screen or infinite spinner.

### Requirement 2: Admin moderation works end-to-end

**User Story:** As an administrator, I want the moderation queue to function, so that
I can review and action flagged content.

#### Acceptance Criteria

1. WHEN the admin opens `/admin/moderation` THEN the system SHALL load the moderation queue with current items and stats.
2. WHEN an admin applies a moderation action (approve/reject) on an item THEN the system SHALL persist the decision and remove or update the item in the queue.
3. WHEN moderation filters are changed THEN the system SHALL re-query and display matching items.
4. IF a moderation action fails THEN the system SHALL surface the error and SHALL NOT silently drop the item from the queue.

### Requirement 3: Admin verification review works end-to-end

**User Story:** As an administrator, I want to review pending social/Instagram
verification requests, so that I can approve or reject account ownership.

#### Acceptance Criteria

1. WHEN the admin opens `/admin/instagram-verify` THEN the system SHALL list pending verification requests across supported platforms (instagram, telegram, bale, etc.).
2. WHEN an admin approves a verification request THEN the system SHALL mark the corresponding social account verified and record the reviewer and timestamp.
3. WHEN an admin rejects a verification request THEN the system SHALL set the request to a failed/rejected state with a recorded reason.
4. WHEN a request was already auto-matched by a bot (e.g., `botReceivedAt` set) THEN the admin view SHALL indicate that the code was received automatically.

### Requirement 4: Admin pricing and marketing pages work

**User Story:** As an administrator, I want pricing and marketing config pages to load
and save, so that I can manage commercial settings.

#### Acceptance Criteria

1. WHEN the admin opens `/admin/pricing` THEN the system SHALL load the current pricing config.
2. WHEN the admin saves a pricing change THEN the system SHALL persist it and reflect the updated values on reload.
3. WHEN the admin opens `/admin/marketing` THEN the system SHALL load the current marketing config without error.
4. IF a save operation fails validation THEN the system SHALL display the validation message and SHALL NOT persist invalid values.

### Requirement 5: Creator dashboard pages load and function

**User Story:** As a creator, I want every dashboard page to work, so that I can manage
my storefront without hitting broken features.

#### Acceptance Criteria

1. WHEN an authenticated creator opens any `/dashboard/*` page THEN the system SHALL render it without runtime errors.
2. WHEN a creator views `/dashboard/products` THEN the system SHALL list their products, and create/edit/delete actions SHALL persist correctly.
3. WHEN a creator edits a product page in the page editor THEN the system SHALL save the layout and reflect it on the public storefront.
4. WHEN a creator updates `/dashboard/branding` or `/dashboard/shop-settings` THEN the system SHALL persist the changes and apply them to the storefront.
5. WHEN a creator views `/dashboard/wallet`, `/dashboard/analytics`, or `/dashboard/referral` THEN the system SHALL display accurate data with correct empty/loading/error states.
6. IF any dashboard API call fails THEN the page SHALL show an error state rather than a blank screen.

### Requirement 6: Automated tests cover admin and creator panels

**User Story:** As a maintainer, I want comprehensive automated tests for the admin and
creator panels, so that regressions are caught and the panels stay flawless.

#### Acceptance Criteria

1. WHEN the test suite runs THEN it SHALL include unit/component tests for each admin page's primary success and error states.
2. WHEN the test suite runs THEN it SHALL include unit/component tests for each creator dashboard page's primary success and error states.
3. WHEN backend admin/creator endpoints are tested THEN the suite SHALL cover authorization (role gating), success, and failure paths.
4. WHEN the full suite runs in CI/local (`make test`) THEN all new and existing tests SHALL pass.
5. WHERE a flow is critical (moderation action, verification approval, product CRUD, Telegram OTP) the suite SHALL include an integration test exercising the full path.

### Requirement 7: Telegram OTP issuance

**User Story:** As a creator, I want to request a Telegram verification code from the
site, so that I can prove I control my Telegram account.

#### Acceptance Criteria

1. WHEN a creator requests Telegram verification for a Telegram identifier THEN the system SHALL generate a unique single-use OTP code and an expiry time.
2. WHEN the OTP is issued THEN the system SHALL display the code and clear instructions naming the exact bot(s) to send it to.
3. WHEN a creator already has an active (pending/in-progress) Telegram verification request THEN the system SHALL return the existing request instead of creating a duplicate.
4. WHERE the same Telegram identifier is already verified by another user THEN the system SHALL reject the new request with a conflict error.
5. WHEN the OTP expires before being matched THEN the system SHALL treat it as invalid and allow the creator to request a new one.

### Requirement 8: Telegram bot receives and matches the OTP

**User Story:** As a creator, I want the Telegram bot to recognize the code I send, so
that my account is activated automatically without manual admin steps.

#### Acceptance Criteria

1. WHEN the Telegram bot receives a message via its webhook THEN the system SHALL validate the webhook authenticity (shared secret) before processing.
2. WHEN the message text contains a valid, unexpired OTP THEN the system SHALL match it to the pending Telegram verification request and record `botReceivedAt` and the sender's Telegram id.
3. WHEN the OTP is matched THEN the system SHALL activate the Telegram account (mark it verified/active) for the owning user.
4. WHEN the bot processes a code THEN the system SHALL reply to the user in Telegram confirming success or failure.
5. IF the received text contains no valid/known code THEN the system SHALL respond without activating anything and SHALL NOT error the webhook (return 200).
6. WHERE multiple designated bots are configured THEN sending the code to any one of them SHALL be sufficient to activate.
7. WHEN the webhook secret is missing or invalid THEN the system SHALL reject the request as unauthorized.

### Requirement 9: Activation state is correct and observable

**User Story:** As a creator and as an admin, I want the activation state to be
accurate everywhere, so that "added but not activated" is clearly distinct from
"activated".

#### Acceptance Criteria

1. WHEN a Telegram account is added but the OTP is not yet matched THEN the system SHALL show its status as pending/not-activated in the creator UI.
2. WHEN the OTP is matched and the account activated THEN the creator UI SHALL update to an activated/verified state.
3. WHEN an admin views verification requests THEN the system SHALL distinguish bot-auto-matched activations from manual approvals.
4. WHEN an account is activated THEN the system SHALL record an auditable timestamp and the activation source (bot vs manual).

### Requirement 10: Security, rate limiting, and abuse resistance

**User Story:** As a platform operator, I want the OTP flow to resist abuse, so that
codes cannot be brute-forced or spammed.

#### Acceptance Criteria

1. WHEN OTP codes are generated THEN they SHALL be unique, single-use, and of sufficient entropy to resist guessing.
2. WHEN the Telegram webhook endpoint is called repeatedly THEN the system SHALL rate-limit requests.
3. WHEN a creator requests OTPs repeatedly THEN the system SHALL rate-limit issuance per user.
4. WHEN an OTP is successfully matched THEN the system SHALL invalidate it so it cannot be reused.
5. WHERE bot tokens or webhook secrets are configured THEN the system SHALL read them from environment configuration and SHALL NOT hardcode them in source.
