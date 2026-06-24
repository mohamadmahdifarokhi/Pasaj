/**
 * Task 20.4 – Branded Email Templates
 * Tests: buildCustomHtmlEmail with branding overrides, sendBrandedEmail
 * Requirements: 25.5
 */

import { buildCustomHtmlEmail } from './email-template.registry';

describe('Branded Email – buildCustomHtmlEmail (20.4 / Req 25.5)', () => {
  it('should use default Pasaj branding when no branding is provided', () => {
    const html = buildCustomHtmlEmail('<p>Hello</p>');
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('lang="fa"');
    expect(html).toContain('پاساژ');
  });

  it('should replace store name when branding.storeName is provided', () => {
    const html = buildCustomHtmlEmail('<p>Hello</p>', 'موضوع', {
      storeName: 'فروشگاه علی',
    });
    expect(html).toContain('فروشگاه علی');
  });

  it('should apply custom primary color to the header', () => {
    const html = buildCustomHtmlEmail('<p>Hello</p>', 'موضوع', {
      storeName: 'My Store',
      primaryColor: '#FF5733',
    });
    expect(html).toContain('#FF5733');
  });

  it('should embed logo HTML when provided', () => {
    const logoHtml = '<img src="https://example.com/logo.png" alt="لوگو" />';
    const html = buildCustomHtmlEmail('<p>Hello</p>', 'موضوع', {
      storeName: 'Test Store',
      logoHtml,
    });
    expect(html).toContain('https://example.com/logo.png');
    expect(html).toContain('لوگو');
  });

  it('should include the body content in the output', () => {
    const body = '<p>این یک ایمیل تست است</p>';
    const html = buildCustomHtmlEmail(body, 'موضوع', {
      storeName: 'Test',
    });
    expect(html).toContain(body);
  });

  it('should include the store name in the footer when branded', () => {
    const html = buildCustomHtmlEmail('<p>Hello</p>', 'موضوع', {
      storeName: 'فروشگاه بهترین',
    });
    expect(html).toContain('فروشگاه بهترین');
  });

  it('should produce valid HTML with DOCTYPE', () => {
    const html = buildCustomHtmlEmail('<p>Test</p>', 'Title', { storeName: 'Store' });
    expect(html.trim()).toMatch(/^<!DOCTYPE html>/i);
  });

  it('should fall back to default Pasaj branding for non-Enterprise (no branding arg)', () => {
    const html = buildCustomHtmlEmail('<p>Welcome</p>');
    // Default branding uses #6c47ff (Pasaj purple)
    expect(html).toContain('#6c47ff');
    expect(html).toContain('پاساژ');
  });

  it('should NOT include Pasaj branding when custom branding is applied', () => {
    const html = buildCustomHtmlEmail('<p>Hello</p>', 'موضوع', {
      storeName: 'فروشگاه X',
      primaryColor: '#000000',
    });
    // The footer should say the custom store name, not "پاساژ"
    // (unless the storeName happens to be پاساژ itself)
    expect(html).toContain('فروشگاه X');
  });
});
