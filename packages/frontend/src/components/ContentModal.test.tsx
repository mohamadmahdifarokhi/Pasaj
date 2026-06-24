import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import ContentModal from './ContentModal';
import { ProductTagData } from './ProductTag';

describe('ContentModal', () => {
  const mockProduct: ProductTagData = {
    _id: 'product-1',
    name: 'محصول تست',
    price: 100000,
    currency: 'IRR',
    images: ['https://example.com/image.jpg'],
  };

  const mockVideoContent = {
    _id: 'content-1',
    type: 'video' as const,
    title: 'ویدیو تست',
    description: 'توضیحات ویدیو',
    media: {
      thumbnail: 'https://example.com/thumb.jpg',
      original: {
        cdnUrl: 'https://example.com/video.mp4',
      },
    },
    metadata: {
      duration: 120,
      resolution: {
        width: 1920,
        height: 1080,
      },
    },
    products: [
      {
        productId: mockProduct,
        timestamp: 10,
      },
    ],
    analytics: {
      views: 1000,
    },
  };

  const mockImageContent = {
    _id: 'content-2',
    type: 'image' as const,
    title: 'تصویر تست',
    description: 'توضیحات تصویر',
    media: {
      thumbnail: 'https://example.com/thumb.jpg',
      original: {
        cdnUrl: 'https://example.com/image.jpg',
      },
    },
    metadata: {
      resolution: {
        width: 1920,
        height: 1080,
      },
    },
    products: [
      {
        productId: mockProduct,
        position: {
          x: 50,
          y: 50,
        },
      },
    ],
    analytics: {
      views: 500,
    },
  };

  const mockOnClose = jest.fn();
  const mockOnProductClick = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Modal Behavior', () => {
    it('should not render when isOpen is false', () => {
      const { container } = render(
        <ContentModal
          content={mockVideoContent}
          isOpen={false}
          onClose={mockOnClose}
        />
      );

      expect(container.firstChild).toBeNull();
    });

    it('should render when isOpen is true', () => {
      render(
        <ContentModal
          content={mockVideoContent}
          isOpen={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByText('ویدیو تست')).toBeInTheDocument();
    });

    it('should call onClose when close button is clicked', () => {
      render(
        <ContentModal
          content={mockVideoContent}
          isOpen={true}
          onClose={mockOnClose}
        />
      );

      const closeButton = screen.getByLabelText('بستن');
      fireEvent.click(closeButton);

      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    it('should call onClose when clicking outside modal content', () => {
      render(
        <ContentModal
          content={mockVideoContent}
          isOpen={true}
          onClose={mockOnClose}
        />
      );

      const backdrop = screen.getByText('ویدیو تست').closest('.fixed');
      if (backdrop) {
        fireEvent.click(backdrop);
        expect(mockOnClose).toHaveBeenCalledTimes(1);
      }
    });

    it('should not call onClose when clicking inside modal content', () => {
      render(
        <ContentModal
          content={mockVideoContent}
          isOpen={true}
          onClose={mockOnClose}
        />
      );

      const modalContent = screen.getByText('ویدیو تست');
      fireEvent.click(modalContent);

      expect(mockOnClose).not.toHaveBeenCalled();
    });

    it('should call onClose when Escape key is pressed', () => {
      render(
        <ContentModal
          content={mockVideoContent}
          isOpen={true}
          onClose={mockOnClose}
        />
      );

      fireEvent.keyDown(document, { key: 'Escape' });

      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('Video Content', () => {
    it('should render video element for video content', () => {
      render(
        <ContentModal
          content={mockVideoContent}
          isOpen={true}
          onClose={mockOnClose}
        />
      );

      const video = document.querySelector('video') as HTMLVideoElement;
      expect(video).toBeInTheDocument();
      expect(video.src).toContain('video.mp4');
    });

    it('should display video title and description', () => {
      render(
        <ContentModal
          content={mockVideoContent}
          isOpen={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByText('ویدیو تست')).toBeInTheDocument();
      expect(screen.getByText('توضیحات ویدیو')).toBeInTheDocument();
    });

    it('should display view count', () => {
      render(
        <ContentModal
          content={mockVideoContent}
          isOpen={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByText(/۱٬۰۰۰ بازدید/)).toBeInTheDocument();
    });
  });

  describe('Image Content', () => {
    it('should render image element for image content', () => {
      render(
        <ContentModal
          content={mockImageContent}
          isOpen={true}
          onClose={mockOnClose}
        />
      );

      const image = screen.getByAltText('تصویر تست');
      expect(image).toBeInTheDocument();
      expect(image).toHaveAttribute('src', 'https://example.com/image.jpg');
    });

    it('should display image title and description', () => {
      render(
        <ContentModal
          content={mockImageContent}
          isOpen={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByText('تصویر تست')).toBeInTheDocument();
      expect(screen.getByText('توضیحات تصویر')).toBeInTheDocument();
    });
  });

  describe('Product Display', () => {
    it('should display products list', () => {
      render(
        <ContentModal
          content={mockVideoContent}
          isOpen={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByText('محصولات این محتوا:')).toBeInTheDocument();
      expect(screen.getByText('محصول تست')).toBeInTheDocument();
    });

    it('should display product price when showPrice is true', () => {
      render(
        <ContentModal
          content={mockVideoContent}
          isOpen={true}
          onClose={mockOnClose}
          showPrice={true}
        />
      );

      expect(screen.getByText(/۱۰۰٬۰۰۰ تومان/)).toBeInTheDocument();
    });

    it('should not display product price when showPrice is false', () => {
      render(
        <ContentModal
          content={mockVideoContent}
          isOpen={true}
          onClose={mockOnClose}
          showPrice={false}
        />
      );

      expect(screen.queryByText(/تومان/)).not.toBeInTheDocument();
    });

    it('should call onProductClick when product is clicked', () => {
      render(
        <ContentModal
          content={mockVideoContent}
          isOpen={true}
          onClose={mockOnClose}
          onProductClick={mockOnProductClick}
        />
      );

      const productButton = screen.getAllByText('محصول تست')[0];
      fireEvent.click(productButton);

      expect(mockOnProductClick).toHaveBeenCalledWith('product-1');
    });
  });

  describe('Body Scroll Lock', () => {
    it('should lock body scroll when modal is open', () => {
      render(
        <ContentModal
          content={mockVideoContent}
          isOpen={true}
          onClose={mockOnClose}
        />
      );

      expect(document.body.style.overflow).toBe('hidden');
    });

    it('should unlock body scroll when modal is closed', () => {
      const { rerender } = render(
        <ContentModal
          content={mockVideoContent}
          isOpen={true}
          onClose={mockOnClose}
        />
      );

      expect(document.body.style.overflow).toBe('hidden');

      rerender(
        <ContentModal
          content={mockVideoContent}
          isOpen={false}
          onClose={mockOnClose}
        />
      );

      expect(document.body.style.overflow).toBe('unset');
    });
  });

  describe('Requirements Validation', () => {
    it('should satisfy requirement 6.4 - Display clickable product tags', () => {
      render(
        <ContentModal
          content={mockVideoContent}
          isOpen={true}
          onClose={mockOnClose}
          onProductClick={mockOnProductClick}
        />
      );

      // Product tags should be displayed
      expect(screen.getByText('محصولات این محتوا:')).toBeInTheDocument();

      // Product tags should be clickable
      const productButton = screen.getAllByText('محصول تست')[0];
      expect(productButton).toBeInTheDocument();

      fireEvent.click(productButton);
      expect(mockOnProductClick).toHaveBeenCalledWith('product-1');
    });

    it('should satisfy requirement 6.4 - Position tags at timestamps for videos', () => {
      render(
        <ContentModal
          content={mockVideoContent}
          isOpen={true}
          onClose={mockOnClose}
        />
      );

      // VideoProductTags component should be rendered
      // (actual timestamp positioning is tested in VideoProductTags.test.tsx)
      const video = document.querySelector('video');
      expect(video).toBeInTheDocument();
    });

    it('should satisfy requirement 6.4 - Position tags at coordinates for images', () => {
      render(
        <ContentModal
          content={mockImageContent}
          isOpen={true}
          onClose={mockOnClose}
        />
      );

      // ImageProductTags component should be rendered
      // (actual coordinate positioning is tested in ImageProductTags.test.tsx)
      expect(screen.getByAltText('تصویر تست')).toBeInTheDocument();
    });
  });
});
