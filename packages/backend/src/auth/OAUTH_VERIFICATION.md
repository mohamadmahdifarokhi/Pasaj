# Instagram OAuth Verification

This document describes the Instagram OAuth verification implementation for the Pasaj platform.

## Overview

The OAuth verification method allows store owners to verify their Instagram account ownership by authenticating through Instagram's OAuth provider. This is the most seamless verification method as it requires no manual steps from the user.

## Requirements

**Requirement 2.2**: WHEN a Store_Owner selects OAuth method, THE Verification_System SHALL redirect to Instagram OAuth_Provider for authentication

**Requirement 2.3**: WHEN OAuth_Provider returns successful authentication, THE Verification_System SHALL mark the Store_Account as verified within 5 seconds

## Architecture

### Components

1. **InstagramOAuthStrategy** (`strategies/instagram-oauth.strategy.ts`)
   - Passport strategy for Instagram OAuth
   - Uses Facebook's OAuth system (Instagram is owned by Meta)
   - Handles OAuth redirect and callback

2. **VerificationService** (`verification.service.ts`)
   - `verifyViaOAuth()`: Verifies Instagram username matches claimed account
   - `getOrCreateOAuthRequest()`: Creates or retrieves OAuth verification request

3. **AuthController** (`auth.controller.ts`)
   - `GET /auth/instagram/oauth`: Initiates OAuth flow
   - `GET /auth/instagram/redirect`: Triggers passport strategy redirect
   - `GET /auth/instagram/callback`: Handles OAuth callback

## OAuth Flow

```
┌─────────┐                ┌─────────┐                ┌──────────┐
│  User   │                │  Pasaj  │                │Instagram │
└────┬────┘                └────┬────┘                └────┬─────┘
     │                          │                          │
     │ 1. Initiate OAuth        │                          │
     ├─────────────────────────>│                          │
     │                          │                          │
     │                          │ 2. Create verification   │
     │                          │    request               │
     │                          │                          │
     │ 3. Redirect to Instagram │                          │
     │<─────────────────────────┤                          │
     │                          │                          │
     │ 4. Authenticate          │                          │
     ├──────────────────────────┼─────────────────────────>│
     │                          │                          │
     │ 5. OAuth callback        │                          │
     │<─────────────────────────┼──────────────────────────┤
     │                          │                          │
     │                          │ 6. Verify username       │
     │                          │    matches               │
     │                          │                          │
     │                          │ 7. Mark as verified      │
     │                          │                          │
     │ 8. Redirect to success   │                          │
     │<─────────────────────────┤                          │
     │                          │                          │
```

## Setup

### 1. Create Facebook App

Since Instagram uses Facebook's OAuth system, you need to create a Facebook App:

1. Go to https://developers.facebook.com/apps/
2. Create a new app
3. Add Instagram Basic Display product
4. Configure OAuth redirect URI: `http://localhost:4000/auth/instagram/callback`
5. Get your App ID and App Secret

### 2. Configure Environment Variables

Add the following to your `.env` file:

```env
# Instagram OAuth (Facebook App)
INSTAGRAM_CLIENT_ID=your-app-id
INSTAGRAM_CLIENT_SECRET=your-app-secret
INSTAGRAM_CALLBACK_URL=http://localhost:4000/auth/instagram/callback

# Application URL
APP_URL=http://localhost:4000

# Frontend URL (for redirects)
FRONTEND_URL=http://localhost:3001
```

### 3. Install Dependencies

The following dependencies are required:

```bash
npm install passport-facebook @types/passport-facebook
```

## API Endpoints

### Initiate OAuth Flow

```http
GET /auth/instagram/oauth?instagramUsername=test_user
Authorization: Bearer <access_token>
```

**Query Parameters:**
- `instagramUsername` (required): The Instagram username to verify

**Response:**
- Redirects to Instagram OAuth authorization page

### OAuth Callback

```http
GET /auth/instagram/callback?state=<base64_state>
```

**Query Parameters:**
- `state`: Base64-encoded JSON containing `requestId` and `userId`

**Response:**
- Success: Redirects to `{FRONTEND_URL}/verification/success?method=oauth&username={username}`
- Error: Redirects to `{FRONTEND_URL}/verification/error?message={error}`

## Security Considerations

1. **State Parameter**: The OAuth state parameter contains the verification request ID and user ID, encoded in base64. This prevents CSRF attacks and allows us to match the callback with the original request.

2. **Username Verification**: The system verifies that the Instagram username from the OAuth profile matches the username claimed by the user. If they don't match, the verification fails.

3. **Rate Limiting**: The OAuth initiation endpoint is rate-limited to 5 attempts per hour per user.

4. **Authentication Required**: Users must be authenticated (JWT token) to initiate OAuth verification.

## Testing

Unit tests are provided in `verification-oauth.spec.ts`:

```bash
npm test -- verification-oauth.spec.ts
```

**Test Coverage:**
- ✓ Successfully verify account via OAuth when username matches
- ✓ Throw BadRequestException when username does not match
- ✓ Throw NotFoundException when verification request not found
- ✓ Create new verification request when requestId not provided
- ✓ Complete verification within 5 seconds (Requirement 2.3)
- ✓ Return existing pending OAuth request
- ✓ Create new OAuth request when none exists
- ✓ Handle complete OAuth flow successfully

## Error Handling

### Common Errors

1. **Username Mismatch**
   - Error: `BadRequestException`
   - Message: "نام کاربری اینستاگرام با حساب ادعا شده مطابقت ندارد"
   - Cause: OAuth username doesn't match claimed username

2. **Verification Request Not Found**
   - Error: `NotFoundException`
   - Message: "درخواست تأیید یافت نشد"
   - Cause: Invalid or expired verification request ID

3. **Instagram Already Verified**
   - Error: `ConflictException`
   - Message: "این نام کاربری اینستاگرام قبلاً تأیید شده است"
   - Cause: Another user has already verified this Instagram account

## Frontend Integration

### Example Flow

```typescript
// 1. User clicks "Verify with Instagram" button
const instagramUsername = 'test_user';

// 2. Redirect to OAuth initiation endpoint
window.location.href = `${API_URL}/auth/instagram/oauth?instagramUsername=${instagramUsername}`;

// 3. User is redirected to Instagram for authentication

// 4. After authentication, user is redirected back to frontend
// Success: /verification/success?method=oauth&username=test_user
// Error: /verification/error?message=error_message

// 5. Frontend displays success or error message
```

## Limitations

1. **Instagram Basic Display API**: The current implementation uses Instagram Basic Display API, which has limitations:
   - Only works for Instagram accounts connected to the Facebook app
   - Requires app review for production use
   - Limited to 20 users in development mode

2. **Alternative Approaches**:
   - For production, consider using Instagram Graph API (requires business accounts)
   - Or implement alternative verification methods (verification code, bio link, screenshot)

## Future Enhancements

1. **Instagram Graph API**: Migrate to Instagram Graph API for better support of business accounts
2. **Token Storage**: Store OAuth access tokens for future API calls (content scraping)
3. **Refresh Tokens**: Implement token refresh mechanism for long-lived access
4. **Scope Expansion**: Request additional scopes for content import functionality

## References

- [Instagram Basic Display API](https://developers.facebook.com/docs/instagram-basic-display-api)
- [Facebook Login for Apps](https://developers.facebook.com/docs/facebook-login)
- [Passport Facebook Strategy](http://www.passportjs.org/packages/passport-facebook/)
