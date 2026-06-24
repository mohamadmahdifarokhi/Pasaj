import { render, screen, waitFor, act } from '@testing-library/react';
import React from 'react';

import { ProductTagData } from './ProductTag';
import VideoProductTags from './VideoProductTags';

describe('VideoProductTags', () => {
  const mockProduct1: ProductTagData = {
    _id: 'product-1',
    name: 'محصول اول',
    price: 100000,
    currency: 'IRR',
    images: ['https://example.com/image1.jpg'],
  };

  const mockProduct2: ProductTagData = {
    _id: 'product-2',
    name: 'محصول دوم',
    price: 200000,
    currency: 'IRR',
    images: ['https://example.com/image2.jpg'],
  };

  let mockVideoElement: HTMLVideoElement;
  let videoRef: React.RefObject<HTMLVideoElement>;

  beforeEach(() => {
    // Create a mock video element
    mockVideoElement = document.createElement('video');
    mockVideoElement.currentTime = 0;

    // Mock video methods
    mockVideoElement.play = jest.fn().mockResolvedValue(undefined);
    mockVideoElement.pause = jest.fn();

    // Create ref
    videoRef = { current: mockVideoElement };
  });

  describe('Rendering', () => {
    it('should not render when no products have timestamps', () => {
      const products = [
        { productId: mockProduct1 },
        { productId: mockProduct2 },
      ];

      const { container } = render(
        <VideoProductTags
          products={products}
          videoRef={videoRef}
        />
      );

      expect(container.firstChild).toBeNull();
    });

    it('should not render when video time does not match any product timestamp', () => {
      const products = [
        { productId: mockProduct1, timestamp: 10 },
        { productId: mockProduct2, timestamp: 20 },
      ];

      mockVideoElement.currentTime = 5;

      const { container } = render(
        <VideoProductTags
          products={products}
          videoRef={videoRef}
        />
      );

      expect(container.firstChild).toBeNull();
    });

    it('should render product tag when video time matches timestamp', async () => {
      const products = [
        { productId: mockProduct1, timestamp: 10 },
      ];

      mockVideoElement.currentTime = 10;

      render(
        <VideoProductTags
          products={products}
          videoRef={videoRef}
        />
      );

      // Trigger time update
      act(() => {
        mockVideoElement.dispatchEvent(new Event('seeked'));
      });

      await waitFor(() => {
        expect(screen.getByText('محصول اول')).toBeInTheDocument();
      });
    });

    it('should render product tag within visibility window', async () => {
      const products = [
        { productId: mockProduct1, timestamp: 10 },
      ];

      // Set time to 12 seconds (within 5 second window after timestamp)
      mockVideoElement.currentTime = 12;

      render(
        <VideoProductTags
          products={products}
          videoRef={videoRef}
        />
      );

      mockVideoElement.dispatchEvent(new Event('seeked'));

      await waitFor(() => {
        expect(screen.getByText('محصول اول')).toBeInTheDocument();
      });
    });

    it('should not render product tag outside visibility window', async () => {
      const products = [
        { productId: mockProduct1, timestamp: 10 },
      ];

      // Set time to 16 seconds (outside 5 second window)
      mockVideoElement.currentTime = 16;

      const { container } = render(
        <VideoProductTags
          products={products}
          videoRef={videoRef}
        />
      );

      mockVideoElement.dispatchEvent(new Event('seeked'));

      await waitFor(() => {
        expect(container.firstChild).toBeNull();
      });
    });

    it('should render multiple products at the same time', async () => {
      const products = [
        { productId: mockProduct1, timestamp: 10 },
        { productId: mockProduct2, timestamp: 11 },
      ];

      mockVideoElement.currentTime = 11;

      render(
        <VideoProductTags
          products={products}
          videoRef={videoRef}
        />
      );

      mockVideoElement.dispatchEvent(new Event('seeked'));

      await waitFor(() => {
        expect(screen.getByText('محصول اول')).toBeInTheDocument();
        expect(screen.getByText('محصول دوم')).toBeInTheDocument();
      });
    });
  });

  describe('Video Event Handling', () => {
    it('should update on video play event', async () => {
      const products = [
        { productId: mockProduct1, timestamp: 10 },
      ];

      mockVideoElement.currentTime = 10;

      render(
        <VideoProductTags
          products={products}
          videoRef={videoRef}
        />
      );

      // Simulate play event
      mockVideoElement.dispatchEvent(new Event('play'));

      await waitFor(() => {
        expect(screen.getByText('محصول اول')).toBeInTheDocument();
      });
    });

    it('should update on video seeked event', async () => {
      const products = [
        { productId: mockProduct1, timestamp: 10 },
      ];

      mockVideoElement.currentTime = 10;

      render(
        <VideoProductTags
          products={products}
          videoRef={videoRef}
        />
      );

      mockVideoElement.dispatchEvent(new Event('seeked'));

      await waitFor(() => {
        expect(screen.getByText('محصول اول')).toBeInTheDocument();
      });
    });

    it('should clean up event listeners on unmount', () => {
      const products = [
        { productId: mockProduct1, timestamp: 10 },
      ];

      const removeEventListenerSpy = jest.spyOn(mockVideoElement, 'removeEventListener');

      const { unmount } = render(
        <VideoProductTags
          products={products}
          videoRef={videoRef}
        />
      );

      unmount();

      expect(removeEventListenerSpy).toHaveBeenCalledWith('play', expect.any(Function));
      expect(removeEventListenerSpy).toHaveBeenCalledWith('pause', expect.any(Function));
      expect(removeEventListenerSpy).toHaveBeenCalledWith('seeked', expect.any(Function));
    });
  });

  describe('Product Click Handling', () => {
    it('should call onProductClick when product is clicked', async () => {
      const handleProductClick = jest.fn();
      const products = [
        { productId: mockProduct1, timestamp: 10 },
      ];

      mockVideoElement.currentTime = 10;

      render(
        <VideoProductTags
          products={products}
          videoRef={videoRef}
          onProductClick={handleProductClick}
        />
      );

      mockVideoElement.dispatchEvent(new Event('seeked'));

      await waitFor(() => {
        const button = screen.getByRole('button');
        button.click();
        expect(handleProductClick).toHaveBeenCalledWith('product-1');
      });
    });
  });

  describe('Price Display', () => {
    it('should show price when showPrice is true', async () => {
      const products = [
        { productId: mockProduct1, timestamp: 10 },
      ];

      mockVideoElement.currentTime = 10;

      render(
        <VideoProductTags
          products={products}
          videoRef={videoRef}
          showPrice={true}
        />
      );

      mockVideoElement.dispatchEvent(new Event('seeked'));

      await waitFor(() => {
        expect(screen.getByText(/۱۰۰٬۰۰۰ تومان/)).toBeInTheDocument();
      });
    });

    it('should not show price when showPrice is false', async () => {
      const products = [
        { productId: mockProduct1, timestamp: 10 },
      ];

      mockVideoElement.currentTime = 10;

      render(
        <VideoProductTags
          products={products}
          videoRef={videoRef}
          showPrice={false}
        />
      );

      mockVideoElement.dispatchEvent(new Event('seeked'));

      await waitFor(() => {
        expect(screen.getByText('محصول اول')).toBeInTheDocument();
        expect(screen.queryByText(/تومان/)).not.toBeInTheDocument();
      });
    });
  });

  describe('Requirements Validation', () => {
    it('should satisfy requirement 6.4 - Position tags at specified timestamps', async () => {
      const products = [
        { productId: mockProduct1, timestamp: 10 },
        { productId: mockProduct2, timestamp: 20 },
      ];

      // Test first timestamp
      mockVideoElement.currentTime = 10;
      const { rerender } = render(
        <VideoProductTags
          products={products}
          videoRef={videoRef}
        />
      );

      mockVideoElement.dispatchEvent(new Event('seeked'));

      await waitFor(() => {
        expect(screen.getByText('محصول اول')).toBeInTheDocument();
        expect(screen.queryByText('محصول دوم')).not.toBeInTheDocument();
      });

      // Test second timestamp
      mockVideoElement.currentTime = 20;
      rerender(
        <VideoProductTags
          products={products}
          videoRef={videoRef}
        />
      );

      mockVideoElement.dispatchEvent(new Event('seeked'));

      await waitFor(() => {
        expect(screen.queryByText('محصول اول')).not.toBeInTheDocument();
        expect(screen.getByText('محصول دوم')).toBeInTheDocument();
      });
    });

    it('should satisfy requirement 6.4 - Link tags to product detail view', async () => {
      const handleProductClick = jest.fn();
      const products = [
        { productId: mockProduct1, timestamp: 10 },
      ];

      mockVideoElement.currentTime = 10;

      render(
        <VideoProductTags
          products={products}
          videoRef={videoRef}
          onProductClick={handleProductClick}
        />
      );

      mockVideoElement.dispatchEvent(new Event('seeked'));

      await waitFor(() => {
        const button = screen.getByRole('button');
        button.click();
        expect(handleProductClick).toHaveBeenCalledWith('product-1');
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle null videoRef gracefully', () => {
      const products = [
        { productId: mockProduct1, timestamp: 10 },
      ];

      const nullRef = { current: null };

      const { container } = render(
        <VideoProductTags
          products={products}
          videoRef={nullRef}
        />
      );

      expect(container.firstChild).toBeNull();
    });

    it('should handle empty products array', () => {
      const { container } = render(
        <VideoProductTags
          products={[]}
          videoRef={videoRef}
        />
      );

      expect(container.firstChild).toBeNull();
    });

    it('should handle products with zero timestamp', async () => {
      const products = [
        { productId: mockProduct1, timestamp: 0 },
      ];

      mockVideoElement.currentTime = 0;

      render(
        <VideoProductTags
          products={products}
          videoRef={videoRef}
        />
      );

      mockVideoElement.dispatchEvent(new Event('seeked'));

      await waitFor(() => {
        expect(screen.getByText('محصول اول')).toBeInTheDocument();
      });
    });
  });
});
