import { RedisService } from '../redis/redis.service';
export interface SessionData {
    userId: string;
    email: string;
    username: string;
    ipAddress: string;
    userAgent: string;
    createdAt: Date;
    lastActivityAt: Date;
}
export declare class SessionService {
    private readonly redisService;
    private readonly logger;
    constructor(redisService: RedisService);
    generateSessionId(): string;
    createSession(userId: string, email: string, username: string, ipAddress: string, userAgent: string): Promise<string>;
    getSession(sessionId: string): Promise<SessionData | null>;
    refreshSession(sessionId: string): Promise<boolean>;
    deleteSession(sessionId: string): Promise<void>;
    deleteAllUserSessions(userId: string): Promise<number>;
    getUserSessions(userId: string): Promise<SessionData[]>;
    validateSession(sessionId: string): Promise<boolean>;
}
//# sourceMappingURL=session.service.d.ts.map