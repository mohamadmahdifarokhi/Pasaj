/**
 * Upload Session Factory
 *
 * Generates test upload session data for chunked upload testing.
 */

export interface UploadSessionFactoryData {
  sessionId: string;
  userId: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  chunkSize: number;
  totalChunks: number;
  completedChunks: number[];
  status: 'initiated' | 'uploading' | 'completing' | 'completed' | 'failed' | 'expired';
  createdAt: Date;
  expiresAt: Date;
  metadata?: {
    title?: string;
    description?: string;
    tags?: string[];
  };
}

let _uploadCounter = 0;

function nextUploadCounter(): number {
  return ++_uploadCounter;
}

export function resetUploadCounter(): void {
  _uploadCounter = 0;
}

const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB

export const UploadSessionFactory = {
  /**
   * Build a single upload session data object with optional overrides.
   */
  build(overrides: Partial<UploadSessionFactoryData> = {}): UploadSessionFactoryData {
    const n = nextUploadCounter();
    const now = new Date();
    const fileSize = overrides.fileSize ?? 25 * 1024 * 1024; // 25MB default
    const chunkSize = overrides.chunkSize ?? CHUNK_SIZE;
    const totalChunks = Math.ceil(fileSize / chunkSize);

    return {
      sessionId: `upload_session_${n}_${Date.now()}`,
      userId: `user_${n}`,
      fileName: `video_${n}.mp4`,
      fileSize,
      mimeType: 'video/mp4',
      chunkSize,
      totalChunks,
      completedChunks: [],
      status: 'initiated',
      createdAt: now,
      expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000), // 24h TTL
      ...overrides,
    };
  },

  /**
   * Build multiple upload session data objects.
   */
  buildMany(count: number, overrides: Partial<UploadSessionFactoryData> = {}): UploadSessionFactoryData[] {
    return Array.from({ length: count }, () => UploadSessionFactory.build(overrides));
  },

  /**
   * Build a partially completed upload session.
   */
  buildPartial(completionPercent: number = 50, overrides: Partial<UploadSessionFactoryData> = {}): UploadSessionFactoryData {
    const session = UploadSessionFactory.build(overrides);
    const completedCount = Math.floor(session.totalChunks * (completionPercent / 100));
    session.completedChunks = Array.from({ length: completedCount }, (_, i) => i);
    session.status = 'uploading';
    return session;
  },

  /**
   * Build a completed upload session.
   */
  buildCompleted(overrides: Partial<UploadSessionFactoryData> = {}): UploadSessionFactoryData {
    const session = UploadSessionFactory.build(overrides);
    session.completedChunks = Array.from({ length: session.totalChunks }, (_, i) => i);
    session.status = 'completed';
    return session;
  },

  /**
   * Build an expired upload session.
   */
  buildExpired(overrides: Partial<UploadSessionFactoryData> = {}): UploadSessionFactoryData {
    const now = new Date();
    return UploadSessionFactory.build({
      ...overrides,
      status: 'expired',
      createdAt: new Date(now.getTime() - 48 * 60 * 60 * 1000),
      expiresAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
    });
  },

  /**
   * Build an image upload session.
   */
  buildImage(overrides: Partial<UploadSessionFactoryData> = {}): UploadSessionFactoryData {
    return UploadSessionFactory.build({
      ...overrides,
      fileName: `image_${nextUploadCounter()}.jpg`,
      fileSize: 3 * 1024 * 1024, // 3MB
      mimeType: 'image/jpeg',
    });
  },
};
