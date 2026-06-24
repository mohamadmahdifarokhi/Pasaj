import { Module, MiddlewareConsumer, NestModule, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth.controller';
import { AdminController } from './admin.controller';
import { AdminVerificationController } from './admin-verification.controller';
import { BaleWebhookController } from './bale-webhook.controller';
import { AuthService } from './auth.service';
import { EmailService } from './email.service';
import { JwtTokenService } from './jwt.service';
import { SessionService } from './session.service';
import { VerificationService } from './verification.service';
import { InstagramScraperService } from './instagram-scraper.service';
import { OtpService } from './otp.service';
import { SmsService } from './sms.service';
import { BaleBotService } from './bale-bot.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { LocalStrategy } from './strategies/local.strategy';
import { InstagramOAuthStrategy } from './strategies/instagram-oauth.strategy';
import { SessionMiddleware } from './middleware/session.middleware';
import { User, UserSchema } from '../schemas/user.schema';
import { VerificationRequest, VerificationRequestSchema } from '../schemas/verification-request.schema';
import { RedisModule } from '../redis/redis.module';
import { CDNModule } from '../cdn/cdn.module';
import { StorefrontsModule } from '../storefronts/storefronts.module';
import { EmailModule } from '../email/email.module';
import smsConfig from '../config/sms.config';
import baleConfig from '../config/bale.config';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: VerificationRequest.name, schema: VerificationRequestSchema },
    ]),
    ConfigModule.forFeature(smsConfig),
    ConfigModule.forFeature(baleConfig),
    ConfigModule,
    RedisModule,
    CDNModule,
    EmailModule,
    forwardRef(() => StorefrontsModule),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        secret:
          configService.get<string>('JWT_ACCESS_SECRET') || 'access-secret-key-change-in-production',
        signOptions: { expiresIn: '15m' },
      }),
      inject: [ConfigService],
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 900000, // 15 minutes in milliseconds
        limit: 5, // 5 requests per TTL
      },
    ]),
  ],
  controllers: [
    AuthController,
    AdminController,
    AdminVerificationController,
    BaleWebhookController,
  ],
  providers: [
    AuthService,
    EmailService,
    JwtTokenService,
    SessionService,
    VerificationService,
    InstagramScraperService,
    OtpService,
    SmsService,
    BaleBotService,
    JwtStrategy,
    LocalStrategy,
    InstagramOAuthStrategy,
    SessionMiddleware,
  ],
  exports: [AuthService, JwtTokenService, SessionService, VerificationService],
})
export class AuthModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Apply session middleware to all routes
    consumer.apply(SessionMiddleware).forRoutes('*');
  }
}
