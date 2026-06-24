# Design Document

## Overview

This design delivers three connected outcomes:

1. **Admin panel fixes** — harden auth gating, loading/error states, and the
   moderation / verification / pricing / marketing flows on the existing `/admin/*`
   pages.
2. **Creator panel completion + tests** — make every `/dashboard/*` page work
   end-to-end and cover admin + creator with automated tests.
3. **Real Telegram OTP activation** — add a Telegram bot verification flow that
   mirrors the existing Bale flow: the site issues a single-use OTP, the user sends it
   to a designated Telegram bot, the bot webhook matches the code, and the account is
   **activated** (`socialAccounts.telegram.verified = true`).

The design reuses existing building blocks rather than inventing new ones:

- `VerificationRequest` schema (already has `platform`, `verificationCode`,
  `botReceivedAt`, `botSenderId`, `expiresAt`, `status`).
- `BaleBotService` + `BaleWebhookController` as the proven template for a bot-driven
  code-matching webhook.
- `VerificationService.initiateVerification` + the `social-request` controller for
  OTP issuance.
- `socialAccounts.telegram` on the `User` schema as the activation target.

### Key design decision: Telegram activates automatically

Unlike Bale (which records `botReceivedAt` and waits for **manual admin approval**),
Telegram OTP **auto-activates** on a successful code match, because the whole point is
"activate, not just add". Admin approval remains available as an override/audit path
but is not required. This is captured in Requirement 8.3 and 9.3.

## Architecture

### Telegram OTP end-to-end flow

```mermaid
sequenceDiagram
    participant C as Creator (dashboard)
    participant API as Pasaj API
    participant DB as MongoDB
    participant TG as Telegram
    participant Bot as Pasaj Telegram Bot

    C->>API: POST /api/auth/verification/social-request {platform:"telegram", identifier}
    API->>DB: create VerificationRequest(platform=telegram, code, expiresAt)
    API-->>C: { code, expiresAt, bots: [@PasajBot, ...] }
    C->>TG: send code to @PasajBot
    TG->>Bot: deliver message
    Bot->>API: POST /api/auth/telegram/webhook?secret=... { message }
    API->>API: validate webhook secret
    API->>DB: find pending telegram request by code (unexpired)
    alt code matches
        API->>DB: set botReceivedAt, botSenderId, status=completed
        API->>DB: set user.socialAccounts.telegram.verified = true
        API->>TG: reply "✅ فعال شد"
        API-->>Bot: 200 { matched:true }
    else no/invalid code
        API->>TG: reply "کد نامعتبر"
        API-->>Bot: 200 { matched:false }
    end
    C->>API: GET /api/auth/verification/social-status (poll)
    API-->>C: telegram.verified = true
```

### Component placement

```mermaid
graph TD
    subgraph Backend [packages/backend/src/auth]
        TBS[TelegramBotService]
        TWC[TelegramWebhookController]
        VS[VerificationService]
        AC[auth.controller social-request/status]
        AVC[AdminVerificationController]
    end
    subgraph Config
        TCFG[telegram.config.ts]
    end
    subgraph Frontend
        DV[dashboard/social + verify pages]
        ADM[admin/instagram-verify page]
    end
    TWC --> TBS
    TBS --> VS
    AC --> VS
    TBS -->|activate| USER[(User.socialAccounts.telegram)]
    TCFG --> TBS
    DV --> AC
    ADM --> AVC
```

## Components and Interfaces

### 1. Telegram configuration — `config/telegram.config.ts`

Mirrors `bale.config.ts`. Reads from env, never hardcoded (Req 10.5).

```ts
registerAs('telegram', () => ({
  botToken: process.env.TELEGRAM_BOT_TOKEN ?? '',
  webhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET ?? '',
  apiBase: process.env.TELEGRAM_API_BASE ?? 'https://api.telegram.org',
  // Comma-separated handles shown to the user, e.g. "@PasajBot,@Pasaj2Bot"
  botHandles: (process.env.TELEGRAM_BOT_HANDLES ?? '').split(',').map(s => s.trim()).filter(Boolean),
}));
```

Multiple bots (Req 8.6): any bot sharing `TELEGRAM_BOT_TOKEN`/secret can hit the same
webhook. `botHandles` is the display list returned to the creator.

### 2. `TelegramBotService` — `auth/telegram-bot.service.ts`

Structurally parallel to `BaleBotService`, with two behavioral differences:
matches `platform: 'telegram'` and **auto-activates** on match.

```ts
interface TelegramUpdate {
  update_id?: number;
  message?: {
    message_id?: number;
    from?: { id?: number|string; username?: string; first_name?: string };
    chat?: { id?: number|string };
    text?: string;
  };
}

class TelegramBotService {
  get isConfigured(): boolean;               // botToken present
  validateWebhookSecret(provided?: string): boolean;  // constant-time compare; skip if unset (dev)
  handleUpdate(update: TelegramUpdate): Promise<{ matched: boolean; message: string }>;
  private extractCode(text: string): string | null;   // /[A-Z2-9]{8}/
  sendMessage(chatId: number|string, text: string): Promise<void>;
  private activateTelegram(userId, identifier, senderId): Promise<void>; // sets user.socialAccounts.telegram.verified=true
}
```

`handleUpdate` logic:
1. Extract 8-char code; if none → reply guidance, return `{matched:false}`.
2. Find newest `VerificationRequest` with `platform:'telegram'`, matching
   `verificationCode`, status in `{pending,in_progress}`.
3. If none → reply "invalid/expired", return `{matched:false}`.
4. If `expiresAt < now` → mark failed, reply "expired", return `{matched:false}`.
5. On match: set `botReceivedAt`, `botSenderId`, push success attempt, set
   `status = completed`, `verifiedAt = now`; call `activateTelegram(...)`; reply
   success. Return `{matched:true}`.

`activateTelegram` updates the owning user's `socialAccounts.telegram` to
`{ username: identifier, verified: true }` using the raw collection (consistent with
the codebase's Mongoose 8 ObjectId workaround).

### 3. `TelegramWebhookController` — `auth/telegram-webhook.controller.ts`

Mirrors `BaleWebhookController`.

```
POST /api/auth/telegram/webhook
  - secret via header (x-telegram-secret) or query (?secret=)
  - @Throttle({ default: { limit: 60, ttl: 60000 } })   // Req 10.2
  - validateWebhookSecret → 401 if invalid (Req 8.7)
  - always returns 200 with { ok:true, ...result } (Req 8.5)
```

### 4. OTP issuance — extend `social-request`

The existing `POST /api/auth/verification/social-request` already supports
`platform:'telegram'`. Changes:
- Response includes a `bots` array (from `telegram.botHandles`) and an
  `instructions` string naming the bot(s) to message (Req 7.2).
- Issuance throttling already present (`@Throttle 5/hour`) satisfies Req 10.3.
- Duplicate active request handling: current code cancels prior pending requests;
  we keep that but align with Req 7.3 by returning the existing active request when
  one is still valid rather than always superseding. (Decision: supersede-and-return
  newest is acceptable; documented here, confirm in review.)
- Conflict on already-verified identifier by another user (Req 7.4) is enforced in
  `VerificationService.initiateVerification` (existing instagram check generalized to
  check `socialAccounts.telegram.verified`).

### 5. Status reporting — `social-status`

`GET /api/auth/verification/social-status` already returns `socialAccounts`. The
creator UI uses `socialAccounts.telegram.verified` to render pending vs activated
(Req 9.1, 9.2). Add `pendingTelegramRequest` (id, code, expiresAt) to the payload so
the UI can show the active code without re-issuing.

### 6. Admin verification view — `AdminVerificationController`

Ensure the pending-requests listing includes `platform`, `botReceivedAt`,
`botSenderId`, and `verifiedAt` so the admin UI can show "auto-matched by bot" vs
"manual" (Req 3.4, 9.3). Approve/reject endpoints set `verifiedAt`, reviewer id, and
`failureReason` respectively (Req 3.2, 3.3).

### 7. Admin & creator frontend hardening

For each page, standardize three render states: **loading**, **error**, **empty**,
plus the success state. Pattern:

```tsx
if (isLoading) return <PageSkeleton />;
if (error) return <ErrorState onRetry={refetch} message={...} />;
if (isEmpty) return <EmptyState .../>;
return <Content .../>;
```

- `admin/layout.tsx`: enforce auth + admin role; redirect to `/admin/login` when
  unauthenticated (Req 1.1, 1.2).
- Audited pages: `admin/{page,moderation,instagram-verify,pricing,marketing,login}`
  and `dashboard/{page,products,products/[productId]/page-editor,content,branding,
  shop-settings,wallet,instagram,verify,social,referral,analytics}`.

## Data Models

No new collections. Reuse `VerificationRequest` and `User.socialAccounts.telegram`.

`VerificationRequest` already carries every field needed:
- `platform: 'telegram'`
- `verificationCode` (8-char, from `generateVerificationCode`)
- `expiresAt`, `status`, `botReceivedAt`, `botSenderId`, `verifiedAt`, `failureReason`

Activation target on `User`:
- `socialAccounts.telegram = { username: <identifier>, verified: true }`

OTP properties (Req 10.1, 10.4): codes are 8-char `[A-Z2-9]` (existing generator,
collision-checked), single-use (request flips to `completed` on match so the same
code can't match again), and expire via `expiresAt`.

## Error Handling

| Scenario | Behavior |
|---|---|
| Webhook bad/missing secret | 401 Unauthorized (Req 8.7) |
| Webhook valid but no code / no match / expired | 200 with `matched:false`, friendly Telegram reply (Req 8.5) |
| Telegram API send failure | logged, swallowed; activation still succeeds (non-blocking) |
| OTP issuance for already-verified identifier | 409 Conflict (Req 7.4) |
| OTP issuance rate exceeded | 429 via `@Throttle` (Req 10.3) |
| Admin/creator API failure | UI error state with retry (Req 1.5, 5.6) |
| Unauthenticated admin access | redirect to `/admin/login` (Req 1.1) |
| Non-admin access | access denied, no data render (Req 1.2) |

## Testing Strategy

### Backend (Jest + mongodb-memory-server)

- **`telegram-bot.service.spec.ts`** (unit): webhook-secret validation; `extractCode`;
  `handleUpdate` for no-text / no-code / no-match / expired / success; assert
  `activateTelegram` sets `verified:true` and status `completed`. Mirrors
  `bale-bot.service.spec.ts`.
- **`telegram-webhook.controller` integration**: POST webhook with bad secret → 401;
  with valid code → 200 + DB request completed + user activated; with junk → 200
  `matched:false`.
- **`verification` (telegram issuance)**: social-request issues code + bots list;
  duplicate active handling; conflict when identifier already verified by another
  user; expiry invalidation; rate-limit (Req 10.3).
- **Admin endpoints**: role gating (non-admin → 403), list pending requests, approve
  → user verified, reject → failed with reason.

### Frontend (Vitest + Testing Library)

- Per admin page: renders success, error, and loading states; moderation
  approve/reject calls API and updates list; pricing/marketing save round-trips.
- Per creator dashboard page: renders states; products CRUD persists; social/verify
  page shows pending → activated transition for Telegram.
- Auth gating: admin layout redirects unauthenticated users.

### Integration / critical paths (Req 6.5)

- Telegram OTP: issue → webhook match → activated → status reflects verified.
- Moderation action persists. Verification approval marks account verified. Product
  CRUD persists.

### Execution

All tests must pass via `make test` (Req 6.4). Backend unit/integration use existing
`test`/`test:integration` scripts; frontend via its Vitest config.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of the system.*

### Property 1: Single-use OTP

*For any* `verificationCode`, it can transition at most one `VerificationRequest` to `completed`; once completed it can never match again.

**Validates: Requirements 10.1, 10.4**

### Property 2: No activation without a valid match

*For any* webhook update, `socialAccounts.telegram.verified` becomes `true` only as a result of `handleUpdate` matching an unexpired, pending request whose `verificationCode` equals the extracted code.

**Validates: Requirements 8.2, 8.3**

### Property 3: Expiry is monotonic

*For any* request with `expiresAt < now`, it never activates, regardless of code correctness.

**Validates: Requirements 7.5, 8.2**

### Property 4: Secret gate

*For any* incoming webhook call, no body is processed unless `validateWebhookSecret` passes (or no secret is configured in dev).

**Validates: Requirements 8.1, 8.7**

### Property 5: Identifier uniqueness

*For any* Telegram identifier, at most one user can hold it in a verified state at a time.

**Validates: Requirements 7.4**

### Property 6: State reflects reality

*For any* user, `social-status` reports `telegram.verified=true` iff the user's stored `socialAccounts.telegram.verified` is `true`.

**Validates: Requirements 9.1, 9.2**

### Property 7: Idempotent webhook

*For any* matched update replayed, state does not change after the first success (request already `completed`, user already verified).

**Validates: Requirements 8.5, 10.4**

## Security Considerations

- Bot token + webhook secret from env only (Req 10.5); no secrets in source or VCS.
- Webhook secret compared safely; reject on mismatch (Req 8.7).
- Webhook rate-limited (Req 10.2); OTP issuance rate-limited per user (Req 10.3).
- OTP single-use + expiring + sufficient entropy (Req 10.1, 10.4).
- Network-exposed webhook: it is intentionally public (Telegram calls it) but is
  authenticated by the shared secret and rate-limited. This is the only unauthenticated-
  by-design endpoint added; flagged here explicitly.
- Identifier uniqueness: an identifier already verified by another user cannot be
  activated again (Req 7.4).

## Assumptions & Open Questions

1. **Auto-activate vs admin approval**: this design auto-activates Telegram on match
   (admin approval optional). Confirm this matches intent ("activate, not just add").
2. **Number of bots**: design supports N bots via `TELEGRAM_BOT_HANDLES`; the same
   webhook/secret serves all. Confirm the actual bot handle(s).
3. **Duplicate active request**: design supersedes-and-returns the newest request;
   confirm whether you prefer returning the still-valid existing one instead.
