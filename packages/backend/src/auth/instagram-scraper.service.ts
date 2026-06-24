import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import * as cheerio from 'cheerio';

/**
 * Instagram Scraper Service for Verification
 *
 * This service provides methods to scrape Instagram profiles to verify
 * ownership by checking for verification codes in:
 * - Stories
 * - Post captions
 * - Bio/profile description
 *
 * Requirements: 2.5, 2.6, 2.7
 */
@Injectable()
export class InstagramScraperService {
  private readonly logger = new Logger(InstagramScraperService.name);
  private readonly VERIFICATION_TIMEOUT = 120000; // 120 seconds (Requirement 2.5, 2.7)
  private readonly USER_AGENT =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

  /**
   * Validate story verification
   * Requirement 2.5: Verify code appears in Instagram story within 120 seconds
   *
   * @param username - Instagram username
   * @param code - Verification code to search for
   * @returns Promise<boolean> - True if code found in story
   */
  async validateStoryVerification(username: string, code: string): Promise<boolean> {
    this.logger.log(`Validating story verification for @${username} with code ${code}`);

    try {
      const startTime = Date.now();

      // Instagram stories are ephemeral and require authentication
      // For MVP, we'll use a public API approach or web scraping
      // In production, this would use Instagram Graph API or authenticated scraping

      // Attempt to fetch user's stories
      const stories = await this.fetchUserStories(username);

      // Check if verification code appears in any story
      for (const story of stories) {
        if (this.containsVerificationCode(story.text, code)) {
          const elapsedTime = Date.now() - startTime;
          this.logger.log(
            `Verification code found in story for @${username} (${elapsedTime}ms)`,
          );
          return true;
        }
      }

      this.logger.log(`Verification code not found in stories for @${username}`);
      return false;
    } catch (error: any) {
      this.logger.error(
        `Error validating story verification for @${username}: ${error.message}`,
        error.stack,
      );
      return false;
    }
  }

  /**
   * Validate post verification
   * Requirement 2.5: Verify code appears in Instagram post caption within 120 seconds
   *
   * @param username - Instagram username
   * @param code - Verification code to search for
   * @returns Promise<boolean> - True if code found in recent post
   */
  async validatePostVerification(username: string, code: string): Promise<boolean> {
    this.logger.log(`Validating post verification for @${username} with code ${code}`);

    try {
      const startTime = Date.now();

      // Fetch recent posts from user's profile
      const posts = await this.fetchRecentPosts(username);

      // Check if verification code appears in any recent post caption
      for (const post of posts) {
        if (this.containsVerificationCode(post.caption, code)) {
          const elapsedTime = Date.now() - startTime;
          this.logger.log(
            `Verification code found in post for @${username} (${elapsedTime}ms)`,
          );
          return true;
        }
      }

      this.logger.log(`Verification code not found in posts for @${username}`);
      return false;
    } catch (error: any) {
      this.logger.error(
        `Error validating post verification for @${username}: ${error.message}`,
        error.stack,
      );
      return false;
    }
  }

  /**
   * Validate bio verification
   * Requirement 2.7: Verify URL appears in Instagram bio within 120 seconds
   *
   * @param username - Instagram username
   * @param verificationUrl - Verification URL to search for
   * @returns Promise<boolean> - True if URL found in bio
   */
  async validateBioVerification(username: string, verificationUrl: string): Promise<boolean> {
    this.logger.log(`Validating bio verification for @${username} with URL ${verificationUrl}`);

    try {
      const startTime = Date.now();

      // Fetch user's profile bio
      const bio = await this.fetchUserBio(username);

      // Check if verification URL appears in bio
      const found = bio.includes(verificationUrl);

      const elapsedTime = Date.now() - startTime;

      if (found) {
        this.logger.log(
          `Verification URL found in bio for @${username} (${elapsedTime}ms)`,
        );
      } else {
        this.logger.log(`Verification URL not found in bio for @${username}`);
      }

      return found;
    } catch (error: any) {
      this.logger.error(
        `Error validating bio verification for @${username}: ${error.message}`,
        error.stack,
      );
      return false;
    }
  }

  /**
   * Fetch user's Instagram stories
   *
   * Note: This is a placeholder implementation. In production, this would:
   * 1. Use Instagram Graph API with proper authentication
   * 2. Or use instagram-private-api with user credentials
   * 3. Or use a third-party service that provides story access
   *
   * @param username - Instagram username
   * @returns Promise<Array<{ text: string }>> - Array of story objects
   */
  private async fetchUserStories(username: string): Promise<Array<{ text: string }>> {
    this.logger.debug(`Fetching stories for @${username}`);

    // For MVP, we'll return empty array as stories require authentication
    // In production, implement one of these approaches:
    // 1. Instagram Graph API (requires user OAuth token)
    // 2. instagram-private-api (requires Instagram credentials)
    // 3. Third-party service (e.g., Apify, RapidAPI)

    // Placeholder: Check if we have Instagram API credentials
    const instagramApiToken = process.env.INSTAGRAM_API_TOKEN;

    if (instagramApiToken) {
      try {
        // Use Instagram Graph API to fetch stories
        const response = await axios.get(
          `https://graph.instagram.com/me/stories`,
          {
            params: {
              access_token: instagramApiToken,
              fields: 'id,media_type,media_url,caption',
            },
            timeout: this.VERIFICATION_TIMEOUT,
          },
        );

        return response.data.data.map((story: any) => ({
          text: story.caption || '',
        }));
      } catch (error: any) {
        this.logger.warn(
          `Failed to fetch stories via Instagram API: ${error.message}`,
        );
      }
    }

    // Fallback: Return empty array
    // In production, this should throw an error or use alternative method
    this.logger.warn(
      `Story verification not fully implemented - requires Instagram API access`,
    );
    return [];
  }

  /**
   * Fetch user's recent Instagram posts
   *
   * This uses web scraping to fetch public posts from Instagram profile
   *
   * @param username - Instagram username
   * @returns Promise<Array<{ caption: string }>> - Array of post objects
   */
  private async fetchRecentPosts(
    username: string,
    limit: number = 12,
  ): Promise<Array<{ caption: string }>> {
    this.logger.debug(`Fetching recent posts for @${username}`);

    try {
      // Fetch Instagram profile page
      const response = await axios.get(`https://www.instagram.com/${username}/`, {
        headers: {
          'User-Agent': this.USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'Accept-Encoding': 'gzip, deflate, br',
          Connection: 'keep-alive',
          'Upgrade-Insecure-Requests': '1',
        },
        timeout: this.VERIFICATION_TIMEOUT,
      });

      // Parse HTML to extract post data
      const $ = cheerio.load(response.data);

      // Instagram embeds data in script tags as JSON
      const scriptTags = $('script[type="application/ld+json"]');
      const posts: Array<{ caption: string }> = [];

      scriptTags.each((_, element) => {
        try {
          const jsonData = JSON.parse($(element).html() || '{}');

          // Extract posts from JSON-LD data
          if (jsonData['@type'] === 'ProfilePage' && jsonData.mainEntity) {
            const mainEntity = jsonData.mainEntity;
            if (mainEntity.interactionStatistic) {
              // This is a simplified extraction - actual structure may vary
              // In production, use more robust parsing
            }
          }
        } catch (parseError) {
          // Ignore parsing errors for individual script tags
        }
      });

      // Alternative: Try to extract from shared data script
      const sharedDataScript = $('script')
        .toArray()
        .find((el) => {
          const html = $(el).html() || '';
          return html.includes('window._sharedData');
        });

      if (sharedDataScript) {
        try {
          const scriptContent = $(sharedDataScript).html() || '';
          const jsonMatch = scriptContent.match(/window\._sharedData = ({.*?});/);

          if (jsonMatch && jsonMatch[1]) {
            const sharedData = JSON.parse(jsonMatch[1]);

            // Navigate to posts in shared data structure
            const entryData = sharedData?.entry_data?.ProfilePage?.[0];
            const userPosts =
              entryData?.graphql?.user?.edge_owner_to_timeline_media?.edges || [];

            for (const edge of userPosts.slice(0, limit)) {
              const node = edge.node;
              const caption =
                node?.edge_media_to_caption?.edges?.[0]?.node?.text || '';

              posts.push({ caption });
            }
          }
        } catch (parseError: any) {
          this.logger.warn(
            `Failed to parse shared data for @${username}: ${parseError.message}`,
          );
        }
      }

      this.logger.debug(`Fetched ${posts.length} posts for @${username}`);
      return posts;
    } catch (error: any) {
      this.logger.error(
        `Error fetching posts for @${username}: ${error.message}`,
        error.stack,
      );

      // If web scraping fails, try alternative approach using Instagram's public API
      return this.fetchPostsViaPublicApi(username, limit);
    }
  }

  /**
   * Fetch posts using Instagram's public API endpoint
   *
   * @param username - Instagram username
   * @param limit - Maximum number of posts to fetch
   * @returns Promise<Array<{ caption: string }>> - Array of post objects
   */
  private async fetchPostsViaPublicApi(
    username: string,
    limit: number = 12,
  ): Promise<Array<{ caption: string }>> {
    try {
      // Instagram's public API endpoint (may require session cookies)
      const response = await axios.get(
        `https://www.instagram.com/api/v1/users/web_profile_info/?username=${username}`,
        {
          headers: {
            'User-Agent': this.USER_AGENT,
            'X-IG-App-ID': '936619743392459', // Public Instagram web app ID
            Accept: '*/*',
            'Accept-Language': 'en-US,en;q=0.5',
          },
          timeout: this.VERIFICATION_TIMEOUT,
        },
      );

      const userData = response.data?.data?.user;
      const edges = userData?.edge_owner_to_timeline_media?.edges || [];

      const posts = edges.slice(0, limit).map((edge: any) => ({
        caption: edge.node?.edge_media_to_caption?.edges?.[0]?.node?.text || '',
      }));

      this.logger.debug(`Fetched ${posts.length} posts via public API for @${username}`);
      return posts;
    } catch (error: any) {
      this.logger.warn(
        `Failed to fetch posts via public API for @${username}: ${error.message}`,
      );
      return [];
    }
  }

  /**
   * Fetch user's Instagram bio
   *
   * @param username - Instagram username
   * @returns Promise<string> - User's bio text
   */
  private async fetchUserBio(username: string): Promise<string> {
    this.logger.debug(`Fetching bio for @${username}`);

    try {
      // Try public API first
      const response = await axios.get(
        `https://www.instagram.com/api/v1/users/web_profile_info/?username=${username}`,
        {
          headers: {
            'User-Agent': this.USER_AGENT,
            'X-IG-App-ID': '936619743392459',
            Accept: '*/*',
            'Accept-Language': 'en-US,en;q=0.5',
          },
          timeout: this.VERIFICATION_TIMEOUT,
        },
      );

      const bio = response.data?.data?.user?.biography || '';
      this.logger.debug(`Fetched bio for @${username}: ${bio.substring(0, 50)}...`);
      return bio;
    } catch (error: any) {
      this.logger.warn(
        `Failed to fetch bio via public API for @${username}: ${error.message}`,
      );

      // Fallback to web scraping
      return this.fetchUserBioViaWebScraping(username);
    }
  }

  /**
   * Fetch user's bio via web scraping
   *
   * @param username - Instagram username
   * @returns Promise<string> - User's bio text
   */
  private async fetchUserBioViaWebScraping(username: string): Promise<string> {
    try {
      const response = await axios.get(`https://www.instagram.com/${username}/`, {
        headers: {
          'User-Agent': this.USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
        },
        timeout: this.VERIFICATION_TIMEOUT,
      });

      const $ = cheerio.load(response.data);

      // Try to extract from meta tags
      const descriptionMeta = $('meta[property="og:description"]').attr('content');
      if (descriptionMeta) {
        // OG description format: "X Followers, Y Following, Z Posts - See Instagram photos..."
        // Bio is usually after the dash
        const parts = descriptionMeta.split(' - ');
        if (parts.length > 1 && parts[1]) {
          return parts[1].replace(/See Instagram photos.*$/, '').trim();
        }
      }

      // Try to extract from shared data
      const sharedDataScript = $('script')
        .toArray()
        .find((el) => {
          const html = $(el).html() || '';
          return html.includes('window._sharedData');
        });

      if (sharedDataScript) {
        const scriptContent = $(sharedDataScript).html() || '';
        const jsonMatch = scriptContent.match(/window\._sharedData = ({.*?});/);

        if (jsonMatch && jsonMatch[1]) {
          const sharedData = JSON.parse(jsonMatch[1]);
          const bio =
            sharedData?.entry_data?.ProfilePage?.[0]?.graphql?.user?.biography || '';
          return bio;
        }
      }

      return '';
    } catch (error: any) {
      this.logger.error(
        `Error fetching bio via web scraping for @${username}: ${error.message}`,
        error.stack,
      );
      return '';
    }
  }

  /**
   * Check if text contains verification code
   *
   * @param text - Text to search in
   * @param code - Verification code to search for
   * @returns boolean - True if code found
   */
  private containsVerificationCode(text: string, code: string): boolean {
    if (!text || !code) {
      return false;
    }

    // Normalize text and code for comparison
    const normalizedText = text.toUpperCase().replace(/\s+/g, '');
    const normalizedCode = code.toUpperCase().replace(/\s+/g, '');

    return normalizedText.includes(normalizedCode);
  }
}
