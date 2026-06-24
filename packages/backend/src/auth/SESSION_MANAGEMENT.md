# Session Management Implementation

## Overview

This document describes the session management implementation for the Pasaj Platform authentication system, fulfilling **Requirement 19.7**: Session management with 7-day expiration.

## Architecture

### Components

1. **SessionService** (`session.service.ts`)
   - Manages session lifecycle in Redis
   - Creates, retrieves, refreshes, and deletes sessions
   - Enforces 7-day TTL on all sessions

2. **SessionMiddleware** (`middleware/session.middleware.ts`)
   - Intercepts all requests
   - Validates session cookies
   - Automatically refreshes session TTL on activity
   - Attaches session data to request object

3. **SessionGuard** (`guards/session.guard.ts`)
   - Protects routes requiring active sessions
   - Validates session existence and validity
   - Throws UnauthorizedException for invalid sessions

4. **AuthService Integration**
   - Modified `login()` to create sessions
   - Added `logout()` to delete single session
   - Added `logoutAllSessions()` to delete all user sessions

5. **AuthController Integration**
   - Sets `session_id` cookie on login
   - Clears `session_id` cookie on logout
   - Provides `/auth/logout-all` endpoint

## Session Data Structure

```typescript
interface SessionData {
  userId: string;
  email: string;
  username: string;
  ipAddress: string;
  userAgent: string;
  createdAt: Date;
  lastActivityAt: Date;
}
```

## Redis Storage

- **Key Pattern**: `session:{sessionId}`
- **TTL**: 604800 seconds (7 days)
- **Session ID**: 64-character hex string (32 random bytes)

## Features

### 1. Session Creation on Login

When a user logs in:
1. JWT tokens are generated (access + refresh)
2. A new session is created in Redis with 7-day TTL
3. Session ID is set as httpOnly cookie
4. Session tracks IP address and user agent

### 2. Automatic Session Refresh

The SessionMiddleware automatically:
- Validates session on each request
- Updates `lastActivityAt` timestamp
- Resets TTL to 7 days from current time
- Ensures active users stay logged in

### 3. Session Cleanup on Logout

Two logout options:
- **Single logout**: Deletes current session only
- **Logout all**: Deletes all sessions for the user (useful for security)

### 4. Session Validation

Sessions are validated by:
- Checking existence in Redis
- Verifying TTL hasn't expired
- Ensuring session data integrity

## API Endpoints

### POST /auth/login
Creates a new session and returns session cookie.

**Response Cookies:**
- `session_id`: Session identifier (httpOnly, 7 days)
- `access_token`: JWT access token (httpOnly, 15 minutes)
- `refresh_token`: JWT refresh token (httpOnly, 7 days)
- `csrf_token`: CSRF protection token (7 days)

### POST /auth/logout
Deletes the current session.

**Requires:**
- Valid JWT token
- CSRF token
- Session cookie

### POST /auth/logout-all
Deletes all sessions for the current user.

**Requires:**
- Valid JWT token
- CSRF token
- Session cookie

**Response:**
```json
{
  "message": "خروج از همه نشست‌ها با موفقیت انجام شد",
  "deletedSessions": 3
}
```

## Security Features

1. **HttpOnly Cookies**: Session IDs cannot be accessed by JavaScript
2. **Secure Flag**: Cookies only sent over HTTPS in production
3. **SameSite=Strict**: Prevents CSRF attacks
4. **Cryptographically Secure IDs**: Uses `crypto.randomBytes(32)`
5. **IP and User Agent Tracking**: Detects session hijacking
6. **Automatic Expiration**: Sessions expire after 7 days of inactivity

## Usage Examples

### Protecting Routes with Session Guard

```typescript
import { UseGuards } from '@nestjs/common';
import { SessionGuard } from './auth/guards/session.guard';

@Get('profile')
@UseGuards(SessionGuard)
async getProfile(@Req() req: Request) {
  // req.session contains session data
  // req.sessionId contains session ID
  return req.session;
}
```

### Accessing Session Data in Middleware

```typescript
// Session data is automatically attached by SessionMiddleware
app.use((req, res, next) => {
  if (req.session) {
    console.log('User:', req.session.userId);
    console.log('Last activity:', req.session.lastActivityAt);
  }
  next();
});
```

### Manual Session Management

```typescript
import { SessionService } from './auth/session.service';

// Create session
const sessionId = await sessionService.createSession(
  userId,
  email,
  username,
  ipAddress,
  userAgent
);

// Get session
const session = await sessionService.getSession(sessionId);

// Refresh session
await sessionService.refreshSession(sessionId);

// Delete session
await sessionService.deleteSession(sessionId);

// Get all user sessions
const sessions = await sessionService.getUserSessions(userId);

// Delete all user sessions
const count = await sessionService.deleteAllUserSessions(userId);
```

## Testing

### Unit Tests
- `session.service.spec.ts`: Tests SessionService methods
- All tests passing (12/12)

### Integration Tests
- `session.integration.spec.ts`: Tests complete session flow
- All tests passing (10/10)

### Test Coverage
- Session creation with 7-day TTL ✓
- Session refresh on activity ✓
- Session deletion on logout ✓
- Multiple session management ✓
- Session validation ✓
- Session data integrity ✓

## Requirements Validation

✅ **Requirement 19.7**: Session management with 7 day expiration
- Sessions stored in Redis with 604800 second TTL
- TTL automatically refreshed on each request
- Sessions expire after 7 days of inactivity

✅ **Session Refresh on Activity**
- SessionMiddleware refreshes TTL on every request
- `lastActivityAt` timestamp updated

✅ **Logout with Session Cleanup**
- Single session logout implemented
- All sessions logout implemented
- Cookies properly cleared

## Configuration

Session configuration is defined in `redis.service.ts`:

```typescript
export const REDIS_TTL = {
  SESSION: 7 * 24 * 60 * 60, // 7 days in seconds
  // ... other TTLs
};

export const REDIS_KEY_PATTERNS = {
  SESSION: (sessionId: string) => `session:${sessionId}`,
  // ... other patterns
};
```

## Monitoring

Session metrics to monitor:
- Active session count
- Session creation rate
- Session expiration rate
- Average session duration
- Failed session validations

## Future Enhancements

Potential improvements:
1. Session activity logging for audit trail
2. Configurable session timeout per user role
3. Session device management UI
4. Suspicious activity detection
5. Session replay protection
6. Geographic session restrictions

## Related Files

- `packages/backend/src/auth/session.service.ts`
- `packages/backend/src/auth/middleware/session.middleware.ts`
- `packages/backend/src/auth/guards/session.guard.ts`
- `packages/backend/src/auth/auth.service.ts`
- `packages/backend/src/auth/auth.controller.ts`
- `packages/backend/src/auth/auth.module.ts`
- `packages/backend/src/redis/redis.service.ts`
