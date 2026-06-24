import { JwtService as NestJwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
export interface JwtPayload {
    sub: string;
    email: string;
    username: string;
    iat?: number;
    exp?: number;
}
export interface AuthTokens {
    accessToken: string;
    refreshToken: string;
}
export declare class JwtTokenService {
    private readonly jwtService;
    private readonly configService;
    private readonly accessTokenSecret;
    private readonly refreshTokenSecret;
    private readonly accessTokenExpiry;
    private readonly refreshTokenExpiry;
    constructor(jwtService: NestJwtService, configService: ConfigService);
    generateTokens(userId: string, email: string, username: string): Promise<AuthTokens>;
    verifyAccessToken(token: string): Promise<JwtPayload>;
    verifyRefreshToken(token: string): Promise<JwtPayload>;
    refreshAccessToken(refreshToken: string): Promise<string>;
}
//# sourceMappingURL=jwt.service.d.ts.map