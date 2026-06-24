/**
 * Tests for BrandingPreview Component
 *
 * Validates:
 * - 25.9: Preview branding changes before applying them
 */

import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';

import { BrandingConfig } from './BrandingCustomizer';
import BrandingPreview from './BrandingPreview';

const defaultBranding: BrandingConfig = {
  logo: '',
  coverImage: '',
  favicon: '',
  customFont: '',
  brandPrimaryColor: '#0ea5e9',
  brandSecondaryColor: '#10b981',
  showPoweredBy: true,
};

describe('BrandingPreview', () => {
  it('renders preview region with correct aria label', () => {
    render(<BrandingPreview branding={defaultBranding} />);
    expect(screen.getByRole('region', { name: 'پیش‌نمایش برندینگ' })).toBeInTheDocument();
  });

  it('shows "Powered by Pasaj" footer when showPoweredBy is true', () => {
    render(<BrandingPreview branding={{ ...defaultBranding, showPoweredBy: true }} />);
    expect(screen.getByText('پاساژ')).toBeInTheDocument();
  });

  it('hides "Powered by Pasaj" footer when showPoweredBy is false', () => {
    render(<BrandingPreview branding={{ ...defaultBranding, showPoweredBy: false }} />);
    expect(screen.getByText(/فوتر «ساخته شده با پاساژ» مخفی شده/)).toBeInTheDocument();
  });

  it('applies primary color to store name', () => {
    const branding = { ...defaultBranding, brandPrimaryColor: '#FF0000' };
    render(<BrandingPreview branding={branding} />);

    const storeName = screen.getByText('نام فروشگاه');
    expect(storeName).toHaveStyle({ color: '#FF0000' });
  });

  it('applies primary color to sample button', () => {
    const branding = { ...defaultBranding, brandPrimaryColor: '#FF0000' };
    render(<BrandingPreview branding={branding} />);

    const primaryButton = screen.getByText('دکمه نمونه');
    expect(primaryButton).toHaveStyle({ backgroundColor: '#FF0000' });
  });

  it('applies secondary color to secondary button', () => {
    const branding = { ...defaultBranding, brandSecondaryColor: '#00FF00' };
    render(<BrandingPreview branding={branding} />);

    const secondaryButton = screen.getByText('دکمه ثانویه');
    expect(secondaryButton).toHaveStyle({ backgroundColor: '#00FF00' });
  });

  it('displays logo image when logo URL is provided', () => {
    const branding = { ...defaultBranding, logo: 'https://example.com/logo.png' };
    render(<BrandingPreview branding={branding} />);

    const logoImg = screen.getByAltText('پیش‌نمایش لوگو');
    expect(logoImg).toBeInTheDocument();
    expect(logoImg).toHaveAttribute('src', 'https://example.com/logo.png');
  });

  it('shows placeholder when no logo is provided', () => {
    render(<BrandingPreview branding={defaultBranding} />);
    expect(screen.getByText('لوگو')).toBeInTheDocument();
  });

  it('displays cover image when URL is provided', () => {
    const branding = { ...defaultBranding, coverImage: 'https://example.com/cover.jpg' };
    render(<BrandingPreview branding={branding} />);

    const coverImg = screen.getByAltText('پیش‌نمایش تصویر کاور');
    expect(coverImg).toBeInTheDocument();
    expect(coverImg).toHaveAttribute('src', 'https://example.com/cover.jpg');
  });

  it('shows gradient placeholder when no cover image is provided', () => {
    render(<BrandingPreview branding={defaultBranding} />);
    expect(screen.getByText('تصویر کاور')).toBeInTheDocument();
  });

  it('displays favicon preview when URL is provided', () => {
    const branding = { ...defaultBranding, favicon: 'https://example.com/favicon.ico' };
    render(<BrandingPreview branding={branding} />);

    const faviconImg = screen.getByAltText('پیش‌نمایش فاوآیکون');
    expect(faviconImg).toBeInTheDocument();
    expect(faviconImg).toHaveAttribute('src', 'https://example.com/favicon.ico');
  });

  it('does not display favicon section when no URL is provided', () => {
    render(<BrandingPreview branding={defaultBranding} />);
    expect(screen.queryByAltText('پیش‌نمایش فاوآیکون')).not.toBeInTheDocument();
  });

  it('displays custom font name in footer', () => {
    const branding = { ...defaultBranding, customFont: 'IRANSans' };
    render(<BrandingPreview branding={branding} />);

    expect(screen.getByText('فونت: IRANSans')).toBeInTheDocument();
  });

  it('displays default font name when no custom font is set', () => {
    render(<BrandingPreview branding={defaultBranding} />);
    expect(screen.getByText('فونت: پیش‌فرض (وزیر)')).toBeInTheDocument();
  });

  it('applies custom font family to the preview container', () => {
    const branding = { ...defaultBranding, customFont: 'Shabnam' };
    const { container } = render(<BrandingPreview branding={branding} />);

    const previewRegion = container.querySelector('[role="region"]');
    expect(previewRegion).toHaveStyle({ fontFamily: 'Shabnam, Tahoma, sans-serif' });
  });

  it('renders content grid placeholders', () => {
    render(<BrandingPreview branding={defaultBranding} />);
    // Should have 6 grid items (aspect-square elements)
    const gridItems = document.querySelectorAll('.aspect-square');
    expect(gridItems.length).toBe(6);
  });
});
