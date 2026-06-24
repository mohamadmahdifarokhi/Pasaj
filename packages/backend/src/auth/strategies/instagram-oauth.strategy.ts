import { Injectable, Logger } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { Strategy, Profile } from 'passport-facebook';

/**
 * Instagram OAuth Strategy
 *
 * Instagram uses Facebook's OAuth system. This strategy handles the OAuth flow
 * for Instagram account verification.
 *
 * Requirements: 2.2, 2.3
 * - Redirect to Instagram OAuth provider for authentication
 * - Handle OAuth callback and extract user profile
 */
@Injectable()
export class InstagramOAuthStrategy extends PassportStrategy(Strategy, 'instagram') {
  private readonly logger = new Logger(InstagramOAuthStrategy.name);

  constructor(configService: ConfigService) {
    const clientID = configService.get<string>('INSTAGRAM_CLIENT_ID') || 'dummy-client-id';
    const clientSecret = configService.get<string>('INSTAGRAM_CLIENT_SECRET') || 'dummy-client-secret';

    super({
      clientID,
      clientSecret,
      callbackURL: configService.get<string>('INSTAGRAM_CALLBACK_URL') || 'http://localhost:3000/auth/instagram/callback',
      scope: ['instagram_basic', 'instagram_manage_insights'],
      profileFields: ['id', 'displayName', 'username'],
      passReqToCallback: true,
    });

    if (clientID === 'dummy-client-id') {
      this.logger.warn('Instagram OAuth is not configured. Set INSTAGRAM_CLIENT_ID and INSTAGRAM_CLIENT_SECRET in .env');
    }
  }

  /**
   * Validate OAuth callback
   *
   * This method is called after successful OAuth authentication.
   * It receives the access token and user profile from Instagram.
   *
   * @param _req - Express request object (contains state for verification request ID)
   * @param accessToken - OAuth access token
   * @param refreshToken - OAuth refresh token
   * @param profile - User profile from Instagram
   * @returns User profile data
   */
  async validate(
    _req: any,
    accessToken: string,
    refreshToken: string,
    profile: Profile,
  ): Promise<any> {
    this.logger.log(`Instagram OAuth validation for profile: ${profile.id}`);

    // Extract Instagram username from profile
    const instagramUsername = profile.username || profile.displayName;

    // Return profile data to be used in the callback handler
    return {
      instagramId: profile.id,
      instagramUsername,
      accessToken,
      refreshToken,
      profile,
    };
  }
}
