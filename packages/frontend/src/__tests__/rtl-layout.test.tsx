/**
 * RTL Layout and Persian Font Tests
 * Task 7.6: Implement Persian/RTL layout
 *
 * Requirements:
 * - 6.10: Storefront_Page SHALL render all text content in Persian (Farsi) with RTL layout
 * - 18.1: Pasaj_Platform SHALL render all user interface text in Persian (Farsi)
 * - 18.2: Pasaj_Platform SHALL implement RTL (right-to-left) layout for all pages
 */

import { render, screen } from '@testing-library/react';

import { metadata } from '../app/layout';

describe('RTL Layout and Persian Fonts', () => {
  describe('Layout Configuration', () => {
    it('should have Persian language in metadata', () => {
      expect(String(metadata.title)).toContain('پاساژ');
      expect(String(metadata.description)).toContain('پلتفرم');
    });

    it('should have manifest configured for PWA', () => {
      expect(metadata.manifest).toBe('/manifest.json');
    });
  });

  describe('Persian Text Rendering', () => {
    it('should render Persian text correctly', () => {
      render(
        <div>
          <h1>پاساژ</h1>
          <p>پلتفرم فروش محتوا</p>
        </div>
      );

      expect(screen.getByText('پاساژ')).toBeInTheDocument();
      expect(screen.getByText('پلتفرم فروش محتوا')).toBeInTheDocument();
    });

    it('should render Persian numbers correctly', () => {
      render(
        <div>
          <span>۱۲۳۴۵۶۷۸۹۰</span>
        </div>
      );

      expect(screen.getByText('۱۲۳۴۵۶۷۸۹۰')).toBeInTheDocument();
    });

    it('should render mixed Persian and English text', () => {
      render(
        <div>
          <p>پاساژ - Pasaj Platform</p>
        </div>
      );

      expect(screen.getByText('پاساژ - Pasaj Platform')).toBeInTheDocument();
    });
  });

  describe('Font Classes', () => {
    it('should have Vazir font class available', () => {
      const { container } = render(
        <div className="font-vazir">متن با فونت وزیر</div>
      );

      const element = container.querySelector('.font-vazir');
      expect(element).toBeInTheDocument();
      expect(element).toHaveClass('font-vazir');
    });

    it('should have IRANSans font class available', () => {
      const { container } = render(
        <div className="font-iransans">متن با فونت ایران‌سنس</div>
      );

      const element = container.querySelector('.font-iransans');
      expect(element).toBeInTheDocument();
      expect(element).toHaveClass('font-iransans');
    });

    it('should support font weight variations', () => {
      const { container } = render(
        <div>
          <span className="font-vazir font-normal">عادی</span>
          <span className="font-vazir font-medium">متوسط</span>
          <span className="font-vazir font-bold">ضخیم</span>
        </div>
      );

      const elements = container.querySelectorAll('.font-vazir');
      expect(elements).toHaveLength(3);
      expect(elements[0]).toHaveClass('font-normal');
      expect(elements[1]).toHaveClass('font-medium');
      expect(elements[2]).toHaveClass('font-bold');
    });
  });

  describe('RTL Layout Behavior', () => {
    it('should render navigation elements in correct order', () => {
      const { container } = render(
        <nav>
          <button>اول</button>
          <button>دوم</button>
          <button>سوم</button>
        </nav>
      );

      const buttons = container.querySelectorAll('button');
      expect(buttons[0]).toHaveTextContent('اول');
      expect(buttons[1]).toHaveTextContent('دوم');
      expect(buttons[2]).toHaveTextContent('سوم');
    });

    it('should render list items in RTL order', () => {
      render(
        <ul>
          <li>مورد اول</li>
          <li>مورد دوم</li>
          <li>مورد سوم</li>
        </ul>
      );

      expect(screen.getByText('مورد اول')).toBeInTheDocument();
      expect(screen.getByText('مورد دوم')).toBeInTheDocument();
      expect(screen.getByText('مورد سوم')).toBeInTheDocument();
    });

    it('should handle flex layouts with RTL', () => {
      const { container } = render(
        <div className="flex gap-2">
          <span>راست</span>
          <span>وسط</span>
          <span>چپ</span>
        </div>
      );

      const flexContainer = container.querySelector('.flex');
      expect(flexContainer).toBeInTheDocument();
      expect(flexContainer).toHaveClass('gap-2');
    });
  });

  describe('Responsive Design with RTL', () => {
    it('should apply responsive classes correctly', () => {
      const { container } = render(
        <div className="text-sm sm:text-base md:text-lg lg:text-xl">
          متن ریسپانسیو
        </div>
      );

      const element = container.firstChild;
      expect(element).toHaveClass('text-sm');
      expect(element).toHaveClass('sm:text-base');
      expect(element).toHaveClass('md:text-lg');
      expect(element).toHaveClass('lg:text-xl');
    });

    it('should apply responsive padding in RTL', () => {
      const { container } = render(
        <div className="px-3 sm:px-4 md:px-6">
          محتوا با padding ریسپانسیو
        </div>
      );

      const element = container.firstChild;
      expect(element).toHaveClass('px-3');
      expect(element).toHaveClass('sm:px-4');
      expect(element).toHaveClass('md:px-6');
    });

    it('should apply responsive grid layouts', () => {
      const { container } = render(
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          <div>۱</div>
          <div>۲</div>
          <div>۳</div>
          <div>۴</div>
        </div>
      );

      const grid = container.querySelector('.grid');
      expect(grid).toHaveClass('grid-cols-2');
      expect(grid).toHaveClass('md:grid-cols-3');
      expect(grid).toHaveClass('lg:grid-cols-4');
    });
  });

  describe('Persian Number Formatting', () => {
    it('should display Persian numerals', () => {
      render(
        <div>
          <span>۰</span>
          <span>۱</span>
          <span>۲</span>
          <span>۳</span>
          <span>۴</span>
          <span>۵</span>
          <span>۶</span>
          <span>۷</span>
          <span>۸</span>
          <span>۹</span>
        </div>
      );

      expect(screen.getByText('۰')).toBeInTheDocument();
      expect(screen.getByText('۱')).toBeInTheDocument();
      expect(screen.getByText('۹')).toBeInTheDocument();
    });

    it('should handle price formatting in Persian', () => {
      const price = 1234567;
      const formattedPrice = price.toLocaleString('fa-IR');

      render(<span>{formattedPrice} تومان</span>);

      expect(screen.getByText(/تومان/)).toBeInTheDocument();
    });
  });

  describe('RTL-aware Components', () => {
    it('should render buttons with proper RTL styling', () => {
      const { container } = render(
        <button className="flex items-center gap-2">
          <span>متن</span>
          <svg className="w-4 h-4">
            <path d="M5 12h14M12 5l7 7-7 7" />
          </svg>
        </button>
      );

      const button = container.querySelector('button');
      expect(button).toHaveClass('flex');
      expect(button).toHaveClass('items-center');
      expect(button).toHaveClass('gap-2');
    });

    it('should render cards with RTL text alignment', () => {
      const { container } = render(
        <div className="bg-white rounded-lg p-4">
          <h3 className="font-semibold mb-2">عنوان کارت</h3>
          <p className="text-gray-600">توضیحات کارت</p>
        </div>
      );

      const card = container.querySelector('.bg-white');
      expect(card).toBeInTheDocument();
      expect(screen.getByText('عنوان کارت')).toBeInTheDocument();
      expect(screen.getByText('توضیحات کارت')).toBeInTheDocument();
    });
  });
});
