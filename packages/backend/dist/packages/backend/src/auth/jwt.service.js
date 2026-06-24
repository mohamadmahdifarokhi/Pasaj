"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.JwtTokenService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const config_1 = require("@nestjs/config");
let JwtTokenService = class JwtTokenService {
    jwtService;
    configService;
    accessTokenSecret;
    refreshTokenSecret;
    accessTokenExpiry = '15m';
    refreshTokenExpiry = '7d';
    constructor(jwtService, configService) {
        this.jwtService = jwtService;
        this.configService = configService;
        this.accessTokenSecret =
            this.configService.get('JWT_ACCESS_SECRET') || 'access-secret-key-change-in-production';
        this.refreshTokenSecret =
            this.configService.get('JWT_REFRESH_SECRET') || 'refresh-secret-key-change-in-production';
    }
    async generateTokens(userId, email, username) {
        const payload = {
            sub: userId,
            email,
            username,
        };
        const [accessToken, refreshToken] = await Promise.all([
            this.jwtService.signAsync(payload, {
                secret: this.accessTokenSecret,
                expiresIn: this.accessTokenExpiry,
            }),
            this.jwtService.signAsync(payload, {
                secret: this.refreshTokenSecret,
                expiresIn: this.refreshTokenExpiry,
            }),
        ]);
        return {
            accessToken,
            refreshToken,
        };
    }
    async verifyAccessToken(token) {
        try {
            return await this.jwtService.verifyAsync(token, {
                secret: this.accessTokenSecret,
            });
        }
        catch (error) {
            throw new common_1.UnauthorizedException('توکن نامعتبر یا منقضی شده است');
        }
    }
    async verifyRefreshToken(token) {
        try {
            return await this.jwtService.verifyAsync(token, {
                secret: this.refreshTokenSecret,
            });
        }
        catch (error) {
            throw new common_1.UnauthorizedException('توکن تازه‌سازی نامعتبر یا منقضی شده است');
        }
    }
    async refreshAccessToken(refreshToken) {
        const payload = await this.verifyRefreshToken(refreshToken);
        return this.jwtService.signAsync({
            sub: payload.sub,
            email: payload.email,
            username: payload.username,
        }, {
            secret: this.accessTokenSecret,
            expiresIn: this.accessTokenExpiry,
        });
    }
};
exports.JwtTokenService = JwtTokenService;
exports.JwtTokenService = JwtTokenService = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [jwt_1.JwtService,
        config_1.ConfigService])
], JwtTokenService);
//# sourceMappingURL=jwt.service.js.map