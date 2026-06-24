import { Test, TestingModule } from '@nestjs/testing';
import { InstagramScraperService } from './instagram-scraper.service';
import axios from 'axios';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// Mock cheerio to avoid undici issues in test environment
jest.mock('cheerio', () => ({
  load: jest.fn(() => ({
    html: jest.fn(),
  })),
}));

describe('InstagramScraperService', () => {
  let service: InstagramScraperService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [InstagramScraperService],
    }).compile();

    service = module.get<InstagramScraperService>(InstagramScraperService);

    // Reset mocks
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('validatePostVerification', () => {
    it('should return true when verification code is found in post caption', async () => {
      const username = 'testuser';
      const code = 'ABC12345';

      // Mock Instagram web scraping to fail (triggers fallback to public API)
      mockedAxios.get
        .mockRejectedValueOnce(new Error('Web scraping failed'))
        // Mock Instagram public API response with verification code in caption
        .mockResolvedValueOnce({
          data: {
            data: {
              user: {
                edge_owner_to_timeline_media: {
                  edges: [
                    {
                      node: {
                        edge_media_to_caption: {
                          edges: [
                            {
                              node: {
                                text: `Check out my store! Verification code: ${code}`,
                              },
                            },
                          ],
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        });

      const result = await service.validatePostVerification(username, code);

      expect(result).toBe(true);
      expect(mockedAxios.get).toHaveBeenCalled();
    });

    it('should return false when verification code is not found in posts', async () => {
      const username = 'testuser';
      const code = 'ABC12345';

      // Mock Instagram API response without verification code
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          data: {
            user: {
              edge_owner_to_timeline_media: {
                edges: [
                  {
                    node: {
                      edge_media_to_caption: {
                        edges: [
                          {
                            node: {
                              text: 'Just a regular post without verification code',
                            },
                          },
                        ],
                      },
                    },
                  },
                ],
              },
            },
          },
        },
      });

      const result = await service.validatePostVerification(username, code);

      expect(result).toBe(false);
    });

    it('should handle API errors gracefully', async () => {
      const username = 'testuser';
      const code = 'ABC12345';

      // Mock API error
      mockedAxios.get.mockRejectedValueOnce(new Error('Network error'));

      const result = await service.validatePostVerification(username, code);

      expect(result).toBe(false);
    });

    it('should be case-insensitive when matching verification code', async () => {
      const username = 'testuser';
      const code = 'ABC12345';

      // Mock web scraping to fail, then public API with lowercase code
      mockedAxios.get
        .mockRejectedValueOnce(new Error('Web scraping failed'))
        .mockResolvedValueOnce({
          data: {
            data: {
              user: {
                edge_owner_to_timeline_media: {
                  edges: [
                    {
                      node: {
                        edge_media_to_caption: {
                          edges: [
                            {
                              node: {
                                text: `Verification: abc12345`,
                              },
                            },
                          ],
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        });

      const result = await service.validatePostVerification(username, code);

      expect(result).toBe(true);
    });
  });

  describe('validateBioVerification', () => {
    it('should return true when verification URL is found in bio', async () => {
      const username = 'testuser';
      const verificationUrl = 'https://pasaj.ir/verify/abc123';

      // Mock Instagram API response with verification URL in bio
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          data: {
            user: {
              biography: `Welcome to my store! Verify: ${verificationUrl}`,
            },
          },
        },
      });

      const result = await service.validateBioVerification(username, verificationUrl);

      expect(result).toBe(true);
      expect(mockedAxios.get).toHaveBeenCalledWith(
        expect.stringContaining(`username=${username}`),
        expect.any(Object),
      );
    });

    it('should return false when verification URL is not found in bio', async () => {
      const username = 'testuser';
      const verificationUrl = 'https://pasaj.ir/verify/abc123';

      // Mock Instagram API response without verification URL
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          data: {
            user: {
              biography: 'Just a regular bio without verification URL',
            },
          },
        },
      });

      const result = await service.validateBioVerification(username, verificationUrl);

      expect(result).toBe(false);
    });

    it('should handle API errors gracefully', async () => {
      const username = 'testuser';
      const verificationUrl = 'https://pasaj.ir/verify/abc123';

      // Mock API error
      mockedAxios.get.mockRejectedValueOnce(new Error('Network error'));

      const result = await service.validateBioVerification(username, verificationUrl);

      expect(result).toBe(false);
    });
  });

  describe('validateStoryVerification', () => {
    it('should return false when Instagram API token is not configured', async () => {
      const username = 'testuser';
      const code = 'ABC12345';

      // Story verification requires Instagram API token which is not configured in test
      const result = await service.validateStoryVerification(username, code);

      // Should return false as story verification is not fully implemented without API token
      expect(result).toBe(false);
    });

    it('should handle API errors gracefully', async () => {
      const username = 'testuser';
      const code = 'ABC12345';

      // Set environment variable to trigger API call
      process.env.INSTAGRAM_API_TOKEN = 'test_token';

      // Mock API error
      mockedAxios.get.mockRejectedValueOnce(new Error('API error'));

      const result = await service.validateStoryVerification(username, code);

      expect(result).toBe(false);

      // Clean up
      delete process.env.INSTAGRAM_API_TOKEN;
    });
  });
});
