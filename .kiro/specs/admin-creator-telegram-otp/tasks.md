# Implementation Plan

## Overview

This plan delivers admin panel fixes, creator panel completion + tests, and real
Telegram OTP activation. Tasks are ordered so the Telegram OTP backend (the highest-
value new capability) lands first, then admin/creator hardening, then full test
coverage and operational wiring.

## Task Dependency Graph

```mermaid
graph TD
    T1[1. Telegram config] --> T2[2. TelegramBotService]
    T2 --> T3[3. Webhook controller]
    T1 --> T4[4. OTP issuance + status]
    T2 --> T4
    T4 --> T5[5. Admin verification API]
    T5 --> T7[7. Admin pages]
    T6[6. Admin auth gating] --> T7
    T4 --> T9[9. Creator core flows]
    T8[8. Creator render states] --> T9
    T2 --> T10[10. Backend unit tests]
    T3 --> T11[11. Backend integration tests]
    T4 --> T11
    T5 --> T11
    T7 --> T12[12. Admin component tests]
    T9 --> T13[13. Creator component tests]
    T10 --> T14[14. Green build]
    T11 --> T14
    T12 --> T14
    T13 --> T14
    T3 --> T15[15. Operational docs]
```

## Tasks

### Phase 1 — Telegram OTP backend (activate, not just add)

- [ ] 1. Add Telegram configuration
  - Create `packages/backend/src/config/telegram.config.ts` mirroring `bale.config.ts`
    (`botToken`, `webhookSecret`, `apiBase`, `botHandles` from env)
  - Register it in `auth.module.ts` via `ConfigModule.forFeature(telegramConfig)`
  - Add `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_API_BASE`,
    `TELEGRAM_BOT_HANDLES` to `docker-compose.yml` backend env and `.env.example`
  - _Requirements: 7.2, 8.6, 10.5_

- [ ] 2. Implement `TelegramBotService`
  - Create `packages/backend/src/auth/telegram-bot.service.ts` modeled on
    `BaleBotService`: `isConfigured`, `validateWebhookSecret`, `extractCode`,
    `handleUpdate`, `sendMessage`
  - `handleUpdate` matches `platform:'telegram'` pending/unexpired requests by code
  - On match: set `botReceivedAt`, `botSenderId`, push success attempt, set
    `status=completed` and `verifiedAt`
  - Add private `activateTelegram(userId, identifier, senderId)` that sets
    `user.socialAccounts.telegram = { username, verified: true }` (raw collection)
  - Register `TelegramBotService` in `auth.module.ts` providers
  - _Requirements: 8.2, 8.3, 8.4, 8.5, 9.4_

- [ ] 3. Implement `TelegramWebhookController`
  - Create `packages/backend/src/auth/telegram-webhook.controller.ts` modeled on
    `BaleWebhookController`: `POST /api/auth/telegram/webhook`
  - Validate secret from `x-telegram-secret` header or `?secret=` query → 401 on fail
  - Apply `@Throttle({ default: { limit: 60, ttl: 60000 } })`
  - Always return 200 with `{ ok:true, ...result }`
  - Register controller in `auth.module.ts`
  - _Requirements: 8.1, 8.5, 8.7, 10.2_

- [ ] 4. Extend OTP issuance + status for Telegram
  - In `auth.controller.ts` `social-request`: include `bots` (from
    `telegram.botHandles`) and an `instructions` string in the response
  - In `VerificationService.initiateVerification` (or the social-request path):
    reject when the identifier is already verified by another user via
    `socialAccounts.telegram.verified` (409 Conflict)
  - In `social-status`: include `pendingTelegramRequest { id, code, expiresAt }`
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 9.1, 9.2_

### Phase 2 — Admin verification surfacing

- [ ] 5. Expose activation provenance in admin verification API
  - In `AdminVerificationController`/service: include `platform`, `botReceivedAt`,
    `botSenderId`, `verifiedAt` in the pending-requests listing
  - Ensure approve sets `verifiedAt` + reviewer; reject sets `failureReason`
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 9.3_

### Phase 3 — Admin panel frontend fixes

- [ ] 6. Enforce admin auth gating
  - In `app/admin/layout.tsx`: redirect unauthenticated users to `/admin/login`;
    deny non-admin roles without rendering admin data
  - _Requirements: 1.1, 1.2, 1.3_

- [ ] 7. Harden admin pages' render states
  - Standardize loading/error/empty/success states across
    `admin/{page,moderation,instagram-verify,pricing,marketing}`
  - Wire moderation approve/reject to persist and update the queue; surface errors
  - Wire pricing/marketing load + save round-trip with validation messages
  - Show "auto-matched by bot" vs "manual" in `instagram-verify` using the new fields
  - _Requirements: 1.4, 1.5, 2.1, 2.2, 2.3, 2.4, 3.4, 4.1, 4.2, 4.3, 4.4_

### Phase 4 — Creator dashboard frontend fixes

- [ ] 8. Harden creator dashboard render states
  - Standardize loading/error/empty/success across all `dashboard/*` pages
  - _Requirements: 5.1, 5.6_

- [ ] 9. Verify/complete creator core flows
  - Products list + create/edit/delete persist (`dashboard/products` + page-editor)
  - Branding + shop-settings persist and apply to storefront
  - Wallet / analytics / referral show accurate data with correct empty states
  - Social/verify page renders Telegram pending → activated transition using
    `social-status`
  - _Requirements: 5.2, 5.3, 5.4, 5.5, 9.1, 9.2_

### Phase 5 — Automated tests

- [ ] 10. Backend unit tests — Telegram
  - `telegram-bot.service.spec.ts`: secret validation, `extractCode`, and
    `handleUpdate` for no-text / no-code / no-match / expired / success (asserts
    activation + status completed)
  - _Requirements: 6.1, 6.3, 7.5, 8.2, 8.3, 8.5_

- [ ] 11. Backend integration tests — Telegram + admin
  - Webhook: bad secret → 401; valid code → 200 + request completed + user activated;
    junk → 200 matched:false; replay is idempotent
  - OTP issuance: code + bots returned; conflict when identifier already verified;
    expiry invalidation; issuance rate-limit
  - Admin: non-admin → 403; list pending; approve → verified; reject → failed+reason
  - _Requirements: 6.3, 6.5, 7.4, 8.1, 8.7, 10.2, 10.3, 10.4_

- [ ] 12. Frontend component tests — admin
  - For each admin page: success, error, loading states; moderation approve/reject
    updates list; pricing/marketing save round-trip; layout redirects unauthenticated
  - _Requirements: 6.1, 6.3, 1.1, 2.2, 4.2_

- [ ] 13. Frontend component tests — creator
  - For each dashboard page: success/error/loading; products CRUD persists; social
    page shows Telegram pending → activated
  - _Requirements: 6.2, 5.2, 9.1, 9.2_

- [ ] 14. Green build
  - Run `make test`; fix any failures until the full suite passes
  - _Requirements: 6.4_

### Phase 6 — Operational wiring (manual, documented)

- [ ] 15. Document bot webhook setup
  - Add README notes: register Telegram bot, call `setWebhook` with the secret-bearing
    URL, set the env vars; note this is the one intentionally-public endpoint
    (authenticated by shared secret + rate-limited)
  - _Requirements: 8.1, 8.7, 10.5_

## Notes

- **Suggested order for this week**: Tasks 1–4 (Telegram OTP backend) first, then 5
  and 10–11 to lock the new flow with tests, then admin (6–7) and creator (8–9)
  hardening, finishing with frontend tests (12–13) and the green build (14).
- **Reuse over rebuild**: every backend task mirrors the existing Bale
  implementation; the main behavioral delta is Telegram **auto-activates** on match.
- **Open questions to confirm before coding** (from design): auto-activate vs admin
  approval, exact bot handle(s), and duplicate-active-request behavior.
- Secrets (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`) come from env only.
