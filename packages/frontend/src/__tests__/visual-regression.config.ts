/**
 * Visual Regression Testing Configuration
 * Requirements: 6.3 - Test responsive design across various screen sizes
 *
 * This configuration defines viewport sizes and test scenarios
 * for visual regression testing of the responsive layout.
 */

export const viewportSizes = {
  // Mobile devices
  mobile: {
    small: { width: 320, height: 568, name: 'iPhone SE (1st gen)' },
    medium: { width: 375, height: 667, name: 'iPhone 8' },
    large: { width: 414, height: 896, name: 'iPhone 11 Pro Max' },
    android: { width: 360, height: 640, name: 'Android (typical)' },
  },

  // Tablet devices
  tablet: {
    portrait: { width: 768, height: 1024, name: 'iPad Portrait' },
    landscape: { width: 1024, height: 768, name: 'iPad Landscape' },
    pro: { width: 1024, height: 1366, name: 'iPad Pro 12.9"' },
  },

  // Desktop devices
  desktop: {
    hd: { width: 1280, height: 720, name: 'HD (720p)' },
    fhd: { width: 1920, height: 1080, name: 'Full HD (1080p)' },
    qhd: { width: 2560, height: 1440, name: 'QHD (1440p)' },
    uhd: { width: 3840, height: 2160, name: '4K UHD' },
  },
};

export const testScenarios = [
  {
    name: 'Storefront Header',
    description: 'Test header responsiveness with logo, title, and social links',
    elements: ['logo', 'title', 'description', 'social-links', 'contact-info'],
  },
  {
    name: 'Content Grid',
    description: 'Test content grid layout at different breakpoints',
    elements: ['grid-container', 'content-items', 'thumbnails', 'product-tags'],
  },
  {
    name: 'Content Modal',
    description: 'Test modal display on different screen sizes',
    elements: ['modal-overlay', 'media-container', 'content-info', 'product-list'],
  },
  {
    name: 'Touch Interactions',
    description: 'Test touch target sizes and spacing',
    elements: ['buttons', 'links', 'product-tags', 'close-button'],
  },
  {
    name: 'Typography',
    description: 'Test font sizes and line heights across breakpoints',
    elements: ['headings', 'body-text', 'captions', 'labels'],
  },
];

export const breakpoints = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
};

export const touchTargetMinimum = 44; // pixels (WCAG 2.1 Level AAA)

export const performanceTargets = {
  loadTime3G: 2000, // ms - Requirement 6.5
  itemsPerPage: 20, // Requirement 6.6
  revalidateInterval: 60, // seconds
};

export const accessibilityRequirements = {
  minFontSize: 16, // pixels (prevents zoom on iOS)
  minTouchTarget: 44, // pixels
  minSpacing: 8, // pixels between touch targets
  maxLineLength: 80, // characters for readability
};
