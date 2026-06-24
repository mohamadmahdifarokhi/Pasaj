import { Injectable, Logger } from '@nestjs/common';
import { RedisService, REDIS_KEY_PATTERNS, REDIS_TTL } from '../redis/redis.service';
import * as crypto from 'crypto';

export interface SessionData {
  userId: string;
  email: string;
  username: string;
  ipAddress: string;
  userAgent: string;
  createdAt: Date;
  lastActivityAt: Date;
}

@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);

  constructor(private readonly redisService: RedisService) {}

  /**
   * Generate a secure session ID
   */
  generateSessionId(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Create a new session in Redis with 7-day TTL
   * Requirement: 19.7 - Session management with 7 day expiration
   */
  async createSession(
    userId: string,
    email: string,
    username: string,
    ipAddress: string,
    userAgent: string,
  ): Promise<string> {
    const sessionId = this.generateSessionId();
    const sessionData: SessionData = {
      userId,
      email,
      username,
      ipAddress,
      userAgent,
      createdAt: new Date(),
      lastActivityAt: new Date(),
    };

    const key = REDIS_KEY_PATTERNS.SESSION(sessionId);
    await this.redisService.setJson(key, sessionData, REDIS_TTL.SESSION);

    this.logger.log(`Session created for user ${userId}: ${sessionId}`);

    return sessionId;
  }

  /**
   * Get session data from Redis
   */
  async getSession(sessionId: string): Promise<SessionData | null> {
    const key = REDIS_KEY_PATTERNS.SESSION(sessionId);
    const sessionData = await this.redisService.getJson<SessionData>(key);

    if (!sessionData) {
      return null;
    }

    return sessionData;
  }

  /**
   * Refresh session TTL on activity
   * Requirement: 19.7 - Session refresh on activity
   */
  async refreshSession(sessionId: string): Promise<boolean> {
    const sessionData = await this.getSession(sessionId);

    if (!sessionData) {
      return false;
    }

    // Update last activity timestamp
    sessionData.lastActivityAt = new Date();

    const key = REDIS_KEY_PATTERNS.SESSION(sessionId);
    await this.redisService.setJson(key, sessionData, REDIS_TTL.SESSION);

    this.logger.debug(`Session refreshed: ${sessionId}`);

    return true;
  }

  /**
   * Delete session from Redis (logout)
   * Requirement: 19.7 - Logout with session cleanup
   */
  async deleteSession(sessionId: string): Promise<void> {
    const key = REDIS_KEY_PATTERNS.SESSION(sessionId);
    await this.redisService.del(key);

    this.logger.log(`Session deleted: ${sessionId}`);
  }

  /**
   * Delete all sessions for a user
   */
  async deleteAllUserSessions(userId: string): Promise<number> {
    const pattern = REDIS_KEY_PATTERNS.SESSION('*');
    const keys = await this.redisService.keys(pattern);

    let deletedCount = 0;

    for (const key of keys) {
      const sessionData = await this.redisService.getJson<SessionData>(key);
      if (sessionData && sessionData.userId === userId) {
        await this.redisService.del(key);
        deletedCount++;
      }
    }

    this.logger.log(`Deleted ${deletedCount} sessions for user ${userId}`);

    return deletedCount;
  }

  /**
   * Get all active sessions for a user
   */
  async getUserSessions(userId: string): Promise<SessionData[]> {
    const pattern = REDIS_KEY_PATTERNS.SESSION('*');
    const keys = await this.redisService.keys(pattern);

    const sessions: SessionData[] = [];

    for (const key of keys) {
      const sessionData = await this.redisService.getJson<SessionData>(key);
      if (sessionData && sessionData.userId === userId) {
        sessions.push(sessionData);
      }
    }

    return sessions;
  }

  /**
   * Validate session exists and is valid
   */
  async validateSession(sessionId: string): Promise<boolean> {
    const key = REDIS_KEY_PATTERNS.SESSION(sessionId);
    return await this.redisService.exists(key);
  }
}

