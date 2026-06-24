import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

import ProductTag, { ProductTagData } from './ProductTag';

describe('ProductTag', () => {
  const mockProduct: ProductTagData = {
    _id: 'product-1',
    name: 'محصول تست',
    price: 150000,
    currency: 'IRR',
    images: ['https://example.com/image.jpg'],
  };

  describe('Rendering', () => {
    it('should render product name', () => {
      render(<ProductTag product={mockProduct} />);
      expect(screen.getByText('محصول تست')).toBeInTheDocument();
    });

    it('should render product image', () => {
      render(<ProductTag product={mockProduct} />);
      const image = screen.getByAltText('محصول تست');
      expect(image).toBeInTheDocument();
      expect(image).toHaveAttribute('src', 'https://example.com/image.jpg');
    });

    it('should render product price in IRR format', () => {
      render(<ProductTag product={mockProduct} />);
      expect(screen.getByText(/۱۵۰٬۰۰۰ تومان/)).toBeInTheDocument();
    });

    it('should render product price in USD format', () => {
      const usdProduct = { ...mockProduct, price: 99, currency: 'USD' as const };
      render(<ProductTag product={usdProduct} />);
      expect(screen.getByText(/\$99/)).toBeInTheDocument();
    });

    it('should not render price when showPrice is false', () => {
      render(<ProductTag product={mockProduct} showPrice={false} />);
      expect(screen.queryByText(/تومان/)).not.toBeInTheDocument();
    });

    it('should handle missing product image gracefully', () => {
      const productNoImage = { ...mockProduct, images: [] };
      render(<ProductTag product={productNoImage} />);
      expect(screen.getByText('محصول تست')).toBeInTheDocument();
      expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('should handle image load error', () => {
      render(<ProductTag product={mockProduct} />);
      const image = screen.getByAltText('محصول تست');

      // Simulate image error
      fireEvent.error(image);

      // Image should be removed from DOM after error
      expect(screen.queryByAltText('محصول تست')).not.toBeInTheDocument();
    });
  });

  describe('Interaction', () => {
    it('should call onClick when clicked', () => {
      const handleClick = jest.fn();
      render(<ProductTag product={mockProduct} onClick={handleClick} />);

      const button = screen.getByRole('button');
      fireEvent.click(button);

      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it('should have proper accessibility label', () => {
      render(<ProductTag product={mockProduct} />);
      const button = screen.getByRole('button');
      expect(button).toHaveAttribute('aria-label', 'مشاهده محصول محصول تست');
    });

    it('should apply custom className', () => {
      render(<ProductTag product={mockProduct} className="custom-class" />);
      const button = screen.getByRole('button');
      expect(button).toHaveClass('custom-class');
    });
  });

  describe('Styling', () => {
    it('should have hover effects', () => {
      render(<ProductTag product={mockProduct} />);
      const button = screen.getByRole('button');
      expect(button).toHaveClass('hover:shadow-xl', 'hover:scale-105');
    });

    it('should have proper RTL layout classes', () => {
      render(<ProductTag product={mockProduct} />);
      const textContainer = screen.getByText('محصول تست').parentElement;
      expect(textContainer).toHaveClass('text-right');
    });
  });

  describe('Requirements Validation', () => {
    it('should satisfy requirement 6.4 - Display clickable product tags', () => {
      const handleClick = jest.fn();
      render(<ProductTag product={mockProduct} onClick={handleClick} />);

      // Should be clickable
      const button = screen.getByRole('button');
      expect(button).toBeInTheDocument();

      // Should display product information
      expect(screen.getByText('محصول تست')).toBeInTheDocument();
      expect(screen.getByText(/۱۵۰٬۰۰۰ تومان/)).toBeInTheDocument();

      // Should trigger click handler
      fireEvent.click(button);
      expect(handleClick).toHaveBeenCalled();
    });
  });
});
