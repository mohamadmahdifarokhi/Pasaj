# Verification Uniqueness Constraint

## Overview

This document describes the implementation of **Requirement 2.10**: "THE Verification_System SHALL allow only one verified Store_Account per Instagram handle."

## Implementation

The verification uniqueness constraint is implemented at two levels:

### 1. Database Level - Partial Unique Index

A partial unique index is created on the `users` collection to enforce uniqueness of verified Instagram usernames at the database level.

**Location**: `packages/backend/src/schemas/user.schema.ts`

```typescript
UserSchema.index(
  { 'instagram.username': 1 },
  {
    unique: true,
    sparse: true,
    partialFilterExpression: { 'instagram.verified': true },
    name: 'instagram_username_verified_unique',
  }
);
```

**How it works**:
- The index only applies to documents where `instagram.verified` is `true`
- Multiple users can have the same `instagram.username` if `instagram.verified` is `false`
- Only ONE user can have a specific `instagram.username` with `instagram.verified` set to `true`
- Attempts to create or update a second verified user with the same Instagram username will fail with a duplicate key error

**Benefits**:
- Enforces data integrity at the database level
- Prevents race conditions
- Works even if application logic is bypassed

### 2. Service Level - Application Logic

The `VerificationService` checks for existing verified Instagram usernames before initiating verification.

**Location**: `packages/backend/src/auth/verification.service.ts`

```typescript
async initiateVerification(
  userId: string,
  instagramUsername: string,
  method: VerificationMethod,
): Promise<VerificationRequestDocument> {
  // Check if Instagram username is already verified by another user
  // Requirement 2.10: Only one verified account per Instagram handle
  const existingVerified = await this.userModel
    .findOne({
      'instagram.username': instagramUsername,
      'instagram.verified': true,
      _id: { $ne: new Types.ObjectId(userId) },
    })
    .exec();

  if (existingVerified) {
    throw new ConflictException('این نام کاربری اینستاگرام قبلاً تأیید شده است');
  }
  
  // ... rest of verification logic
}
```

**How it works**:
- Before creating a verification request, the service queries for existing verified users with the same Instagram username
- The query excludes the current user (`_id: { $ne: userId }`), allowing users to re-verify their own Instagram account
- If a verified user is found, a `ConflictException` is thrown with a Persian error message
- This provides immediate feedback to the user without attempting database operations

**Benefits**:
- Provides clear error messages to users
- Prevents unnecessary database operations
- Allows same user to re-initiate verification for their own account

## Behavior

### Allowed Scenarios

1. **Multiple unverified users with same Instagram username**
   - User A: `instagram.username = "shop123"`, `instagram.verified = false`
   - User B: `instagram.username = "shop123"`, `instagram.verified = false`
   - ✅ Both users can exist simultaneously

2. **Unverified user with same username as verified user**
   - User A: `instagram.username = "shop123"`, `instagram.verified = true`
   - User B: `instagram.username = "shop123"`, `instagram.verified = false`
   - ✅ Both users can exist simultaneously

3. **Same user re-verifying their own Instagram account**
   - User A: `instagram.username = "shop123"`, `instagram.verified = true`
   - User A initiates new verification for "shop123"
   - ✅ Allowed (user can re-verify their own account)

### Rejected Scenarios

1. **Two verified users with same Instagram username**
   - User A: `instagram.username = "shop123"`, `instagram.verified = true`
   - User B attempts to verify: `instagram.username = "shop123"`, `instagram.verified = true`
   - ❌ Rejected with error: "این نام کاربری اینستاگرام قبلاً تأیید شده است"

2. **Verifying an unverified user when Instagram username is already verified**
   - User A: `instagram.username = "shop123"`, `instagram.verified = true`
   - User B: `instagram.username = "shop123"`, `instagram.verified = false`
   - User B attempts to verify
   - ❌ Rejected at service layer before database operation

## Testing

### Unit Tests

**Location**: `packages/backend/src/auth/verification-uniqueness-unit.spec.ts`

Tests verify:
- ✅ Service rejects verification if Instagram username is already verified by another user
- ✅ Service allows verification if Instagram username is not yet verified
- ✅ Service allows same user to re-initiate verification for their own Instagram username
- ✅ Service rejects if there is already a pending verification request

### Integration Tests

**Location**: `packages/backend/src/auth/verification-uniqueness.spec.ts`

Tests verify (requires MongoDB):
- Database-level uniqueness constraint enforcement
- Multiple unverified users with same Instagram username
- Prevention of duplicate verified Instagram usernames
- Case sensitivity handling

## Migration

To create the database index, run:

```bash
npm run migrate:init
```

This will create all required indexes including the partial unique index for verified Instagram usernames.

## Error Messages

### Persian (fa)
- "این نام کاربری اینستاگرام قبلاً تأیید شده است" - This Instagram username has already been verified

### English (en)
- "This Instagram username has already been verified"

## Related Requirements

- **Requirement 2.10**: THE Verification_System SHALL allow only one verified Store_Account per Instagram handle
- **Requirement 1.3**: WHEN a Store_Owner submits registration data with an Instagram handle already registered, THE Pasaj_Platform SHALL reject the registration and display an error message

## Notes

- The partial unique index is sparse, meaning it only indexes documents that have the `instagram.username` field
- The index is case-sensitive by default. If case-insensitive uniqueness is required, Instagram usernames should be normalized to lowercase before storage
- The service layer check provides better user experience by catching conflicts early
- The database index provides data integrity guarantees even if application logic is bypassed
