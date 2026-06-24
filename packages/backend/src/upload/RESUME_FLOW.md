# Upload Resume Flow Documentation

## Overview
The upload resume functionality allows clients to recover from network interruptions during chunked file uploads. When a connection is lost, the client can query the server to determine which chunks were successfully uploaded and resume from where it left off.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Client Application                       │
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐         │
│  │ File Reader  │  │ Chunk Manager│  │ Upload Queue │         │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘         │
│         │                  │                  │                  │
│         └──────────────────┴──────────────────┘                  │
│                            │                                     │
└────────────────────────────┼─────────────────────────────────────┘
                             │
                             │ HTTP/HTTPS
                             │
┌────────────────────────────┼─────────────────────────────────────┐
│                            ▼                                     │
│                   Upload Controller                              │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  GET /api/upload/resume/:sessionId                        │  │
│  │  - Authenticate user (JWT)                                │  │
│  │  - Call UploadService.resumeUpload()                      │  │
│  │  - Return session status with missing chunks              │  │
│  └──────────────────────────────────────────────────────────┘  │
│                            │                                     │
│                            ▼                                     │
│                     Upload Service                               │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  resumeUpload(sessionId, userId)                          │  │
│  │  1. Retrieve session from Redis/MongoDB                   │  │
│  │  2. Verify user ownership                                 │  │
│  │  3. Check expiration (24h TTL)                            │  │
│  │  4. Validate session status                               │  │
│  │  5. Calculate missing chunks                              │  │
│  │  6. Calculate progress percentage                         │  │
│  │  7. Return resume information                             │  │
│  └──────────────────────────────────────────────────────────┘  │
│                            │                                     │
│         ┌──────────────────┴──────────────────┐                 │
│         ▼                                      ▼                 │
│  ┌─────────────┐                      ┌──────────────┐          │
│  │   Redis     │                      │   MongoDB    │          │
│  │   Cache     │                      │   Database   │          │
│  │             │                      │              │          │
│  │ - Sessions  │                      │ - Sessions   │          │
│  │ - 24h TTL   │                      │ - Persistent │          │
│  └─────────────┘                      └──────────────┘          │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

## Sequence Diagram

```
Client          Controller       Service         Redis        MongoDB
  │                 │               │              │             │
  │  1. Network     │               │              │             │
  │     Interrupts  │               │              │             │
  │                 │               │              │             │
  │  2. GET /resume │               │              │             │
  ├────────────────>│               │              │             │
  │                 │               │              │             │
  │                 │ 3. resumeUpload()            │             │
  │                 ├──────────────>│              │             │
  │                 │               │              │             │
  │                 │               │ 4. getJson() │             │
  │                 │               ├─────────────>│             │
  │                 │               │              │             │
  │                 │               │ 5. Session   │             │
  │                 │               │<─────────────┤             │
  │                 │               │              │             │
  │                 │               │ 6. If not in Redis         │
  │                 │               ├────────────────────────────>│
  │                 │               │              │             │
  │                 │               │ 7. Session   │             │
  │                 │               │<────────────────────────────┤
  │                 │               │              │             │
  │                 │               │ 8. Verify ownership        │
  │                 │               │ 9. Check expiration        │
  │                 │               │ 10. Calculate missing      │
  │                 │               │              │             │
  │                 │ 11. Resume Info              │             │
  │                 │<──────────────┤              │             │
  │                 │               │              │             │
  │  12. Resume Info│               │              │             │
  │<────────────────┤               │              │             │
  │                 │               │              │             │
  │  13. Upload     │               │              │             │
  │     Missing     │               │              │             │
  │     Chunks      │               │              │             │
  │                 │               │              │             │
```

## Data Flow

### 1. Session Retrieval
```typescript
// Priority: Redis (fast) → MongoDB (fallback)
const session = await getSession(sessionId);
```

### 2. Ownership Verification
```typescript
if (session.userId.toString() !== userId) {
  throw new ForbiddenException('Access denied');
}
```

### 3. Expiration Check
```typescript
const isExpired = session.expiresAt < new Date();
const canResume = !isExpired && 
                  (session.status === 'pending' || 
                   session.status === 'uploading');
```

### 4. Missing Chunks Calculation
```typescript
const allChunks = Array.from({ length: totalChunks }, (_, i) => i);
const missingChunks = allChunks.filter(
  index => !session.uploadedChunks.includes(index)
);
```

### 5. Progress Calculation
```typescript
const progress = Math.round(
  (uploadedChunks.length / totalChunks) * 100
);
```

## Response Structure

### Success Response (200 OK)
```json
{
  "sessionId": "507f1f77bcf86cd799439011",
  "fileName": "video.mp4",
  "fileSize": 52428800,
  "mimeType": "video/mp4",
  "contentType": "video",
  "totalChunks": 10,
  "chunkSize": 5242880,
  "uploadedChunks": [0, 1, 2, 5, 6],
  "missingChunks": [3, 4, 7, 8, 9],
  "status": "uploading",
  "progress": 50,
  "expiresAt": "2024-05-14T22:55:00.000Z",
  "canResume": true,
  "message": "Resume upload by uploading 5 remaining chunk(s)."
}
```

### Error Responses

#### 400 Bad Request - Session Not Found
```json
{
  "statusCode": 400,
  "message": "Upload session not found",
  "error": "Bad Request"
}
```

#### 401 Unauthorized - Missing Token
```json
{
  "statusCode": 401,
  "message": "Unauthorized"
}
```

#### 403 Forbidden - Wrong User
```json
{
  "statusCode": 403,
  "message": "You do not have permission to access this upload session",
  "error": "Forbidden"
}
```

## Session States

```
┌──────────┐
│ pending  │ ← Initial state after initiation
└────┬─────┘
     │
     │ First chunk uploaded
     ▼
┌──────────┐
│uploading │ ← Chunks being uploaded
└────┬─────┘
     │
     ├─────────────┐
     │             │
     │ All chunks  │ Network error / User cancels
     │ uploaded    │
     ▼             ▼
┌──────────┐  ┌──────────┐
│completed │  │cancelled │
└──────────┘  └──────────┘
     │             │
     │             │ Processing error
     │             ▼
     │        ┌──────────┐
     │        │  failed  │
     │        └──────────┘
     │
     │ Content created
     ▼
┌──────────┐
│  ready   │
└──────────┘
```

## Resume Scenarios

### Scenario 1: Partial Upload
```
Initial State:
- Total chunks: 10
- Uploaded: [0, 1, 2, 5, 6]
- Missing: [3, 4, 7, 8, 9]

Resume Action:
1. Client calls GET /resume/:sessionId
2. Server returns missing chunks: [3, 4, 7, 8, 9]
3. Client uploads missing chunks
4. Client calls POST /complete/:sessionId
```

### Scenario 2: No Chunks Uploaded
```
Initial State:
- Total chunks: 10
- Uploaded: []
- Missing: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

Resume Action:
1. Client calls GET /resume/:sessionId
2. Server returns all chunks as missing
3. Client starts upload from chunk 0
```

### Scenario 3: All Chunks Uploaded
```
Initial State:
- Total chunks: 10
- Uploaded: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
- Missing: []

Resume Action:
1. Client calls GET /resume/:sessionId
2. Server returns message: "All chunks uploaded. Ready to complete upload."
3. Client calls POST /complete/:sessionId
```

### Scenario 4: Expired Session
```
Initial State:
- Session expired (> 24 hours old)
- canResume: false

Resume Action:
1. Client calls GET /resume/:sessionId
2. Server returns canResume: false
3. Client must start new upload session
```

## Client Implementation Example

```typescript
class ChunkedUploader {
  private sessionId: string;
  private file: File;
  private chunkSize: number = 5 * 1024 * 1024; // 5MB

  async upload() {
    try {
      // Try to resume existing session
      const existingSessionId = this.getStoredSessionId();
      
      if (existingSessionId) {
        const resumed = await this.tryResume(existingSessionId);
        if (resumed) return;
      }

      // Start new upload
      await this.startNewUpload();
    } catch (error) {
      console.error('Upload failed:', error);
      throw error;
    }
  }

  private async tryResume(sessionId: string): Promise<boolean> {
    try {
      // Get resume information
      const response = await fetch(`/api/upload/resume/${sessionId}`, {
        headers: {
          'Authorization': `Bearer ${this.getToken()}`
        }
      });

      if (!response.ok) {
        return false;
      }

      const resumeInfo = await response.json();

      // Check if can resume
      if (!resumeInfo.canResume) {
        console.log('Cannot resume:', resumeInfo.message);
        return false;
      }

      console.log(`Resuming upload: ${resumeInfo.progress}% complete`);
      console.log(`Missing chunks: ${resumeInfo.missingChunks.length}`);

      // Upload missing chunks
      for (const chunkIndex of resumeInfo.missingChunks) {
        await this.uploadChunk(sessionId, chunkIndex);
        this.updateProgress(
          resumeInfo.uploadedChunks.length + 1,
          resumeInfo.totalChunks
        );
      }

      // Complete upload
      await this.completeUpload(sessionId);
      return true;

    } catch (error) {
      console.error('Resume failed:', error);
      return false;
    }
  }

  private async startNewUpload() {
    // Initiate new session
    const response = await fetch('/api/upload/initiate', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.getToken()}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        fileName: this.file.name,
        fileSize: this.file.size,
        mimeType: this.file.type,
        contentType: this.getContentType(),
        chunkSize: this.chunkSize
      })
    });

    const { sessionId, totalChunks } = await response.json();
    this.sessionId = sessionId;
    this.storeSessionId(sessionId);

    // Upload all chunks
    for (let i = 0; i < totalChunks; i++) {
      await this.uploadChunk(sessionId, i);
      this.updateProgress(i + 1, totalChunks);
    }

    // Complete upload
    await this.completeUpload(sessionId);
  }

  private async uploadChunk(sessionId: string, chunkIndex: number) {
    const start = chunkIndex * this.chunkSize;
    const end = Math.min(start + this.chunkSize, this.file.size);
    const chunk = this.file.slice(start, end);

    const formData = new FormData();
    formData.append('chunk', chunk);

    const response = await fetch(
      `/api/upload/chunk/${sessionId}/${chunkIndex}`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.getToken()}`
        },
        body: formData
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to upload chunk ${chunkIndex}`);
    }
  }

  private async completeUpload(sessionId: string) {
    const response = await fetch(`/api/upload/complete/${sessionId}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.getToken()}`
      }
    });

    if (!response.ok) {
      throw new Error('Failed to complete upload');
    }

    const result = await response.json();
    console.log('Upload completed:', result.contentId);
    this.clearStoredSessionId();
  }

  private getStoredSessionId(): string | null {
    return localStorage.getItem(`upload_session_${this.file.name}`);
  }

  private storeSessionId(sessionId: string) {
    localStorage.setItem(`upload_session_${this.file.name}`, sessionId);
  }

  private clearStoredSessionId() {
    localStorage.removeItem(`upload_session_${this.file.name}`);
  }

  private getToken(): string {
    return localStorage.getItem('auth_token') || '';
  }

  private getContentType(): 'video' | 'image' {
    return this.file.type.startsWith('video/') ? 'video' : 'image';
  }

  private updateProgress(uploaded: number, total: number) {
    const progress = Math.round((uploaded / total) * 100);
    console.log(`Upload progress: ${progress}%`);
    // Update UI progress bar
  }
}

// Usage
const uploader = new ChunkedUploader();
uploader.file = selectedFile;
await uploader.upload();
```

## Performance Considerations

### Redis Caching
- Session data cached in Redis for fast retrieval
- 24-hour TTL matches session expiration
- Reduces database load for frequent resume requests

### Efficient Chunk Tracking
- Missing chunks calculated algorithmically
- No need to check file system for each chunk
- O(n) complexity where n = total chunks

### Minimal Network Overhead
- Single HTTP request to get resume information
- Client only uploads missing chunks
- No redundant data transfer

## Security Considerations

### Authentication
- JWT token required for all resume requests
- Token validated on every request

### Authorization
- User ownership verified before returning session data
- Prevents unauthorized access to other users' uploads

### Session Expiration
- 24-hour TTL prevents indefinite session storage
- Expired sessions cannot be resumed
- Automatic cleanup of old sessions

### Data Validation
- Session ID format validated
- User ID format validated
- All inputs sanitized

## Monitoring and Logging

### Key Metrics
- Resume request count
- Resume success rate
- Average chunks missing per resume
- Session expiration rate

### Log Events
```typescript
// Resume request
logger.log(`Resuming upload for session ${sessionId} by user ${userId}`);

// Resume info
logger.log(
  `Resume info for session ${sessionId}: ` +
  `${uploadedChunks.length}/${totalChunks} chunks uploaded, ` +
  `${missingChunks.length} missing, canResume: ${canResume}`
);
```

## Error Handling

### Client-Side
```typescript
try {
  const resumeInfo = await resumeUpload(sessionId);
  
  if (!resumeInfo.canResume) {
    // Start new upload
    await startNewUpload();
  } else {
    // Resume existing upload
    await uploadMissingChunks(resumeInfo.missingChunks);
  }
} catch (error) {
  if (error.status === 403) {
    // Unauthorized - redirect to login
    redirectToLogin();
  } else if (error.status === 400) {
    // Session not found - start new upload
    await startNewUpload();
  } else {
    // Other error - show error message
    showError(error.message);
  }
}
```

### Server-Side
```typescript
try {
  const session = await getSession(sessionId);
  
  if (!session) {
    throw new BadRequestException('Upload session not found');
  }
  
  if (session.userId.toString() !== userId) {
    throw new ForbiddenException('Access denied');
  }
  
  // Process resume request
  return resumeInfo;
  
} catch (error) {
  logger.error(`Resume failed: ${error.message}`);
  throw error;
}
```

## Future Enhancements

1. **Parallel Chunk Upload**: Allow uploading multiple missing chunks simultaneously
2. **Chunk Verification**: Verify chunk integrity using checksums
3. **Bandwidth Optimization**: Compress chunks before upload
4. **Progress Webhooks**: Notify client of upload progress via webhooks
5. **Auto-Resume**: Automatically resume on network reconnection
6. **Resume Analytics**: Track resume patterns and optimize chunk sizes

## Related Documentation

- [Upload Service Implementation](./upload.service.ts)
- [Upload Controller API](./upload.controller.ts)
- [Upload Session Schema](../schemas/upload-session.schema.ts)
- [Task 4.1: Chunked Upload Initialization](../../TASK_4.1_IMPLEMENTATION_SUMMARY.md)
- [Task 4.2: Chunk Upload Handler](../../TASK_4.2_IMPLEMENTATION_SUMMARY.md)
- [Task 4.4: Upload Completion](../../TASK_4.4_IMPLEMENTATION_SUMMARY.md)
