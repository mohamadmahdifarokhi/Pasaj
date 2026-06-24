# Screenshot Upload Verification System

## Overview

This document describes the screenshot upload verification system implemented for Instagram account verification (Requirement 2.8).

## Features

### 1. Screenshot Upload Endpoint

**Endpoint:** `POST /auth/verification/screenshot`

**Authentication:** Requires JWT authentication and CSRF token

**Request:**
- Method: POST
- Content-Type: multipart/form-data
- Body:
  - `screenshot`: Image file (JPEG, PNG, or WebP)
  - `requestId`: Verification request ID

**Validation:**
- File type: Only JPEG, PNG, and WebP images allowed
- File size: Maximum 10MB
- Request ownership: User must own the verification request
- Request method: Must be a screenshot verification request
- Request expiry: Request must not be expired

**Response:**
```json
{
  "success": true,
  "message": "اسکرین‌شات با موفقیت آپلود شد و در صف بررسی قرار گرفت. نتیجه بررسی ظرف 24 ساعت اعلام خواهد شد",
  "verificationRequest": {
    "id": "507f1f77bcf86cd799439011",
    "instagramUsername": "testuser",
    "method": "screenshot",
    "status": "in_progress",
    "screenshotUrl": "https://cdn.example.com/verification-screenshot.jpg",
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### 2. CDN Storage

Screenshots are stored in the CDN with the following configuration:

- **Privacy:** Private (not publicly accessible)
- **Metadata:** Includes request ID, user ID, Instagram username, and upload timestamp
- **Naming:** `verification-{requestId}-{timestamp}-{originalFileName}`

### 3. Manual Review Queue

Screenshots are queued for manual review using BullMQ:

- **Queue Name:** `verification-review`
- **SLA:** 24 hours
- **Retry Policy:** Up to 3 attempts with exponential backoff
- **Job Data:**
  - `requestId`: Verification request ID
  - `userId`: User ID
  - `instagramUsername`: Instagram username
  - `screenshotUrl`: CDN URL of the screenshot
  - `submittedAt`: Submission timestamp

### 4. Admin Review Interface

#### List Pending Verifications

**Endpoint:** `GET /admin/verification/pending`

**Query Parameters:**
- `status`: Filter by status (default: 'in_progress')
- `method`: Filter by method (default: 'screenshot')
- `limit`: Number of results (default: 50)
- `skip`: Number of results to skip (default: 0)

**Response:**
```json
{
  "requests": [
    {
      "id": "507f1f77bcf86cd799439011",
      "userId": {
        "email": "user@example.com",
        "username": "testuser",
        "profile": {
          "displayName": "Test User"
        }
      },
      "instagramUsername": "testuser",
      "method": "screenshot",
      "status": "in_progress",
      "screenshotUrl": "https://cdn.example.com/verification-screenshot.jpg",
      "attempts": [...],
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-01T00:00:00.000Z",
      "hoursSinceSubmission": 2.5
    }
  ],
  "total": 10,
  "limit": 50,
  "skip": 0
}
```

#### Get Verification Request Details

**Endpoint:** `GET /admin/verification/:requestId`

**Response:**
```json
{
  "id": "507f1f77bcf86cd799439011",
  "userId": {
    "email": "user@example.com",
    "username": "testuser",
    "phone": "+989123456789",
    "profile": {...},
    "instagram": {...}
  },
  "instagramUsername": "testuser",
  "method": "screenshot",
  "status": "in_progress",
  "screenshotUrl": "https://cdn.example.com/verification-screenshot.jpg",
  "attempts": [...],
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z",
  "hoursSinceSubmission": 2.5
}
```

#### Review Verification Request

**Endpoint:** `POST /admin/verification/:requestId/review`

**Request Body:**
```json
{
  "approved": true,
  "notes": "Screenshot verified successfully"
}
```

**Response:**
```json
{
  "success": true,
  "message": "درخواست تأیید با موفقیت تأیید شد",
  "approved": true
}
```

#### Get Verification Statistics

**Endpoint:** `GET /admin/verification/stats/overview`

**Response:**
```json
{
  "pending": 10,
  "approachingSLA": 2,
  "exceedingSLA": 0,
  "completedLast24h": 15,
  "slaCompliance": 100
}
```

## Implementation Details

### Service Layer

The `VerificationService` provides the following methods:

1. **uploadVerificationScreenshot(requestId, screenshot, fileName, mimeType)**
   - Validates the request and file
   - Uploads screenshot to CDN
   - Updates verification request status to IN_PROGRESS
   - Queues for manual review

2. **manualReview(requestId, approved, reviewNotes)**
   - Approves or rejects verification based on admin decision
   - Updates verification request status
   - Marks user's Instagram account as verified (if approved)

### Queue Processor

The `VerificationReviewProcessor` handles the manual review queue:

- Logs review requests
- Tracks SLA compliance
- Sends alerts when approaching SLA deadline (20 hours)
- In production, would send notifications to admin reviewers

### Database Schema

The `VerificationRequest` schema includes:

- `screenshotUrl`: CDN URL of the uploaded screenshot
- `status`: Current status (pending, in_progress, completed, failed)
- `attempts`: Array of verification attempts with timestamps and notes

## Usage Example

### Client-Side (Frontend)

```typescript
// 1. Initiate screenshot verification
const response = await fetch('/auth/verification/request', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-CSRF-Token': csrfToken,
  },
  body: JSON.stringify({
    instagramUsername: 'testuser',
    method: 'screenshot',
  }),
});

const { id: requestId } = await response.json();

// 2. Upload screenshot
const formData = new FormData();
formData.append('screenshot', screenshotFile);
formData.append('requestId', requestId);

const uploadResponse = await fetch('/auth/verification/screenshot', {
  method: 'POST',
  headers: {
    'X-CSRF-Token': csrfToken,
  },
  body: formData,
});

const result = await uploadResponse.json();
console.log(result.message); // "اسکرین‌شات با موفقیت آپلود شد..."
```

### Admin Review (Backend)

```typescript
// 1. Get pending verifications
const pending = await fetch('/admin/verification/pending');
const { requests } = await pending.json();

// 2. Review a verification
const reviewResponse = await fetch(`/admin/verification/${requestId}/review`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-CSRF-Token': csrfToken,
  },
  body: JSON.stringify({
    approved: true,
    notes: 'Screenshot verified successfully',
  }),
});
```

## Security Considerations

1. **File Validation:** Only image files (JPEG, PNG, WebP) are allowed
2. **File Size Limit:** Maximum 10MB to prevent abuse
3. **Private Storage:** Screenshots are stored as private files in CDN
4. **Authentication:** All endpoints require JWT authentication
5. **CSRF Protection:** All POST endpoints require CSRF token
6. **Ownership Verification:** Users can only upload screenshots for their own verification requests

## SLA Monitoring

The system tracks SLA compliance for the 24-hour review deadline:

- **Approaching SLA:** Alerts when verification is pending for > 20 hours
- **Exceeding SLA:** Tracks verifications that exceed 24 hours
- **Compliance Metrics:** Calculates SLA compliance percentage

## Future Enhancements

1. **Email Notifications:** Send email to user when review is complete
2. **Admin Dashboard:** Build a web interface for admin reviewers
3. **Automated Checks:** Use image recognition to pre-validate screenshots
4. **Priority Queue:** Prioritize verifications based on user tier or urgency
5. **Audit Trail:** Maintain detailed audit log of all review actions
