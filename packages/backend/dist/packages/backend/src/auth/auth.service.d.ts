import { Model } from 'mongoose';
import { User, UserDocument } from '../schemas/user.schema';
import { RegisterDto } from './dto/register.dto';
import { EmailService } from './email.service';
import { JwtTokenService, AuthTokens } from './jwt.service';
import { SessionService } from './session.service';
import { StorefrontsService } from '../storefronts/storefronts.service';
export interface LoginResult extends AuthTokens {
    sessionId: string;
}
export declare class AuthService {
    private userModel;
    private emailService;
    private jwtTokenService;
    private sessionService;
    private storefrontsService;
    private readonly logger;
    private readonly BCRYPT_COST_FACTOR;
    constructor(userModel: Model<UserDocument>, emailService: EmailService, jwtTokenService: JwtTokenService, sessionService: SessionService, storefrontsService: StorefrontsService);
    register(registerDto: RegisterDto): Promise<User>;
    validatePassword(plainPassword: string, hashedPassword: string): Promise<boolean>;
    validateUser(email: string, password: string): Promise<UserDocument | null>;
    login(user: UserDocument, ipAddress: string, userAgent: string): Promise<LoginResult>;
    refreshToken(refreshToken: string): Promise<{
        accessToken: string;
    }>;
    logout(sessionId: string): Promise<void>;
    logoutAllSessions(userId: string): Promise<number>;
    requestPasswordReset(email: string): Promise<void>;
    updateNotificationPreferences(userId: string, prefs: {
        email?: boolean;
        push?: boolean;
        sms?: boolean;
    }): Promise<{
        email: boolean;
        push: boolean;
        sms: boolean;
    }>;
    getNotificationPreferences(userId: string): Promise<{
        email: boolean;
        push: boolean;
        sms: boolean;
    }>;
    confirmPasswordReset(token: string, newPassword: string): Promise<void>;
}
//# sourceMappingURL=auth.service.d.ts.map