import { ConfigService } from '@nestjs/config';
import { Strategy, Profile } from 'passport-facebook';
declare const InstagramOAuthStrategy_base: new (...args: any[]) => Strategy;
export declare class InstagramOAuthStrategy extends InstagramOAuthStrategy_base {
    private readonly logger;
    constructor(configService: ConfigService);
    validate(_req: any, accessToken: string, refreshToken: string, profile: Profile): Promise<any>;
}
export {};
//# sourceMappingURL=instagram-oauth.strategy.d.ts.map