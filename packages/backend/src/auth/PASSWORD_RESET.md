# Password Reset Functionality

## Overview

This module implements secure password reset functionality for the Pasaj Platform, meeting requirements 19.5 and 19.6.

## Features

- ✅ Secure token generation using `crypto.randomBytes(32)`
- ✅ Token hashing before storage (SHA-256)
- ✅ 1-hour token expiration (Requirement 19.6)
- ✅ Email verification flow (Requirement 19.5)
- ✅ Persian email templates
- ✅ Rate limiting (3 requests per hour)
- ✅ Email enumeration prevention
- ✅ Token invalidation after use

## API Endpoints

### 1. Request Password Reset

**Endpoint:** `POST /auth/password-reset/request`

**Request Body:**
```json
{
  "email": "user@example.com"
}
```

**Response:**
```json
{
  "message": "اگر این ایمیل در سیستم ثبت شده باشد، لینک بازیابی رمز عبور برای شما ارسال خواهد شد"
}
```

**Rate Limit:** 3 requests per hour

**Notes:**
- Always returns success message to prevent email enumeration attacks
- Only sends email if user exists
- Generates secure 32-byte token
- Token expires after 1 hour

### 2. Confirm Password Reset

**Endpoint:** `POST /auth/password-reset/confirm`

**Request Body:**
```json
{
  "token": "abc123...",
  "newPassword": "NewPass123"
}
```

**Response:**
```json
{
  "message": "رمز عبور با موفقیت تغییر کرد. اکنون می‌توانید با رمز عبور جدید وارد شوید"
}
```

**Rate Limit:** 5 requests per hour

**Validation:**
- Password must be at least 8 characters
- Must contain uppercase, lowercase, and numbers
- Token must be valid and not expired
- Token is invalidated after successful use

## Security Features

### Token Generation
- Uses `crypto.randomBytes(32)` for cryptographically secure random tokens
- Generates 64-character hexadecimal string
- Token is hashed with SHA-256 before storage

### Token Storage
```typescript
passwordReset: {
  token: string;      // SHA-256 hash of the actual token
  expiresAt: Date;    // 1 hour from generation
}
```

### Token Validation
- Tokens expire after exactly 1 hour (Requirement 19.6)
- Expired tokens are automatically filtered by database query
- Tokens are single-use (cleared after successful reset)
- Invalid/expired tokens return generic error message

### Email Enumeration Prevention
- Same success message returned for existing and non-existent emails
- No indication whether email exists in system
- Prevents attackers from discovering valid email addresses

### Rate Limiting
- Request endpoint: 3 attempts per hour
- Confirm endpoint: 5 attempts per hour
- Prevents brute force attacks

## Email Template

The password reset email is sent in Persian with the following content:

```
بازیابی رمز عبور

سلام،

درخواست بازیابی رمز عبور برای حساب کاربری شما دریافت شد.

برای تنظیم رمز عبور جدید، روی لینک زیر کلیک کنید:
[Reset URL]

این لینک تنها برای ۱ ساعت معتبر است.

اگر شما این درخواست را ارسال نکرده‌اید، این ایمیل را نادیده بگیرید. رمز عبور شما تغییر نخواهد کرد.

با تشکر،
تیم پاساژ
```

## User Flow

1. **User requests password reset**
   - Enters email address
   - System generates secure token
   - Email sent with reset link (if email exists)
   - User sees success message

2. **User receives email**
   - Clicks reset link
   - Redirected to password reset form
   - Token included in URL query parameter

3. **User submits new password**
   - Enters new password
   - System validates token
   - Password updated and token invalidated
   - User can now login with new password

## Database Schema

The User schema includes an optional `passwordReset` field:

```typescript
passwordReset?: {
  token?: string;      // SHA-256 hash of reset token
  expiresAt?: Date;    // Expiration timestamp (1 hour from generation)
}
```

## Testing

Comprehensive test coverage includes:

### Unit Tests (`auth.service.spec.ts`)
- Token generation and storage
- Email sending
- Token expiration validation
- Password hashing
- Token invalidation

### Controller Tests (`auth.controller.spec.ts`)
- Endpoint request/response handling
- Rate limiting
- Error handling

### Integration Tests (`password-reset.integration.spec.ts`)
- Complete password reset flow
- Token expiration enforcement
- Token reuse prevention
- 1-hour expiration requirement validation

## Requirements Validation

### Requirement 19.5
✅ **THE Pasaj_Platform SHALL provide password reset functionality via email verification**

Implementation:
- Request endpoint generates token and sends email
- Confirm endpoint validates token and updates password
- Email contains verification link with token

### Requirement 19.6
✅ **THE Pasaj_Platform SHALL expire password reset tokens after 1 hour**

Implementation:
- Token expiration set to exactly 1 hour from generation
- Database query filters out expired tokens
- Integration test validates 1-hour expiration

## Future Enhancements

- [ ] Integrate with actual email service (SendGrid, AWS SES, or Iranian provider)
- [ ] Add SMS-based password reset option
- [ ] Track password reset attempts in analytics
- [ ] Add password history to prevent reuse
- [ ] Implement account lockout after multiple failed attempts
