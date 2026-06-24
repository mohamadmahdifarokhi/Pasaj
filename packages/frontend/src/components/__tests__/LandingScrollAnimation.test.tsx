import { render, screen } from '@testing-library/react';

import LandingScrollAnimation, {
  getResponsiveContainerHeight,
  getPreloadBatchSize,
} from '../LandingScrollAnimation';

describe('LandingScrollAnimation Component', () => {
  beforeEach(() => {
    // Mock window.Image
    global.Image = class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      src = '';
      naturalWidth = 1920;
      naturalHeight = 1080;
      constructor() {
        setTimeout(() => {
          if (this.onload) {
            this.onload();
          }
        }, 0);
      }
    } as any;

    // Mock canvas context
    HTMLCanvasElement.prototype.getContext = jest.fn().mockReturnValue({
      clearRect: jest.fn(),
      drawImage: jest.fn(),
    });

    // Default to desktop viewport
    Object.defineProperty(window, 'innerWidth', { value: 1280, writable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, writable: true });
    Object.defineProperty(window, 'devicePixelRatio', { value: 1, writable: true });
  });

  it('renders the animation container', () => {
    render(<LandingScrollAnimation />);
    expect(screen.getByText('در حال بارگذاری...')).toBeInTheDocument();
  });

  it('displays scroll indicator on first frame', async () => {
    render(<LandingScrollAnimation />);
    await new Promise(resolve => setTimeout(resolve, 100));
    const scrollIndicator = screen.getByText('برای مشاهده اسکرول کنید');
    expect(scrollIndicator).toBeInTheDocument();
  });

  it('displays frame counter', async () => {
    render(<LandingScrollAnimation />);
    await new Promise(resolve => setTimeout(resolve, 100));
    expect(screen.getByText(/فریم \d+ از \d+/)).toBeInTheDocument();
  });

  it('renders content section after animation with Persian text', () => {
    render(<LandingScrollAnimation />);
    expect(screen.getByText('پاساژ')).toBeInTheDocument();
    expect(screen.getByText(/پلتفرم هوشمند فروش برای فروشگاه‌های اینستاگرامی/)).toBeInTheDocument();
  });

  it('renders a canvas element for frame display', () => {
    const { container } = render(<LandingScrollAnimation />);
    const canvas = container.querySelector('canvas');
    expect(canvas).toBeInTheDocument();
  });

  it('accepts custom totalFrames prop', () => {
    render(<LandingScrollAnimation totalFrames={100} />);
    expect(screen.getByText(/فریم \d+ از 100/)).toBeInTheDocument();
  });

  it('has correct container height for desktop viewport', () => {
    Object.defineProperty(window, 'innerWidth', { value: 1280, writable: true });
    const { container } = render(<LandingScrollAnimation />);
    const animationContainer = container.querySelector('[style*="height"]');
    expect(animationContainer).toHaveStyle({ height: '500vh' });
  });

  it('uses sticky positioning for the animation frame', () => {
    const { container } = render(<LandingScrollAnimation />);
    const stickyElement = container.querySelector('.sticky');
    expect(stickyElement).toBeInTheDocument();
  });

  it('renders CTA button linking to registration', () => {
    render(<LandingScrollAnimation />);
    const ctaButton = screen.getByText('همین الان شروع کنید');
    expect(ctaButton).toBeInTheDocument();
    expect(ctaButton.closest('a')).toHaveAttribute('href', '/register');
  });

  it('applies touch-action pan-y for smooth mobile scrolling', () => {
    const { container } = render(<LandingScrollAnimation />);
    const stickyElement = container.querySelector('.sticky');
    expect(stickyElement).toBeInTheDocument();
    // React applies inline styles as properties on the element's style object
    expect((stickyElement as HTMLElement)?.style.touchAction).toBe('pan-y');
  });

  it('applies RTL direction to the root container', () => {
    const { container } = render(<LandingScrollAnimation />);
    const rootDiv = container.firstElementChild as HTMLElement;
    expect(rootDiv).toHaveAttribute('dir', 'rtl');
    expect(rootDiv).toHaveAttribute('lang', 'fa');
  });

  it('applies Persian font classes to the component', () => {
    const { container } = render(<LandingScrollAnimation />);
    const rootDiv = container.firstElementChild as HTMLElement;
    expect(rootDiv.className).toContain('font-vazir');
  });

  it('uses dir="ltr" on canvas container to prevent animation mirroring', () => {
    const { container } = render(<LandingScrollAnimation />);
    const canvasWrapper = container.querySelector('canvas')?.parentElement;
    expect(canvasWrapper).toHaveAttribute('dir', 'ltr');
  });

  it('renders feature highlights in Persian', () => {
    render(<LandingScrollAnimation />);
    expect(screen.getByText('آپلود خودکار')).toBeInTheDocument();
    expect(screen.getByText('فروشگاه اختصاصی')).toBeInTheDocument();
    expect(screen.getByText('دسترسی همیشگی')).toBeInTheDocument();
  });

  it('renders content section with RTL direction', () => {
    const { container } = render(<LandingScrollAnimation />);
    const section = container.querySelector('section');
    expect(section).toHaveAttribute('dir', 'rtl');
    expect(section).toHaveAttribute('lang', 'fa');
  });

  it('uses IRANSans font for headings', () => {
    render(<LandingScrollAnimation />);
    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading.className).toContain('font-iransans');
  });
});

describe('getResponsiveContainerHeight', () => {
  it('returns 300vh for mobile viewports (<640px)', () => {
    expect(getResponsiveContainerHeight(320)).toBe('300vh');
    expect(getResponsiveContainerHeight(375)).toBe('300vh');
    expect(getResponsiveContainerHeight(414)).toBe('300vh');
    expect(getResponsiveContainerHeight(639)).toBe('300vh');
  });

  it('returns 400vh for tablet viewports (640-1023px)', () => {
    expect(getResponsiveContainerHeight(640)).toBe('400vh');
    expect(getResponsiveContainerHeight(768)).toBe('400vh');
    expect(getResponsiveContainerHeight(1023)).toBe('400vh');
  });

  it('returns 500vh for desktop viewports (>=1024px)', () => {
    expect(getResponsiveContainerHeight(1024)).toBe('500vh');
    expect(getResponsiveContainerHeight(1280)).toBe('500vh');
    expect(getResponsiveContainerHeight(1920)).toBe('500vh');
  });
});

describe('getPreloadBatchSize', () => {
  it('returns 3 for mobile devices', () => {
    expect(getPreloadBatchSize(true)).toBe(3);
  });

  it('returns 5 for non-mobile devices', () => {
    expect(getPreloadBatchSize(false)).toBe(5);
  });
});
