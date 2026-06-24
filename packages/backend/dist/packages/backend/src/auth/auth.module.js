"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const config_1 = require("@nestjs/config");
const jwt_1 = require("@nestjs/jwt");
const passport_1 = require("@nestjs/passport");
const throttler_1 = require("@nestjs/throttler");
const auth_controller_1 = require("./auth.controller");
const admin_controller_1 = require("./admin.controller");
const auth_service_1 = require("./auth.service");
const email_service_1 = require("./email.service");
const jwt_service_1 = require("./jwt.service");
const session_service_1 = require("./session.service");
const verification_service_1 = require("./verification.service");
const instagram_scraper_service_1 = require("./instagram-scraper.service");
const jwt_strategy_1 = require("./strategies/jwt.strategy");
const local_strategy_1 = require("./strategies/local.strategy");
const instagram_oauth_strategy_1 = require("./strategies/instagram-oauth.strategy");
const session_middleware_1 = require("./middleware/session.middleware");
const user_schema_1 = require("../schemas/user.schema");
const verification_request_schema_1 = require("../schemas/verification-request.schema");
const redis_module_1 = require("../redis/redis.module");
const cdn_module_1 = require("../cdn/cdn.module");
const storefronts_module_1 = require("../storefronts/storefronts.module");
const email_module_1 = require("../email/email.module");
let AuthModule = class AuthModule {
    configure(consumer) {
        consumer.apply(session_middleware_1.SessionMiddleware).forRoutes('*');
    }
};
exports.AuthModule = AuthModule;
exports.AuthModule = AuthModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([
                { name: user_schema_1.User.name, schema: user_schema_1.UserSchema },
                { name: verification_request_schema_1.VerificationRequest.name, schema: verification_request_schema_1.VerificationRequestSchema },
            ]),
            config_1.ConfigModule,
            redis_module_1.RedisModule,
            cdn_module_1.CDNModule,
            email_module_1.EmailModule,
            (0, common_1.forwardRef)(() => storefronts_module_1.StorefrontsModule),
            passport_1.PassportModule.register({ defaultStrategy: 'jwt' }),
            jwt_1.JwtModule.registerAsync({
                imports: [config_1.ConfigModule],
                useFactory: async (configService) => ({
                    secret: configService.get('JWT_ACCESS_SECRET') || 'access-secret-key-change-in-production',
                    signOptions: { expiresIn: '15m' },
                }),
                inject: [config_1.ConfigService],
            }),
            throttler_1.ThrottlerModule.forRoot([
                {
                    ttl: 900000,
                    limit: 5,
                },
            ]),
        ],
        controllers: [auth_controller_1.AuthController, admin_controller_1.AdminController],
        providers: [
            auth_service_1.AuthService,
            email_service_1.EmailService,
            jwt_service_1.JwtTokenService,
            session_service_1.SessionService,
            verification_service_1.VerificationService,
            instagram_scraper_service_1.InstagramScraperService,
            jwt_strategy_1.JwtStrategy,
            local_strategy_1.LocalStrategy,
            instagram_oauth_strategy_1.InstagramOAuthStrategy,
            session_middleware_1.SessionMiddleware,
        ],
        exports: [auth_service_1.AuthService, jwt_service_1.JwtTokenService, session_service_1.SessionService, verification_service_1.VerificationService],
    })
], AuthModule);
//# sourceMappingURL=auth.module.js.map