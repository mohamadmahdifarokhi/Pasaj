import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

import ImageProductTags from './ImageProductTags';
import { ProductTagData } from './ProductTag';

describe('ImageProductTags', () => {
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

  let mockContainerElement: HTMLDivElement;
  let containerRef: React.RefObject<HTMLDivElement>;

  beforeEach(() => {
    // Create a mock container element
    mockContainerElement = document.createElement('div');
    Object.defineProperty(mockContainerElement, 'offsetWidth', {
      configurable: true,
      value: 800,
    });
    Object.defineProperty(mockContainerElement, 'offsetHeight', {
      configurable: true,
      value: 600,
    });

    containerRef = { current: mockContainerElement };
  });

  describe('Rendering', () => {
    it('should not render when no products have positions', () => {
      const products = [
        { productId: mockProduct1 },
        { productId: mockProduct2 },
      ];

      const { container } = render(
        <ImageProductTags
          products={products}
          containerRef={containerRef}
        />
      );

      expect(container.firstChild).toBeNull();
    });

    it('should render hotspot for product with position', () => {
      const products = [
        {
          productId: mockProduct1,
          position: { x: 50, y: 50 },
        },
      ];

      render(
        <ImageProductTags
          products={products}
          containerRef={containerRef}
        />
      );

      const hotspot = screen.getByRole('button', { name: /مشاهده محصول محصول اول/ });
      expect(hotspot).toBeInTheDocument();
    });

    it('should position hotspot at correct coordinates', () => {
      const products = [
        {
          productId: mockProduct1,
          position: { x: 30, y: 70 },
        },
      ];

      render(
        <ImageProductTags
          products={products}
          containerRef={containerRef}
        />
      );

      const hotspot = screen.getByRole('button').parentElement;
      expect(hotspot).toHaveStyle({
        left: '30%',
        top: '70%',
      });
    });

    it('should render multiple hotspots for multiple products', () => {
      const products = [
        {
          productId: mockProduct1,
          position: { x: 25, y: 25 },
        },
        {
          productId: mockProduct2,
          position: { x: 75, y: 75 },
        },
      ];

      render(
        <ImageProductTags
          products={products}
          containerRef={containerRef}
        />
      );

      expect(screen.getByRole('button', { name: /محصول اول/ })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /محصول دوم/ })).toBeInTheDocument();
    });
  });

  describe('Hotspot Interaction', () => {
    it('should expand product tag on hover', async () => {
      const products = [
        {
          productId: mockProduct1,
          position: { x: 50, y: 50 },
        },
      ];

      render(
        <ImageProductTags
          products={products}
          containerRef={containerRef}
        />
      );

      const hotspot = screen.getByRole('button');

      // Initially, product tag should not be visible
      expect(screen.queryByText('محصول اول')).not.toBeInTheDocument();

      // Hover over hotspot
      fireEvent.mouseEnter(hotspot);

      // Product tag should appear
      await waitFor(() => {
        expect(screen.getByText('محصول اول')).toBeInTheDocument();
      });
    });

    it('should collapse product tag on mouse leave', async () => {
      const products = [
        {
          productId: mockProduct1,
          position: { x: 50, y: 50 },
        },
      ];

      render(
        <ImageProductTags
          products={products}
          containerRef={containerRef}
        />
      );

      const hotspot = screen.getByRole('button');

      // Hover to expand
      fireEvent.mouseEnter(hotspot);
      await waitFor(() => {
        expect(screen.getByText('محصول اول')).toBeInTheDocument();
      });

      // Leave to collapse
      fireEvent.mouseLeave(hotspot);
      await waitFor(() => {
        expect(screen.queryByText('محصول اول')).not.toBeInTheDocument();
      });
    });

    it('should expand product tag on click', async () => {
      const products = [
        {
          productId: mockProduct1,
          position: { x: 50, y: 50 },
        },
      ];

      render(
        <ImageProductTags
          products={products}
          containerRef={containerRef}
        />
      );

      const hotspot = screen.getByRole('button');

      // Click to expand
      fireEvent.click(hotspot);

      await waitFor(() => {
        expect(screen.getByText('محصول اول')).toBeInTheDocument();
      });
    });

    it('should call onProductClick when expanded tag is clicked', async () => {
      const handleProductClick = jest.fn();
      const products = [
        {
          productId: mockProduct1,
          position: { x: 50, y: 50 },
        },
      ];

      render(
        <ImageProductTags
          products={products}
          containerRef={containerRef}
          onProductClick={handleProductClick}
        />
      );

      const hotspot = screen.getByRole('button');

      // First click expands
      fireEvent.click(hotspot);

      await waitFor(() => {
        expect(screen.getByText('محصول اول')).toBeInTheDocument();
      });

      // Second click triggers product click
      fireEvent.click(hotspot);

      expect(handleProductClick).toHaveBeenCalledWith('product-1');
    });
  });

  describe('Price Display', () => {
    it('should show price when showPrice is true', async () => {
      const products = [
        {
          productId: mockProduct1,
          position: { x: 50, y: 50 },
        },
      ];

      render(
        <ImageProductTags
          products={products}
          containerRef={containerRef}
          showPrice={true}
        />
      );

      const hotspot = screen.getByRole('button');
      fireEvent.mouseEnter(hotspot);

      await waitFor(() => {
        expect(screen.getByText(/۱۰۰٬۰۰۰ تومان/)).toBeInTheDocument();
      });
    });

    it('should not show price when showPrice is false', async () => {
      const products = [
        {
          productId: mockProduct1,
          position: { x: 50, y: 50 },
        },
      ];

      render(
        <ImageProductTags
          products={products}
          containerRef={containerRef}
          showPrice={false}
        />
      );

      const hotspot = screen.getByRole('button');
      fireEvent.mouseEnter(hotspot);

      await waitFor(() => {
        expect(screen.getByText('محصول اول')).toBeInTheDocument();
        expect(screen.queryByText(/تومان/)).not.toBeInTheDocument();
      });
    });
  });

  describe('Container Resize Handling', () => {
    it('should update on container resize', async () => {
      const products = [
        {
          productId: mockProduct1,
          position: { x: 50, y: 50 },
        },
      ];

      // Mock ResizeObserver
      const mockResizeObserver = jest.fn();
      const mockObserve = jest.fn();
      const mockDisconnect = jest.fn();

      global.ResizeObserver = jest.fn().mockImplementation((callback) => {
        mockResizeObserver.mockImplementation(callback);
        return {
          observe: mockObserve,
          disconnect: mockDisconnect,
          unobserve: jest.fn(),
        };
      });

      const { unmount } = render(
        <ImageProductTags
          products={products}
          containerRef={containerRef}
        />
      );

      expect(mockObserve).toHaveBeenCalledWith(mockContainerElement);

      unmount();
      expect(mockDisconnect).toHaveBeenCalled();
    });
  });

  describe('Requirements Validation', () => {
    it('should satisfy requirement 6.4 - Position tags at specified coordinates', () => {
      const products = [
        {
          productId: mockProduct1,
          position: { x: 25, y: 30 },
        },
        {
          productId: mockProduct2,
          position: { x: 75, y: 80 },
        },
      ];

      render(
        <ImageProductTags
          products={products}
          containerRef={containerRef}
        />
      );

      const hotspots = screen.getAllByRole('button');
      expect(hotspots).toHaveLength(2);

      // Check first hotspot position
      expect(hotspots[0].parentElement).toHaveStyle({
        left: '25%',
        top: '30%',
      });

      // Check second hotspot position
      expect(hotspots[1].parentElement).toHaveStyle({
        left: '75%',
        top: '80%',
      });
    });

    it('should satisfy requirement 6.4 - Link tags to product detail view', async () => {
      const handleProductClick = jest.fn();
      const products = [
        {
          productId: mockProduct1,
          position: { x: 50, y: 50 },
        },
      ];

      render(
        <ImageProductTags
          products={products}
          containerRef={containerRef}
          onProductClick={handleProductClick}
        />
      );

      const hotspot = screen.getByRole('button');

      // Expand tag
      fireEvent.click(hotspot);

      await waitFor(() => {
        expect(screen.getByText('محصول اول')).toBeInTheDocument();
      });

      // Click to navigate
      fireEvent.click(hotspot);

      expect(handleProductClick).toHaveBeenCalledWith('product-1');
    });

    it('should satisfy requirement 6.4 - Display clickable product tags', async () => {
      const products = [
        {
          productId: mockProduct1,
          position: { x: 50, y: 50 },
        },
      ];

      render(
        <ImageProductTags
          products={products}
          containerRef={containerRef}
        />
      );

      // Hotspot should be clickable
      const hotspot = screen.getByRole('button');
      expect(hotspot).toBeInTheDocument();

      // Should show product information on interaction
      fireEvent.mouseEnter(hotspot);

      await waitFor(() => {
        expect(screen.getByText('محصول اول')).toBeInTheDocument();
        expect(screen.getByText(/۱۰۰٬۰۰۰ تومان/)).toBeInTheDocument();
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle null containerRef gracefully', () => {
      const products = [
        {
          productId: mockProduct1,
          position: { x: 50, y: 50 },
        },
      ];

      const nullRef = { current: null };

      const { container } = render(
        <ImageProductTags
          products={products}
          containerRef={nullRef}
        />
      );

      // Should still render hotspots even without container ref
      expect(screen.getByRole('button')).toBeInTheDocument();
    });

    it('should handle empty products array', () => {
      const { container } = render(
        <ImageProductTags
          products={[]}
          containerRef={containerRef}
        />
      );

      expect(container.firstChild).toBeNull();
    });

    it('should handle products with boundary positions', () => {
      const products = [
        {
          productId: mockProduct1,
          position: { x: 0, y: 0 },
        },
        {
          productId: mockProduct2,
          position: { x: 100, y: 100 },
        },
      ];

      render(
        <ImageProductTags
          products={products}
          containerRef={containerRef}
        />
      );

      const hotspots = screen.getAllByRole('button');
      expect(hotspots).toHaveLength(2);

      expect(hotspots[0].parentElement).toHaveStyle({
        left: '0%',
        top: '0%',
      });

      expect(hotspots[1].parentElement).toHaveStyle({
        left: '100%',
        top: '100%',
      });
    });

    it('should handle multiple products at same position', () => {
      const products = [
        {
          productId: mockProduct1,
          position: { x: 50, y: 50 },
        },
        {
          productId: mockProduct2,
          position: { x: 50, y: 50 },
        },
      ];

      render(
        <ImageProductTags
          products={products}
          containerRef={containerRef}
        />
      );

      const hotspots = screen.getAllByRole('button');
      expect(hotspots).toHaveLength(2);
    });
  });

  describe('Visual Feedback', () => {
    it('should have pulsing animation on hotspot', () => {
      const products = [
        {
          productId: mockProduct1,
          position: { x: 50, y: 50 },
        },
      ];

      render(
        <ImageProductTags
          products={products}
          containerRef={containerRef}
        />
      );

      const hotspot = screen.getByRole('button');
      const pulsingElement = hotspot.querySelector('.animate-pulse');
      expect(pulsingElement).toBeInTheDocument();
    });

    it('should have ripple effect on hotspot', () => {
      const products = [
        {
          productId: mockProduct1,
          position: { x: 50, y: 50 },
        },
      ];

      render(
        <ImageProductTags
          products={products}
          containerRef={containerRef}
        />
      );

      const hotspot = screen.getByRole('button');
      const rippleElement = hotspot.querySelector('.animate-ping');
      expect(rippleElement).toBeInTheDocument();
    });
  });
});
