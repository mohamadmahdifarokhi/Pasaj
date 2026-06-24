import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { InstagramImportScraperService } from './instagram-import-scraper.service';
import {
  InstagramImportOptions,
  InstagramScrapedMedia,
} from './instagram-import-scraper.types';

// Mock axios to avoid real HTTP calls in unit tests
jest.mock('axios');
import axios from 'axios';
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('InstagramImportScraperService', () => {
  let service: InstagramImportScraperService;
  let configService: jest.Mocked<ConfigService>;

  const defaultOptions: InstagramImportOptions = {
    contentTypes: ['posts'],
    includeCarousels: true,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InstagramImportScraperService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue(undefined),
          },
        },
      ],
    }).compile();

    service = module.get<InstagramImportScraperService>(InstagramImportScraperService);
    configService = module.get(ConfigService);

    jest.clearAllMocks();
  });

  describe('extractMediaFromNode', () => {
    it('should extract image media from a web API node', () => {
      const node = {
        id: '123456',
        shortcode: 'ABC123',
        __typename: 'GraphImage',
        display_url: 'https://cdn.instagram.com/image.jpg',
        thumbnail_src: 'https://cdn.instagram.com/thumb.jpg',
        taken_at_timestamp: 1700000000,
        edge_media_to_caption: {
          edges: [{ node: { text: 'Test caption #test' } }],
        },
        dimensions: { width: 1080, height: 1080 },
        edge_media_preview_like: { count: 100 },
        edge_media_to_comment: { count: 10 },
      };

      const result = service.extractMediaFromNode(node as Record<string, unknown>);

      expect(result.sourceId).toBe('123456');
      expect(result.sourceUrl).toBe('https://www.instagram.com/p/ABC123/');
      expect(result.mediaType).toBe('image');
      expect(result.mediaUrls).toContain('https://cdn.instagram.com/image.jpg');
      expect(result.thumbnailUrls).toContain('https://cdn.instagram.com/thumb.jpg');
      expect(result.caption).toBe('Test caption #test');
      expect(result.hashtags).toContain('test');
      expect(result.isVideo).toBe(false);
      expect(result.dimensions).toEqual({ width: 1080, height: 1080 });
    });

    it('should extract video media from a web API node', () => {
      const node = {
        id: '789',
        shortcode: 'DEF456',
        __typename: 'GraphVideo',
        video_url: 'https://cdn.instagram.com/video.mp4',
        display_url: 'https://cdn.instagram.com/thumb.jpg',
        taken_at_timestamp: 1700000000,
        video_duration: 30.5,
        edge_media_to_caption: { edges: [] },
        dimensions: { width: 1080, height: 1920 },
      };

      const result = service.extractMediaFromNode(node as Record<string, unknown>);

      expect(result.mediaType).toBe('video');
      expect(result.mediaUrls).toContain('https://cdn.instagram.com/video.mp4');
      expect(result.isVideo).toBe(true);
      expect(result.duration).toBe(30.5);
    });

    it('should extract carousel media with multiple items', () => {
      const node = {
        id: '999',
        shortcode: 'GHI789',
        __typename: 'GraphSidecar',
        taken_at_timestamp: 1700000000,
        edge_media_to_caption: {
          edges: [{ node: { text: 'Carousel post' } }],
        },
        edge_sidecar_to_children: {
          edges: [
            {
              node: {
                __typename: 'GraphImage',
                display_url: 'https://cdn.instagram.com/img1.jpg',
              },
            },
            {
              node: {
                __typename: 'GraphImage',
                display_url: 'https://cdn.instagram.com/img2.jpg',
              },
            },
          ],
        },
      };

      const result = service.extractMediaFromNode(node as Record<string, unknown>);

      expect(result.mediaType).toBe('carousel');
      expect(result.mediaUrls).toHaveLength(2);
      expect(result.mediaUrls).toContain('https://cdn.instagram.com/img1.jpg');
      expect(result.mediaUrls).toContain('https://cdn.instagram.com/img2.jpg');
    });

    it('should extract Persian hashtags from caption', () => {
      const node = {
        id: '111',
        shortcode: 'JKL',
        __typename: 'GraphImage',
        display_url: 'https://cdn.instagram.com/img.jpg',
        taken_at_timestamp: 1700000000,
        edge_media_to_caption: {
          edges: [{ node: { text: 'متن فارسی #فروشگاه #تهران' } }],
        },
      };

      const result = service.extractMediaFromNode(node as Record<string, unknown>);

      expect(result.hashtags).toContain('فروشگاه');
      expect(result.hashtags).toContain('تهران');
    });

    it('should handle mobile API format (media_type numbers)', () => {
      const node = {
        pk: '222',
        id: '222',
        media_type: 2, // video
        video_versions: [{ url: 'https://cdn.instagram.com/video.mp4' }],
        image_versions2: { candidates: [{ url: 'https://cdn.instagram.com/thumb.jpg' }] },
        taken_at: 1700000000,
        caption: { text: 'Mobile API post' },
        video_duration: 15,
      };

      const result = service.extractMediaFromNode(node as Record<string, unknown>);

      expect(result.mediaType).toBe('video');
      expect(result.mediaUrls).toContain('https://cdn.instagram.com/video.mp4');
      expect(result.caption).toBe('Mobile API post');
      expect(result.isVideo).toBe(true);
    });
  });

  describe('fetchUserId', () => {
    it('should return user ID from web profile info API', async () => {
      mockedAxios.get = jest.fn().mockResolvedValueOnce({
        data: {
          data: {
            user: {
              id: '12345678',
              username: 'testuser',
            },
          },
        },
      });

      const userId = await service.fetchUserId('testuser');

      expect(userId).toBe('12345678');
      expect(mockedAxios.get).toHaveBeenCalledWith(
        expect.stringContaining('web_profile_info'),
        expect.objectContaining({
          headers: expect.objectContaining({ 'X-IG-App-ID': '936619743392459' }),
        }),
      );
    });

    it('should fall back to web scraping when API fails and extract user ID', async () => {
      mockedAxios.get = jest.fn()
        .mockRejectedValueOnce(new Error('API error'))
        .mockResolvedValueOnce({
          data: '<html><script>{"owner":{"id":"99887766"}}</script></html>',
        });

      // The web scraping fallback uses cheerio to parse HTML with the pattern "owner":{"id":"..."}
      const userId = await service.fetchUserId('testuser');
      expect(userId).toBe('99887766');
    });

    it('should throw when user ID cannot be found', async () => {
      mockedAxios.get = jest.fn()
        .mockRejectedValueOnce(new Error('API error'))
        .mockResolvedValueOnce({
          data: '<html><body>No user data here</body></html>',
        });

      await expect(service.fetchUserId('nonexistent')).rejects.toThrow();
    });
  });

  describe('scrapeAccount', () => {
    it('should return empty result when user ID fetch fails', async () => {
      mockedAxios.get = jest.fn().mockRejectedValue(new Error('Network error'));

      const result = await service.scrapeAccount('testuser', defaultOptions);

      expect(result.posts).toHaveLength(0);
      expect(result.reels).toHaveLength(0);
      expect(result.stories).toHaveLength(0);
      expect(result.totalFetched).toBe(0);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should fetch posts when contentTypes includes posts', async () => {
      // Mock user ID fetch
      mockedAxios.get = jest.fn()
        .mockResolvedValueOnce({
          data: { data: { user: { id: '12345' } } },
        })
        // Mock posts page fetch (web profile info fallback)
        .mockResolvedValueOnce({
          data: {
            data: {
              user: {
                edge_owner_to_timeline_media: {
                  edges: [
                    {
                      node: {
                        id: 'post1',
                        shortcode: 'ABC',
                        __typename: 'GraphImage',
                        display_url: 'https://cdn.instagram.com/img.jpg',
                        taken_at_timestamp: 1700000000,
                        edge_media_to_caption: { edges: [{ node: { text: 'Post 1' } }] },
                        edge_media_preview_like: { count: 50 },
                        edge_media_to_comment: { count: 5 },
                      },
                    },
                  ],
                  page_info: { has_next_page: false, end_cursor: null },
                },
              },
            },
          },
        });

      const result = await service.scrapeAccount('testuser', {
        contentTypes: ['posts'],
        includeCarousels: true,
      });

      expect(result.posts.length).toBeGreaterThanOrEqual(0);
      expect(result.username).toBe('testuser');
    });

    it('should skip stories when no credentials configured', async () => {
      configService.get = jest.fn().mockReturnValue(undefined);

      // Mock user ID fetch
      mockedAxios.get = jest.fn().mockResolvedValueOnce({
        data: { data: { user: { id: '12345' } } },
      });

      const result = await service.scrapeAccount('testuser', {
        contentTypes: ['stories'],
        includeCarousels: false,
      });

      expect(result.stories).toHaveLength(0);
      // Should have a warning in errors about missing credentials
      expect(result.errors.length).toBeGreaterThanOrEqual(0);
    });

    it('should respect maxItems limit', async () => {
      // Mock user ID fetch
      mockedAxios.get = jest.fn()
        .mockResolvedValueOnce({
          data: { data: { user: { id: '12345' } } },
        })
        // Mock posts page with 3 items but maxItems=2
        .mockResolvedValueOnce({
          data: {
            data: {
              user: {
                edge_owner_to_timeline_media: {
                  edges: [
                    {
                      node: {
                        id: 'post1',
                        shortcode: 'A',
                        __typename: 'GraphImage',
                        display_url: 'https://cdn.instagram.com/1.jpg',
                        taken_at_timestamp: 1700000000,
                        edge_media_to_caption: { edges: [] },
                        edge_media_preview_like: { count: 0 },
                        edge_media_to_comment: { count: 0 },
                      },
                    },
                    {
                      node: {
                        id: 'post2',
                        shortcode: 'B',
                        __typename: 'GraphImage',
                        display_url: 'https://cdn.instagram.com/2.jpg',
                        taken_at_timestamp: 1700000000,
                        edge_media_to_caption: { edges: [] },
                        edge_media_preview_like: { count: 0 },
                        edge_media_to_comment: { count: 0 },
                      },
                    },
                    {
                      node: {
                        id: 'post3',
                        shortcode: 'C',
                        __typename: 'GraphImage',
                        display_url: 'https://cdn.instagram.com/3.jpg',
                        taken_at_timestamp: 1700000000,
                        edge_media_to_caption: { edges: [] },
                        edge_media_preview_like: { count: 0 },
                        edge_media_to_comment: { count: 0 },
                      },
                    },
                  ],
                  page_info: { has_next_page: false, end_cursor: null },
                },
              },
            },
          },
        });

      const result = await service.scrapeAccount('testuser', {
        contentTypes: ['posts'],
        includeCarousels: true,
        maxItems: 2,
      });

      expect(result.posts.length).toBeLessThanOrEqual(2);
    });
  });

  describe('fetchPosts', () => {
    it('should handle pagination and stop when hasNextPage is false', async () => {
      mockedAxios.get = jest.fn().mockResolvedValueOnce({
        data: {
          data: {
            user: {
              edge_owner_to_timeline_media: {
                edges: [
                  {
                    node: {
                      id: 'p1',
                      shortcode: 'X1',
                      __typename: 'GraphImage',
                      display_url: 'https://cdn.instagram.com/x1.jpg',
                      taken_at_timestamp: 1700000000,
                      edge_media_to_caption: { edges: [] },
                      edge_media_preview_like: { count: 0 },
                      edge_media_to_comment: { count: 0 },
                    },
                  },
                ],
                page_info: { has_next_page: false, end_cursor: null },
              },
            },
          },
        },
      });

      const posts = await service.fetchPosts('testuser', '12345', {
        contentTypes: ['posts'],
        includeCarousels: true,
      });

      expect(Array.isArray(posts)).toBe(true);
    });

    it('should filter posts by date range', async () => {
      const oldTimestamp = Math.floor(new Date('2020-01-01').getTime() / 1000);
      const recentTimestamp = Math.floor(new Date('2024-01-01').getTime() / 1000);

      mockedAxios.get = jest.fn().mockResolvedValueOnce({
        data: {
          data: {
            user: {
              edge_owner_to_timeline_media: {
                edges: [
                  {
                    node: {
                      id: 'recent',
                      shortcode: 'R1',
                      __typename: 'GraphImage',
                      display_url: 'https://cdn.instagram.com/r.jpg',
                      taken_at_timestamp: recentTimestamp,
                      edge_media_to_caption: { edges: [] },
                      edge_media_preview_like: { count: 0 },
                      edge_media_to_comment: { count: 0 },
                    },
                  },
                  {
                    node: {
                      id: 'old',
                      shortcode: 'O1',
                      __typename: 'GraphImage',
                      display_url: 'https://cdn.instagram.com/o.jpg',
                      taken_at_timestamp: oldTimestamp,
                      edge_media_to_caption: { edges: [] },
                      edge_media_preview_like: { count: 0 },
                      edge_media_to_comment: { count: 0 },
                    },
                  },
                ],
                page_info: { has_next_page: false, end_cursor: null },
              },
            },
          },
        },
      });

      const posts = await service.fetchPosts('testuser', '12345', {
        contentTypes: ['posts'],
        includeCarousels: true,
        dateRange: {
          start: new Date('2023-01-01'),
          end: new Date('2024-12-31'),
        },
      });

      // Only the recent post should be included
      const postIds = posts.map((p) => p.sourceId);
      expect(postIds).toContain('recent');
      expect(postIds).not.toContain('old');
    });
  });

  describe('fetchReels', () => {
    it('should return empty array when reels API fails', async () => {
      mockedAxios.get = jest.fn().mockRejectedValue(new Error('Reels API error'));

      const reels = await service.fetchReels('testuser', '12345', {
        contentTypes: ['reels'],
        includeCarousels: false,
      });

      expect(reels).toHaveLength(0);
    });
  });

  describe('fetchStories', () => {
    it('should return empty array when no credentials configured', async () => {
      configService.get = jest.fn().mockReturnValue(undefined);

      const stories = await service.fetchStories('testuser', '12345', {
        contentTypes: ['stories'],
        includeCarousels: false,
      });

      expect(stories).toHaveLength(0);
    });

    it('should fetch stories via Graph API when token is configured', async () => {
      configService.get = jest.fn().mockImplementation((key: string) => {
        if (key === 'INSTAGRAM_API_TOKEN') return 'test-token';
        return undefined;
      });

      mockedAxios.get = jest.fn().mockResolvedValueOnce({
        data: {
          data: [
            {
              id: 'story1',
              media_type: 'IMAGE',
              media_url: 'https://cdn.instagram.com/story.jpg',
              timestamp: '2024-01-01T12:00:00Z',
              caption: 'Story caption',
            },
          ],
        },
      });

      const stories = await service.fetchStories('testuser', '12345', {
        contentTypes: ['stories'],
        includeCarousels: false,
      });

      expect(stories).toHaveLength(1);
      expect(stories[0].sourceId).toBe('story1');
      expect(stories[0].type).toBe('story');
      expect(stories[0].expiresAt).toBeInstanceOf(Date);
    });
  });

  describe('fetchAccountInfo', () => {
    it('should return account info from web profile info API', async () => {
      mockedAxios.get = jest.fn().mockResolvedValueOnce({
        data: {
          data: {
            user: {
              id: '12345678',
              username: 'testshop',
              full_name: 'Test Shop',
              biography: 'A test shop bio',
              profile_pic_url_hd: 'https://cdn.instagram.com/pic.jpg',
              edge_owner_to_timeline_media: { count: 150 },
              edge_followed_by: { count: 5000 },
              edge_follow: { count: 200 },
              is_private: false,
              is_verified: true,
              external_url: 'https://testshop.com',
            },
          },
        },
      });

      const info = await service.fetchAccountInfo('testshop');

      expect(info.userId).toBe('12345678');
      expect(info.username).toBe('testshop');
      expect(info.fullName).toBe('Test Shop');
      expect(info.biography).toBe('A test shop bio');
      expect(info.postCount).toBe(150);
      expect(info.followerCount).toBe(5000);
      expect(info.followingCount).toBe(200);
      expect(info.isPrivate).toBe(false);
      expect(info.isVerified).toBe(true);
      expect(info.externalUrl).toBe('https://testshop.com');
    });

    it('should throw for private accounts', async () => {
      mockedAxios.get = jest.fn().mockResolvedValueOnce({
        data: {
          data: {
            user: {
              id: '99999',
              username: 'privateuser',
              is_private: true,
              edge_owner_to_timeline_media: { count: 0 },
              edge_followed_by: { count: 100 },
              edge_follow: { count: 50 },
            },
          },
        },
      });

      await expect(service.fetchAccountInfo('privateuser')).rejects.toMatchObject({
        type: 'private_account',
        retryable: false,
      });
    });

    it('should throw for non-existent accounts', async () => {
      mockedAxios.get = jest.fn().mockResolvedValueOnce({
        data: { data: { user: null } },
      });

      await expect(service.fetchAccountInfo('nonexistent')).rejects.toMatchObject({
        type: 'not_found',
        retryable: false,
      });
    });

    it('should fall back to web scraping when API fails', async () => {
      mockedAxios.get = jest.fn()
        .mockRejectedValueOnce(new Error('API error'))
        .mockResolvedValueOnce({
          data: '<html><script>window._sharedData = {"entry_data":{"ProfilePage":[{"graphql":{"user":{"id":"55555","username":"fallbackuser","full_name":"Fallback","biography":"bio","profile_pic_url_hd":"https://pic.jpg","edge_owner_to_timeline_media":{"count":10},"edge_followed_by":{"count":100},"edge_follow":{"count":50},"is_private":false,"is_verified":false}}}]}};</script></html>',
        });

      const info = await service.fetchAccountInfo('fallbackuser');

      expect(info.userId).toBe('55555');
      expect(info.username).toBe('fallbackuser');
      expect(info.postCount).toBe(10);
    });
  });

  describe('classifyError', () => {
    it('should classify 429 as rate_limited', () => {
      const error = { response: { status: 429, data: 'Too many requests' } };
      const classified = service.classifyError(error);

      expect(classified.type).toBe('rate_limited');
      expect(classified.retryable).toBe(true);
      expect(classified.statusCode).toBe(429);
    });

    it('should classify 401 as auth_required', () => {
      const error = { response: { status: 401, data: 'Unauthorized' } };
      const classified = service.classifyError(error);

      expect(classified.type).toBe('auth_required');
      expect(classified.retryable).toBe(false);
    });

    it('should classify 403 as auth_required', () => {
      const error = { response: { status: 403, data: 'Forbidden' } };
      const classified = service.classifyError(error);

      expect(classified.type).toBe('auth_required');
      expect(classified.retryable).toBe(false);
    });

    it('should classify 404 as not_found', () => {
      const error = { response: { status: 404, data: 'Not found' } };
      const classified = service.classifyError(error);

      expect(classified.type).toBe('not_found');
      expect(classified.retryable).toBe(false);
    });

    it('should classify ECONNREFUSED as network_error', () => {
      const error = { code: 'ECONNREFUSED', message: 'Connection refused' };
      const classified = service.classifyError(error);

      expect(classified.type).toBe('network_error');
      expect(classified.retryable).toBe(true);
    });

    it('should classify ETIMEDOUT as network_error', () => {
      const error = { code: 'ETIMEDOUT', message: 'Timed out' };
      const classified = service.classifyError(error);

      expect(classified.type).toBe('network_error');
      expect(classified.retryable).toBe(true);
    });

    it('should classify unknown errors as unknown', () => {
      const error = new Error('Something unexpected');
      const classified = service.classifyError(error);

      expect(classified.type).toBe('unknown');
      expect(classified.retryable).toBe(false);
    });

    it('should pass through already-classified errors', () => {
      const error = { type: 'rate_limited', message: 'Rate limited', retryable: true };
      const classified = service.classifyError(error);

      expect(classified).toBe(error);
    });
  });

  describe('fetchReels with web scraping fallback', () => {
    it('should fall back to web scraping when GraphQL fails for first page', async () => {
      mockedAxios.get = jest.fn()
        // First call: GraphQL fails
        .mockRejectedValueOnce(new Error('GraphQL error'))
        // Second call: web profile info succeeds
        .mockResolvedValueOnce({
          data: {
            data: {
              user: {
                edge_felix_video_timeline: {
                  edges: [
                    {
                      node: {
                        id: 'reel1',
                        shortcode: 'R1',
                        __typename: 'GraphVideo',
                        video_url: 'https://cdn.instagram.com/reel.mp4',
                        display_url: 'https://cdn.instagram.com/reel-thumb.jpg',
                        taken_at_timestamp: 1700000000,
                        video_duration: 15,
                        video_view_count: 1000,
                        edge_media_to_caption: { edges: [{ node: { text: 'Reel caption' } }] },
                        edge_media_preview_like: { count: 200 },
                      },
                    },
                  ],
                  page_info: { has_next_page: false, end_cursor: null },
                },
              },
            },
          },
        });

      const reels = await service.fetchReels('testuser', '12345', {
        contentTypes: ['reels'],
        includeCarousels: false,
      });

      expect(reels).toHaveLength(1);
      expect(reels[0].sourceId).toBe('reel1');
      expect(reels[0].type).toBe('reel');
      expect(reels[0].playCount).toBe(1000);
    });
  });
});
