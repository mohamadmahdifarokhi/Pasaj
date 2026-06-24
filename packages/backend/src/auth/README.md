# Authentication Module

This module implements JWT-based authentication with the following security features:

## Features

### 1. JWT Token Authentication
- **Access Token**: Short-lived (15 minutes) for API requests
- **Refresh Token**: Long-lived (7 days) for obtaining new access tokens
- Tokens stored in httpOnly cookies for security

### 2. Rate Limiting
- Login endpoint limited to 5 attempts per 15 minutes per IP
- Prevents brute force attacks

### 3. CSRF Protection
- Double-submit cookie pattern
- CSRF token must be sent in `X-CSRF-Token` header for state-changing requests
- Protects against cross-site request forgery attacks

### 4. Password Security
- Bcrypt hashing with cost factor 12
- Passwords never stored in plain text
- Secure password validation

## API Endpoints

### POST /api/auth/register
Register a new user account.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123",
  "phone": "09123456789",
  "instagramHandle": "username"
}
```

**Response:**
```json
{
  "id": "user_id",
  "email": "user@example.com",
  "username": "user",
  "phone": "09123456789",
  "profile": { "displayName": "user" },
  "instagram": { "username": "username", "verified": false },
  "subscription": { "plan": "free", "status": "active" }
}
```

### POST /api/auth/login
Login with email and password.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123"
}
```

**Response:**
```json
{
  "user": {
    "id": "user_id",
    "email": "user@example.com",
    "username": "user",
    "profile": { "displayName": "user" },
    "subscription": { "plan": "free", "status": "active" }
  },
  "csrfToken": "csrf_token_value"
}
```

**Cookies Set:**
- `access_token`: httpOnly, secure (production), sameSite=strict, 15min expiry
- `refresh_token`: httpOnly, secure (production), sameSite=strict, 7 days expiry
- `csrf_token`: readable by client, secure (production), sameSite=strict, 7 days expiry

### POST /api/auth/logout
Logout and clear authentication cookies.

**Headers Required:**
- `X-CSRF-Token`: CSRF token from login response

**Response:**
```json
{
  "message": "خروج با موفقیت انجام شد"
}
```

### POST /api/auth/refresh
Refresh access token using refresh token.

**Cookies Required:**
- `refresh_token`: Valid refresh token

**Response:**
```json
{
  "message": "توکن با موفقیت تازه‌سازی شد"
}
```

**Cookies Updated:**
- `access_token`: New access token with 15min expiry

### GET /api/auth/me
Get current user profile.

**Headers Required:**
- Cookie with valid `access_token` OR
- `Authorization: Bearer <access_token>`

**Response:**
```json
{
  "id": "user_id",
  "email": "user@example.com",
  "username": "user",
  "phone": "09123456789",
  "profile": { "displayName": "user" },
  "instagram": { "username": "username", "verified": false },
  "subscription": { "plan": "free", "status": "active" },
  "settings": {
    "language": "fa",
    "timezone": "Asia/Tehran",
    "notifications": { "email": true, "push": true, "sms": false }
  },
  "lastLoginAt": "2024-01-01T00:00:00.000Z",
  "createdAt": "2024-01-01T00:00:00.000Z"
}
```

## Usage in Frontend

### Login Flow
```typescript
// 1. Login
const response = await fetch('/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  credentials: 'include', // Important: include cookies
  body: JSON.stringify({ email, password })
});

const { user, csrfToken } = await response.json();

// 2. Store CSRF token for subsequent requests
localStorage.setItem('csrfToken', csrfToken);

// 3. Make authenticated requests
const result = await fetch('/api/some-endpoint', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-CSRF-Token': localStorage.getItem('csrfToken')
  },
  credentials: 'include',
  body: JSON.stringify(data)
});
```

### Token Refresh
```typescript
// Automatically refresh token when access token expires
async function refreshToken() {
  const response = await fetch('/api/auth/refresh', {
    method: 'POST',
    credentials: 'include'
  });
  
  if (!response.ok) {
    // Refresh token expired, redirect to login
    window.location.href = '/login';
  }
}

// Call this when you get a 401 Unauthorized response
```

### Logout
```typescript
await fetch('/api/auth/logout', {
  method: 'POST',
  headers: {
    'X-CSRF-Token': localStorage.getItem('csrfToken')
  },
  credentials: 'include'
});

localStorage.removeItem('csrfToken');
```

## Security Considerations

### httpOnly Cookies
- Access and refresh tokens are stored in httpOnly cookies
- JavaScript cannot access these cookies
- Protects against XSS attacks

### CSRF Protection
- CSRF token must be included in `X-CSRF-Token` header
- Token is stored in a readable cookie
- Double-submit pattern validates both cookie and header match

### Rate Limiting
- Login endpoint limited to 5 attempts per 15 minutes
- Prevents brute force password attacks
- Uses IP address for rate limiting

### Token Expiry
- Access tokens expire after 15 minutes
- Refresh tokens expire after 7 days
- Short-lived access tokens limit exposure if compromised

### Password Hashing
- Bcrypt with cost factor 12
- Computationally expensive to crack
- Salted automatically by bcrypt

## Environment Variables

Required environment variables:

```env
JWT_ACCESS_SECRET=your-access-secret-key-change-in-production
JWT_REFRESH_SECRET=your-refresh-secret-key-change-in-production
FRONTEND_URL=http://localhost:3000
NODE_ENV=development
```

**Important**: Change the JWT secrets in production to strong, random values.

## Testing

Run auth tests:
```bash
pnpm test -- auth/
```

Run specific test file:
```bash
pnpm test -- auth.controller.spec.ts
pnpm test -- jwt.service.spec.ts
pnpm test -- auth.service.spec.ts
```

## Architecture

### Components

1. **AuthService**: Core authentication logic (register, login, validate)
2. **JwtTokenService**: JWT token generation and verification
3. **JwtStrategy**: Passport strategy for JWT authentication
4. **LocalStrategy**: Passport strategy for email/password authentication
5. **JwtAuthGuard**: Guard for protecting routes with JWT
6. **LocalAuthGuard**: Guard for login endpoint
7. **CsrfGuard**: Guard for CSRF protection

### Flow Diagram

```
┌─────────┐     ┌──────────────┐     ┌─────────────┐
│ Client  │────▶│ POST /login  │────▶│ LocalGuard  │
└─────────┘     └──────────────┘     └─────────────┘
                       │                     │
                       │                     ▼
                       │            ┌─────────────────┐
                       │            │ LocalStrategy   │
                       │            │ (validate user) │
                       │            └─────────────────┘
                       │                     │
                       ▼                     ▼
                ┌──────────────┐     ┌─────────────┐
                │ AuthService  │◀────│ User Valid? │
                │ .login()     │     └─────────────┘
                └──────────────┘
                       │
                       ▼
                ┌──────────────────┐
                │ JwtTokenService  │
                │ .generateTokens()│
                └──────────────────┘
                       │
                       ▼
                ┌──────────────────┐
                │ Set httpOnly     │
                │ cookies + CSRF   │
                └──────────────────┘
```

## Requirements Validated

This implementation validates the following requirements:

- **Requirement 19.1**: Email and password authentication
- **Requirement 19.3**: Password hashing with bcrypt cost factor 12
- **Requirement 19.7**: Session management with 7 day expiration
- **Requirement 19.8**: Authentication attempt logging
- **Requirement 19.4**: Account lockout after 5 failed attempts (15 minutes)

## Future Enhancements

- [ ] Two-factor authentication (SMS/TOTP)
- [ ] OAuth integration (Instagram, Google)
- [ ] Password reset functionality
- [ ] Email verification
- [ ] Remember me functionality
- [ ] Device management (view/revoke sessions)
