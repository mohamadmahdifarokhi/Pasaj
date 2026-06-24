"use strict";
var InstagramOAuthStrategy_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.InstagramOAuthStrategy = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const passport_1 = require("@nestjs/passport");
const config_1 = require("@nestjs/config");
const passport_facebook_1 = require("passport-facebook");
let InstagramOAuthStrategy = InstagramOAuthStrategy_1 = class InstagramOAuthStrategy extends (0, passport_1.PassportStrategy)(passport_facebook_1.Strategy, 'instagram') {
    logger = new common_1.Logger(InstagramOAuthStrategy_1.name);
    constructor(configService) {
        const clientID = configService.get('INSTAGRAM_CLIENT_ID') || 'dummy-client-id';
        const clientSecret = configService.get('INSTAGRAM_CLIENT_SECRET') || 'dummy-client-secret';
        super({
            clientID,
            clientSecret,
            callbackURL: configService.get('INSTAGRAM_CALLBACK_URL') || 'http://localhost:3000/auth/instagram/callback',
            scope: ['instagram_basic', 'instagram_manage_insights'],
            profileFields: ['id', 'displayName', 'username'],
            passReqToCallback: true,
        });
        if (clientID === 'dummy-client-id') {
            this.logger.warn('Instagram OAuth is not configured. Set INSTAGRAM_CLIENT_ID and INSTAGRAM_CLIENT_SECRET in .env');
        }
    }
    async validate(_req, accessToken, refreshToken, profile) {
        this.logger.log(`Instagram OAuth validation for profile: ${profile.id}`);
        const instagramUsername = profile.username || profile.displayName;
        return {
            instagramId: profile.id,
            instagramUsername,
            accessToken,
            refreshToken,
            profile,
        };
    }
};
exports.InstagramOAuthStrategy = InstagramOAuthStrategy;
exports.InstagramOAuthStrategy = InstagramOAuthStrategy = InstagramOAuthStrategy_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService])
], InstagramOAuthStrategy);
//# sourceMappingURL=instagram-oauth.strategy.js.map