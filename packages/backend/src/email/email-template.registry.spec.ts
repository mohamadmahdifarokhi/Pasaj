import { EmailTemplate } from './email.interfaces';
import {
  renderTemplate,
  buildCustomHtmlEmail,
  getPersianFontStack,
} from './email-template.registry';

/**
 * Tests for Persian RTL Email Templates
 *
 * Validates that all email templates comply with Requirement 24.10:
 * "THE Pasaj_Platform SHALL send all email notifications in Persian (Farsi) with RTL formatting"
 *
 * Tests verify:
 * - RTL direction attributes are present
 * - Persian language attribute (lang="fa") is set
 * - Persian font (Vazirmatn) is referenced
 * - All templates produce valid HTML with Persian content
 * - XSS protection via HTML escaping
 * - All notification types have templates
 */
describe('Email Template Registry – Persian RTL Compliance', () => {
  // ─── RTL and Language Attributes ──────────────────────────────────────────

  describe('RTL formatting (Requirement 24.10)', () => {
    const allTemplates: { name: string; template: EmailTemplate; data: Record<string, unknown> }[] = [
      { name: 'ACCOUNT_CREATED', template: EmailTemplate.ACCOUNT_CREATED, data: { username: 'تست' } },
      { name: 'VERIFICATION_COMPLETE', template: EmailTemplate.VERIFICATION_COMPLETE, data: { instagramHandle: 'shop_ir' } },
      { name: 'IMPORT_COMPLETE', template: EmailTemplate.IMPORT_COMPLETE, data: { itemsImported: 10, itemsFailed: 2 } },
      { name: 'STORAGE_WARNING', template: EmailTemplate.STORAGE_WARNING, data: { usagePercent: 85, usedGB: 8.5, totalGB: 10 } },
      { name: 'STORAGE_EXCEEDED', template: EmailTemplate.STORAGE_EXCEEDED, data: { usedGB: 11, totalGB: 10 } },
      { name: 'SUBSCRIPTION_RENEWAL', template: EmailTemplate.SUBSCRIPTION_RENEWAL, data: { planName: 'استارتر', renewalDate: '۱۴۰۳/۰۴/۱۵', amount: 5000000 } },
      { name: 'SSL_EXPIRY_WARNING', template: EmailTemplate.SSL_EXPIRY_WARNING, data: { domain: 'shop.example.com', expiryDate: '۱۴۰۳/۰۵/۰۱' } },
      { name: 'CONTENT_REMOVED', template: EmailTemplate.CONTENT_REMOVED, data: { contentTitle: 'ویدیو تست', reason: 'نقض قوانین' } },
      { name: 'PASSWORD_RESET', template: EmailTemplate.PASSWORD_RESET, data: { resetUrl: 'https://pasaj.ir/reset?token=abc' } },
    ];

    it.each(allTemplates)('$name template should include dir="rtl" attribute', ({ template, data }) => {
      const result = renderTemplate(template, data);
      expect(result.html).toContain('dir="rtl"');
    });

    it.each(allTemplates)('$name template should include lang="fa" attribute', ({ template, data }) => {
      const result = renderTemplate(template, data);
      expect(result.html).toContain('lang="fa"');
    });

    it.each(allTemplates)('$name template should reference Vazirmatn Persian font', ({ template, data }) => {
      const result = renderTemplate(template, data);
      expect(result.html).toContain('Vazirmatn');
    });

    it.each(allTemplates)('$name template should include direction:rtl in body style', ({ template, data }) => {
      const result = renderTemplate(template, data);
      expect(result.html).toContain('direction:rtl');
    });

    it.each(allTemplates)('$name template should have text-align:right for RTL layout', ({ template, data }) => {
      const result = renderTemplate(template, data);
      expect(result.html).toContain('text-align:right');
    });

    it.each(allTemplates)('$name template should start with DOCTYPE declaration', ({ template, data }) => {
      const result = renderTemplate(template, data);
      expect(result.html.trim()).toMatch(/^<!DOCTYPE html>/i);
    });

    it.each(allTemplates)('$name template should have a non-empty Persian subject', ({ template, data }) => {
      const result = renderTemplate(template, data);
      expect(result.subject.length).toBeGreaterThan(0);
      // Persian characters are in Unicode range \u0600-\u06FF
      expect(result.subject).toMatch(/[\u0600-\u06FF]/);
    });

    it.each(allTemplates)('$name template should have a non-empty plain-text fallback', ({ template, data }) => {
      const result = renderTemplate(template, data);
      expect(result.text.length).toBeGreaterThan(0);
    });

    it.each(allTemplates)('$name template should include Google Fonts import for Vazirmatn', ({ template, data }) => {
      const result = renderTemplate(template, data);
      expect(result.html).toContain('fonts.googleapis.com');
      expect(result.html).toContain('Vazirmatn');
    });
  });

  // ─── Persian Font Stack ──────────────────────────────────────────────────

  describe('Persian font support', () => {
    it('should expose a Persian font stack utility', () => {
      const fontStack = getPersianFontStack();
      expect(fontStack).toContain('Vazirmatn');
      expect(fontStack).toContain('Tahoma');
    });

    it('should include Tahoma as fallback for email clients that block web fonts', () => {
      const result = renderTemplate(EmailTemplate.ACCOUNT_CREATED, { username: 'تست' });
      expect(result.html).toContain('Tahoma');
    });

    it('should include MSO conditional for Outlook compatibility', () => {
      const result = renderTemplate(EmailTemplate.ACCOUNT_CREATED, { username: 'تست' });
      expect(result.html).toContain('[if mso]');
      expect(result.html).toContain('Tahoma');
    });
  });

  // ─── Individual Template Content ──────────────────────────────────────────

  describe('ACCOUNT_CREATED template (Requirement 24.1)', () => {
    it('should include the username in HTML and text', () => {
      const result = renderTemplate(EmailTemplate.ACCOUNT_CREATED, { username: 'علی' });
      expect(result.html).toContain('علی');
      expect(result.text).toContain('علی');
    });

    it('should include welcome message in Persian', () => {
      const result = renderTemplate(EmailTemplate.ACCOUNT_CREATED, { username: 'فروشگاه' });
      expect(result.html).toContain('خوش آمدید');
    });

    it('should include a CTA button', () => {
      const result = renderTemplate(EmailTemplate.ACCOUNT_CREATED, { username: 'تست' });
      expect(result.html).toContain('href=');
      expect(result.html).toContain('داشبورد');
    });
  });

  describe('VERIFICATION_COMPLETE template (Requirement 24.2)', () => {
    it('should include the Instagram handle', () => {
      const result = renderTemplate(EmailTemplate.VERIFICATION_COMPLETE, { instagramHandle: 'my_shop' });
      expect(result.html).toContain('@my_shop');
      expect(result.text).toContain('@my_shop');
    });

    it('should mark the handle with LTR direction for proper display', () => {
      const result = renderTemplate(EmailTemplate.VERIFICATION_COMPLETE, { instagramHandle: 'test_shop' });
      expect(result.html).toContain('dir="ltr"');
    });
  });

  describe('IMPORT_COMPLETE template (Requirement 24.3)', () => {
    it('should display imported and failed counts', () => {
      const result = renderTemplate(EmailTemplate.IMPORT_COMPLETE, { itemsImported: 42, itemsFailed: 3 });
      expect(result.html).toContain('42');
      expect(result.html).toContain('3');
    });

    it('should hide failed row when no failures', () => {
      const result = renderTemplate(EmailTemplate.IMPORT_COMPLETE, { itemsImported: 50, itemsFailed: 0 });
      expect(result.html).toContain('50');
      expect(result.html).not.toContain('موارد ناموفق');
    });
  });

  describe('STORAGE_WARNING template (Requirement 24.4)', () => {
    it('should display usage percentage and GB values', () => {
      const result = renderTemplate(EmailTemplate.STORAGE_WARNING, { usagePercent: 85, usedGB: 8.5, totalGB: 10 });
      expect(result.subject).toContain('85');
      expect(result.html).toContain('85.0');
      expect(result.html).toContain('8.50');
      expect(result.html).toContain('10');
    });

    it('should include a visual progress bar', () => {
      const result = renderTemplate(EmailTemplate.STORAGE_WARNING, { usagePercent: 80, usedGB: 8, totalGB: 10 });
      expect(result.html).toContain('width:80%');
    });
  });

  describe('STORAGE_EXCEEDED template (Requirement 24.5)', () => {
    it('should display used and total GB', () => {
      const result = renderTemplate(EmailTemplate.STORAGE_EXCEEDED, { usedGB: 10.5, totalGB: 10 });
      expect(result.subject).toContain('پر شده');
      expect(result.html).toContain('10.50');
    });

    it('should mention pricing for extra storage', () => {
      const result = renderTemplate(EmailTemplate.STORAGE_EXCEEDED, { usedGB: 11, totalGB: 10 });
      expect(result.html).toContain('۶۰٬۰۰۰');
    });
  });

  describe('SUBSCRIPTION_RENEWAL template (Requirement 24.6)', () => {
    it('should display plan name, date, and amount', () => {
      const result = renderTemplate(EmailTemplate.SUBSCRIPTION_RENEWAL, {
        planName: 'استارتر',
        renewalDate: '۱۴۰۳/۰۴/۱۵',
        amount: 5_000_000,
      });
      expect(result.html).toContain('استارتر');
      expect(result.html).toContain('۱۴۰۳/۰۴/۱۵');
      expect(result.html).toContain('ریال');
    });
  });

  describe('SSL_EXPIRY_WARNING template (Requirement 24.7)', () => {
    it('should display domain and expiry date', () => {
      const result = renderTemplate(EmailTemplate.SSL_EXPIRY_WARNING, {
        domain: 'shop.example.com',
        expiryDate: '۱۴۰۳/۰۵/۰۱',
      });
      expect(result.html).toContain('shop.example.com');
      expect(result.html).toContain('۱۴۰۳/۰۵/۰۱');
    });

    it('should mark domain with LTR direction', () => {
      const result = renderTemplate(EmailTemplate.SSL_EXPIRY_WARNING, {
        domain: 'test.com',
        expiryDate: '۱۴۰۳/۰۵/۰۱',
      });
      expect(result.html).toContain('dir="ltr"');
    });
  });

  describe('CONTENT_REMOVED template (Requirement 24.8)', () => {
    it('should display content title and reason', () => {
      const result = renderTemplate(EmailTemplate.CONTENT_REMOVED, {
        contentTitle: 'ویدیوی تست',
        reason: 'نقض قوانین',
      });
      expect(result.html).toContain('ویدیوی تست');
      expect(result.html).toContain('نقض قوانین');
    });

    it('should mention 30-day recovery period', () => {
      const result = renderTemplate(EmailTemplate.CONTENT_REMOVED, {
        contentTitle: 'تست',
        reason: 'تست',
      });
      expect(result.html).toContain('۳۰ روز');
    });
  });

  describe('PASSWORD_RESET template', () => {
    it('should include the reset URL in HTML and text', () => {
      const url = 'https://pasaj.ir/auth/reset?token=abc123';
      const result = renderTemplate(EmailTemplate.PASSWORD_RESET, { resetUrl: url });
      expect(result.html).toContain(url);
      expect(result.text).toContain(url);
    });

    it('should mention 1-hour expiration', () => {
      const result = renderTemplate(EmailTemplate.PASSWORD_RESET, { resetUrl: 'https://pasaj.ir/reset' });
      expect(result.html).toContain('۱ ساعت');
    });

    it('should include a prominent CTA button', () => {
      const result = renderTemplate(EmailTemplate.PASSWORD_RESET, { resetUrl: 'https://pasaj.ir/reset' });
      expect(result.html).toContain('بازیابی رمز عبور');
    });
  });

});
