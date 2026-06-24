/**
 * ContentGrid Component Tests
 *
 * Requirements:
 * - 6.2: Display all Content_Items in reverse chronological order
 * - 6.6: Implement infinite scroll loading 20 Content_Items per page
 */

import { render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';

import ContentGrid from './ContentGrid';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// Mock IntersectionObserver
const mockIntersectionObserver = jest.fn();
mockIntersectionObserver.mockReturnValue({
  observe: () => null,
  unobserve: () => null,
  disconnect: () => null,
});
window.IntersectionObserver = mockIntersectionObserver as any;

describe('ContentGrid Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render empty state when no content exists', async () => {
    mockedAxios.get.mockResolvedValueOnce({
      data: {
        items: [],
        total: 0,
        page: 1,
        limit: 20,
        hasMore: false,
      },
    });

    render(<ContentGrid username="testuser" />);

    await waitFor(() => {
      expect(screen.getByText('هنوز محتوایی منتشر نشده است')).toBeInTheDocument();
    });
  });

  it('should fetch content with correct pagination parameters (Requirement 6.6)', async () => {
    const mockContent = {
      items: [
        {
          _id: '1',
          type: 'video',
          title: 'Test Video',
          media: {
            thumbnail: 'thumb1.jpg',
            original: { cdnUrl: 'video1.mp4' },
          },
          metadata: {
            duration: 120,
            resolution: { width: 1920, height: 1080 },
          },
          analytics: { views: 100 },
          products: [],
          createdAt: '2024-01-01T00:00:00Z',
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      hasMore: false,
    };

    mockedAxios.get.mockResolvedValueOnce({ data: mockContent });

    render(<ContentGrid username="testuser" />);

    await waitFor(() => {
      expect(mockedAxios.get).toHaveBeenCalledWith(
        expect.stringContaining('/content/user/testuser'),
        expect.objectContaining({
          params: {
            page: 1,
            limit: 20, // Requirement 6.6: 20 items per page
          },
        })
      );
    });
  });

  it('should display content items with thumbnails and metadata', async () => {
    const mockContent = {
      items: [
        {
          _id: '1',
          type: 'video',
          title: 'Test Video',
          description: 'Test description',
          media: {
            thumbnail: 'thumb1.jpg',
            original: { cdnUrl: 'video1.mp4' },
          },
          metadata: {
            duration: 120,
            resolution: { width: 1920, height: 1080 },
          },
          analytics: { views: 100 },
          products: [],
          createdAt: '2024-01-01T00:00:00Z',
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      hasMore: false,
    };

    mockedAxios.get.mockResolvedValueOnce({ data: mockContent });

    render(<ContentGrid username="testuser" />);

    await waitFor(() => {
      expect(screen.getByText('Test Video')).toBeInTheDocument();
      expect(screen.getByText('Test description')).toBeInTheDocument();
      expect(screen.getByAltText('Test Video')).toHaveAttribute('src', 'thumb1.jpg');
    });
  });

  it('should display video duration badge for video content', async () => {
    const mockContent = {
      items: [
        {
          _id: '1',
          type: 'video',
          title: 'Test Video',
          media: {
            thumbnail: 'thumb1.jpg',
            original: { cdnUrl: 'video1.mp4' },
          },
          metadata: {
            duration: 125, // 2:05
            resolution: { width: 1920, height: 1080 },
          },
          analytics: { views: 100 },
          products: [],
          createdAt: '2024-01-01T00:00:00Z',
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      hasMore: false,
    };

    mockedAxios.get.mockResolvedValueOnce({ data: mockContent });

    render(<ContentGrid username="testuser" />);

    await waitFor(() => {
      expect(screen.getByText('2:05')).toBeInTheDocument();
    });
  });

  it('should display view counts when enabled', async () => {
    const mockContent = {
      items: [
        {
          _id: '1',
          type: 'video',
          title: 'Test Video',
          media: {
            thumbnail: 'thumb1.jpg',
            original: { cdnUrl: 'video1.mp4' },
          },
          metadata: {
            duration: 120,
            resolution: { width: 1920, height: 1080 },
          },
          analytics: { views: 1234 },
          products: [],
          createdAt: '2024-01-01T00:00:00Z',
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      hasMore: false,
    };

    mockedAxios.get.mockResolvedValueOnce({ data: mockContent });

    render(<ContentGrid username="testuser" showViewCounts={true} />);

    await waitFor(() => {
      // Persian number format for 1234
      expect(screen.getByText(/۱٬۲۳۴/)).toBeInTheDocument();
    });
  });

  it('should display product tags with prices when enabled', async () => {
    const mockContent = {
      items: [
        {
          _id: '1',
          type: 'video',
          title: 'Test Video',
          media: {
            thumbnail: 'thumb1.jpg',
            original: { cdnUrl: 'video1.mp4' },
          },
          metadata: {
            duration: 120,
            resolution: { width: 1920, height: 1080 },
          },
          analytics: { views: 100 },
          products: [
            {
              productId: {
                _id: 'p1',
                name: 'Test Product',
                price: 50000,
                images: ['product1.jpg'],
              },
            },
          ],
          createdAt: '2024-01-01T00:00:00Z',
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      hasMore: false,
    };

    mockedAxios.get.mockResolvedValueOnce({ data: mockContent });

    render(<ContentGrid username="testuser" showProductPrices={true} />);

    await waitFor(() => {
      expect(screen.getByText('Test Product')).toBeInTheDocument();
      expect(screen.getByText(/۵۰٬۰۰۰ تومان/)).toBeInTheDocument();
    });
  });

  it('should handle API errors gracefully', async () => {
    mockedAxios.get.mockRejectedValueOnce({
      response: {
        data: { message: 'خطا در بارگذاری محتوا' },
      },
    });

    render(<ContentGrid username="testuser" />);

    await waitFor(() => {
      expect(screen.getByText('خطا در بارگذاری محتوا')).toBeInTheDocument();
      expect(screen.getByText('تلاش مجدد')).toBeInTheDocument();
    });
  });

  it('should apply correct grid layout classes', () => {
    mockedAxios.get.mockResolvedValueOnce({
      data: {
        items: [],
        total: 0,
        page: 1,
        limit: 20,
        hasMore: false,
      },
    });

    const { container } = render(
      <ContentGrid username="testuser" layout="grid" gridColumns={3} />
    );

    const gridElement = container.querySelector('.grid');
    expect(gridElement).toBeInTheDocument();
    expect(gridElement).toHaveClass('grid-cols-1', 'sm:grid-cols-2', 'lg:grid-cols-3');
  });

  it('should show loading indicator while fetching', async () => {
    mockedAxios.get.mockImplementation(
      () =>
        new Promise((resolve) =>
          setTimeout(
            () =>
              resolve({
                data: {
                  items: [],
                  total: 0,
                  page: 1,
                  limit: 20,
                  hasMore: false,
                },
              }),
            100
          )
        )
    );

    render(<ContentGrid username="testuser" />);

    // Should show loading initially
    expect(screen.getByText('در حال بارگذاری...')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.queryByText('در حال بارگذاری...')).not.toBeInTheDocument();
    });
  });

  it('should display "end of content" message when no more items', async () => {
    const mockContent = {
      items: [
        {
          _id: '1',
          type: 'video',
          title: 'Test Video',
          media: {
            thumbnail: 'thumb1.jpg',
            original: { cdnUrl: 'video1.mp4' },
          },
          metadata: {
            duration: 120,
            resolution: { width: 1920, height: 1080 },
          },
          analytics: { views: 100 },
          products: [],
          createdAt: '2024-01-01T00:00:00Z',
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      hasMore: false,
    };

    mockedAxios.get.mockResolvedValueOnce({ data: mockContent });

    render(<ContentGrid username="testuser" />);

    await waitFor(() => {
      expect(screen.getByText('همه محتوا نمایش داده شد')).toBeInTheDocument();
    });
  });

  it('should limit product display to 3 items with overflow indicator', async () => {
    const mockContent = {
      items: [
        {
          _id: '1',
          type: 'video',
          title: 'Test Video',
          media: {
            thumbnail: 'thumb1.jpg',
            original: { cdnUrl: 'video1.mp4' },
          },
          metadata: {
            duration: 120,
            resolution: { width: 1920, height: 1080 },
          },
          analytics: { views: 100 },
          products: [
            {
              productId: {
                _id: 'p1',
                name: 'Product 1',
                price: 10000,
                images: ['p1.jpg'],
              },
            },
            {
              productId: {
                _id: 'p2',
                name: 'Product 2',
                price: 20000,
                images: ['p2.jpg'],
              },
            },
            {
              productId: {
                _id: 'p3',
                name: 'Product 3',
                price: 30000,
                images: ['p3.jpg'],
              },
            },
            {
              productId: {
                _id: 'p4',
                name: 'Product 4',
                price: 40000,
                images: ['p4.jpg'],
              },
            },
            {
              productId: {
                _id: 'p5',
                name: 'Product 5',
                price: 50000,
                images: ['p5.jpg'],
              },
            },
          ],
          createdAt: '2024-01-01T00:00:00Z',
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      hasMore: false,
    };

    mockedAxios.get.mockResolvedValueOnce({ data: mockContent });

    render(<ContentGrid username="testuser" />);

    await waitFor(() => {
      expect(screen.getByText('Product 1')).toBeInTheDocument();
      expect(screen.getByText('Product 2')).toBeInTheDocument();
      expect(screen.getByText('Product 3')).toBeInTheDocument();
      expect(screen.getByText('+2 محصول دیگر')).toBeInTheDocument();
      expect(screen.queryByText('Product 4')).not.toBeInTheDocument();
    });
  });
});
