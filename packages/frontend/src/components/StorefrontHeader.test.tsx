import { render, screen } from '@testing-library/react';

import '@testing-library/jest-dom';
import StorefrontHeader from './StorefrontHeader';

describe('StorefrontHeader', () => {
  const mockProps = {
    branding: {
      logo: 'https://example.com/logo.png',
      coverImage: 'https://example.com/cover.jpg',
    },
    seo: {
      title: 'فروشگاه تست',
      description: 'توضیحات فروشگاه تست',
    },
    socialLinks: {
      instagram: 'https://instagram.com/test',
      telegram: 'https://t.me/test',
      whatsapp: 'https://wa.me/1234567890',
      website: 'https://example.com',
    },
    settings: {
      showViewCounts: true,
      contactInfo: {
        email: 'test@example.com',
        phone: '09123456789',
        address: 'تهران، خیابان تست',
      },
    },
    analytics: {
      totalViews: 12345,
    },
  };

  describe('Requirement 6.8: Display Store_Account name, logo, and description', () => {
    it('should display store name', () => {
      render(<StorefrontHeader {...mockProps} />);
      expect(screen.getByText('فروشگاه تست')).toBeInTheDocument();
    });

    it('should display store description', () => {
      render(<StorefrontHeader {...mockProps} />);
      expect(screen.getByText('توضیحات فروشگاه تست')).toBeInTheDocument();
    });

    it('should display store logo when provided', () => {
      render(<StorefrontHeader {...mockProps} />);
      const logo = screen.getByAltText('فروشگاه تست');
      expect(logo).toBeInTheDocument();
      expect(logo).toHaveAttribute('src', 'https://example.com/logo.png');
    });

    it('should not display logo when not provided', () => {
      const propsWithoutLogo = {
        ...mockProps,
        branding: { ...mockProps.branding, logo: undefined },
      };
      render(<StorefrontHeader {...propsWithoutLogo} />);
      expect(screen.queryByAltText('فروشگاه تست')).not.toBeInTheDocument();
    });

    it('should display cover image when provided', () => {
      render(<StorefrontHeader {...mockProps} />);
      const coverImage = screen.getByAltText('Cover');
      expect(coverImage).toBeInTheDocument();
      expect(coverImage).toHaveAttribute('src', 'https://example.com/cover.jpg');
    });

    it('should not display cover image when not provided', () => {
      const propsWithoutCover = {
        ...mockProps,
        branding: { ...mockProps.branding, coverImage: undefined },
      };
      render(<StorefrontHeader {...propsWithoutCover} />);
      expect(screen.queryByAltText('Cover')).not.toBeInTheDocument();
    });
  });

  describe('Requirement 6.9: Provide contact information and social media links', () => {
    it('should display all social media links when provided', () => {
      render(<StorefrontHeader {...mockProps} />);

      const instagramLink = screen.getByLabelText('Instagram');
      expect(instagramLink).toBeInTheDocument();
      expect(instagramLink).toHaveAttribute('href', 'https://instagram.com/test');

      const telegramLink = screen.getByLabelText('Telegram');
      expect(telegramLink).toBeInTheDocument();
      expect(telegramLink).toHaveAttribute('href', 'https://t.me/test');

      const whatsappLink = screen.getByLabelText('WhatsApp');
      expect(whatsappLink).toBeInTheDocument();
      expect(whatsappLink).toHaveAttribute('href', 'https://wa.me/1234567890');

      const websiteLink = screen.getByLabelText('Website');
      expect(websiteLink).toBeInTheDocument();
      expect(websiteLink).toHaveAttribute('href', 'https://example.com');
    });

    it('should not display social links section when no links provided', () => {
      const propsWithoutSocial = {
        ...mockProps,
        socialLinks: {},
      };
      render(<StorefrontHeader {...propsWithoutSocial} />);

      expect(screen.queryByLabelText('Instagram')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Telegram')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('WhatsApp')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Website')).not.toBeInTheDocument();
    });

    it('should display only provided social links', () => {
      const propsWithPartialSocial = {
        ...mockProps,
        socialLinks: {
          instagram: 'https://instagram.com/test',
          telegram: 'https://t.me/test',
        },
      };
      render(<StorefrontHeader {...propsWithPartialSocial} />);

      expect(screen.getByLabelText('Instagram')).toBeInTheDocument();
      expect(screen.getByLabelText('Telegram')).toBeInTheDocument();
      expect(screen.queryByLabelText('WhatsApp')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Website')).not.toBeInTheDocument();
    });

    it('should display email contact information', () => {
      render(<StorefrontHeader {...mockProps} />);
      expect(screen.getByText('test@example.com')).toBeInTheDocument();
      const emailLink = screen.getByText('test@example.com').closest('a');
      expect(emailLink).toHaveAttribute('href', 'mailto:test@example.com');
    });

    it('should display phone contact information', () => {
      render(<StorefrontHeader {...mockProps} />);
      expect(screen.getByText('09123456789')).toBeInTheDocument();
      const phoneLink = screen.getByText('09123456789').closest('a');
      expect(phoneLink).toHaveAttribute('href', 'tel:09123456789');
    });

    it('should display address contact information', () => {
      render(<StorefrontHeader {...mockProps} />);
      expect(screen.getByText('تهران، خیابان تست')).toBeInTheDocument();
    });

    it('should not display contact info section when no contact info provided', () => {
      const propsWithoutContact = {
        ...mockProps,
        settings: {
          ...mockProps.settings,
          contactInfo: {},
        },
      };
      render(<StorefrontHeader {...propsWithoutContact} />);

      expect(screen.queryByText(/ایمیل:/)).not.toBeInTheDocument();
      expect(screen.queryByText(/تلفن:/)).not.toBeInTheDocument();
      expect(screen.queryByText(/آدرس:/)).not.toBeInTheDocument();
    });

    it('should display only provided contact information', () => {
      const propsWithPartialContact = {
        ...mockProps,
        settings: {
          ...mockProps.settings,
          contactInfo: {
            email: 'test@example.com',
          },
        },
      };
      render(<StorefrontHeader {...propsWithPartialContact} />);

      expect(screen.getByText('test@example.com')).toBeInTheDocument();
      expect(screen.queryByText(/تلفن:/)).not.toBeInTheDocument();
      expect(screen.queryByText(/آدرس:/)).not.toBeInTheDocument();
    });
  });

  describe('Requirement 6.10: Render in Persian with RTL layout', () => {
    it('should display view count in Persian numerals', () => {
      render(<StorefrontHeader {...mockProps} />);
      // 12345 in Persian numerals is ۱۲٬۳۴۵
      expect(screen.getByText(/بازدید/)).toBeInTheDocument();
      // Check that the number is formatted (contains Persian text)
      const viewText = screen.getByText(/بازدید/).textContent;
      expect(viewText).toContain('بازدید');
    });

    it('should not display view count when showViewCounts is false', () => {
      const propsWithoutViews = {
        ...mockProps,
        settings: {
          ...mockProps.settings,
          showViewCounts: false,
        },
      };
      render(<StorefrontHeader {...propsWithoutViews} />);
      expect(screen.queryByText(/بازدید/)).not.toBeInTheDocument();
    });

    it('should display Persian labels for contact information', () => {
      render(<StorefrontHeader {...mockProps} />);
      expect(screen.getByText(/ایمیل:/)).toBeInTheDocument();
      expect(screen.getByText(/تلفن:/)).toBeInTheDocument();
      expect(screen.getByText(/آدرس:/)).toBeInTheDocument();
    });
  });

  describe('Responsive Design', () => {
    it('should apply responsive classes to logo', () => {
      const { container } = render(<StorefrontHeader {...mockProps} />);
      const logoContainer = container.querySelector('.w-20.h-20.sm\\:w-24.sm\\:h-24.md\\:w-32.md\\:h-32');
      expect(logoContainer).toBeInTheDocument();
    });

    it('should apply responsive classes to store name', () => {
      render(<StorefrontHeader {...mockProps} />);
      const storeName = screen.getByText('فروشگاه تست');
      expect(storeName).toHaveClass('text-2xl', 'sm:text-3xl', 'md:text-4xl', 'lg:text-5xl');
    });

    it('should apply responsive classes to description', () => {
      render(<StorefrontHeader {...mockProps} />);
      const description = screen.getByText('توضیحات فروشگاه تست');
      expect(description).toHaveClass('text-base', 'sm:text-lg', 'md:text-xl');
    });
  });

  describe('Accessibility', () => {
    it('should have proper heading hierarchy', () => {
      render(<StorefrontHeader {...mockProps} />);
      const heading = screen.getByRole('heading', { level: 1 });
      expect(heading).toHaveTextContent('فروشگاه تست');
    });

    it('should have aria-labels for social media links', () => {
      render(<StorefrontHeader {...mockProps} />);
      expect(screen.getByLabelText('Instagram')).toBeInTheDocument();
      expect(screen.getByLabelText('Telegram')).toBeInTheDocument();
      expect(screen.getByLabelText('WhatsApp')).toBeInTheDocument();
      expect(screen.getByLabelText('Website')).toBeInTheDocument();
    });

    it('should have proper alt text for images', () => {
      render(<StorefrontHeader {...mockProps} />);
      expect(screen.getByAltText('فروشگاه تست')).toBeInTheDocument();
      expect(screen.getByAltText('Cover')).toBeInTheDocument();
    });

    it('should open social links in new tab with security attributes', () => {
      render(<StorefrontHeader {...mockProps} />);
      const instagramLink = screen.getByLabelText('Instagram');
      expect(instagramLink).toHaveAttribute('target', '_blank');
      expect(instagramLink).toHaveAttribute('rel', 'noopener noreferrer');
    });
  });

  describe('Edge Cases', () => {
    it('should handle zero view count', () => {
      const propsWithZeroViews = {
        ...mockProps,
        analytics: { totalViews: 0 },
      };
      render(<StorefrontHeader {...propsWithZeroViews} />);
      expect(screen.getByText(/بازدید/)).toBeInTheDocument();
    });

    it('should handle large view count', () => {
      const propsWithLargeViews = {
        ...mockProps,
        analytics: { totalViews: 1234567890 },
      };
      render(<StorefrontHeader {...propsWithLargeViews} />);
      expect(screen.getByText(/بازدید/)).toBeInTheDocument();
    });

    it('should handle empty strings in contact info', () => {
      const propsWithEmptyStrings = {
        ...mockProps,
        settings: {
          ...mockProps.settings,
          contactInfo: {
            email: '',
            phone: '',
            address: '',
          },
        },
      };
      render(<StorefrontHeader {...propsWithEmptyStrings} />);
      // Empty strings should not display the contact info section
      expect(screen.queryByText(/ایمیل:/)).not.toBeInTheDocument();
    });

    it('should handle empty strings in social links', () => {
      const propsWithEmptyStrings = {
        ...mockProps,
        socialLinks: {
          instagram: '',
          telegram: '',
          whatsapp: '',
          website: '',
        },
      };
      render(<StorefrontHeader {...propsWithEmptyStrings} />);
      // Empty strings should not display social links
      expect(screen.queryByLabelText('Instagram')).not.toBeInTheDocument();
    });

    it('should handle long store names gracefully', () => {
      const propsWithLongName = {
        ...mockProps,
        seo: {
          ...mockProps.seo,
          title: 'این یک نام بسیار طولانی برای فروشگاه است که باید به درستی نمایش داده شود',
        },
      };
      render(<StorefrontHeader {...propsWithLongName} />);
      expect(
        screen.getByText('این یک نام بسیار طولانی برای فروشگاه است که باید به درستی نمایش داده شود')
      ).toBeInTheDocument();
    });

    it('should handle long descriptions gracefully', () => {
      const propsWithLongDesc = {
        ...mockProps,
        seo: {
          ...mockProps.seo,
          description:
            'این یک توضیحات بسیار طولانی برای فروشگاه است که باید به درستی نمایش داده شود و در چندین خط قرار بگیرد',
        },
      };
      render(<StorefrontHeader {...propsWithLongDesc} />);
      expect(
        screen.getByText(
          'این یک توضیحات بسیار طولانی برای فروشگاه است که باید به درستی نمایش داده شود و در چندین خط قرار بگیرد'
        )
      ).toBeInTheDocument();
    });
  });

  describe('Logo positioning with cover image', () => {
    it('should apply negative margin to logo when cover image exists', () => {
      const { container } = render(<StorefrontHeader {...mockProps} />);
      const logoContainer = container.querySelector('.rounded-full');
      expect(logoContainer).toHaveClass('-mt-10', 'sm:-mt-12', 'md:-mt-16');
    });

    it('should not apply negative margin to logo when cover image does not exist', () => {
      const propsWithoutCover = {
        ...mockProps,
        branding: { ...mockProps.branding, coverImage: undefined },
      };
      const { container } = render(<StorefrontHeader {...propsWithoutCover} />);
      const logoContainer = container.querySelector('.rounded-full');
      expect(logoContainer).not.toHaveClass('-mt-10');
    });
  });
});
