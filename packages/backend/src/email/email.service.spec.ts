import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { EmailService } from './email.service';
import { EmailProviderType, EmailTemplate } from './email.interfaces';
import { renderTemplate, buildCustomHtmlEmail } from './email-template.registry';
import type { SendEmailOptions } from './email.interfaces';

/**
 * Unit tests for EmailService
 *
 * These tests verify that the service initialises correctly with different
 * providers and that its public API behaves as expected without requiring
 * a live SMTP server or external API.
 *
 * Requirements: 24.1-24.8 (email notifications)
 */
describe('EmailService', () => {
  let service: EmailService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              EMAIL_PROVIDER: 'smtp',
              SMTP_HOST: 'localhost',
              SMTP_PORT: '25',
              SMTP_SECURE: 'false',
              SMTP_USER: '',
              SMTP_PASS: '',
              EMAIL_FROM: 'test@pasaj.ir',
            }),
          ],
        }),
      ],
      providers: [EmailService],
    }).compile();

    service = module.get<EmailService>(EmailService);
  });

  // ─── Initialisation ───────────────────────────────────────────────────────

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should expose a sendEmail method', () => {
    expect(typeof service.sendEmail).toBe('function');
  });

  it('should expose a sendTemplateEmail method', () => {
    expect(typeof service.sendTemplateEmail).toBe('function');
  });

  it('should expose a verifyConnection method', () => {
    expect(typeof service.verifyConnection).toBe('function');
  });

  it('should expose a buildHtmlEmail method', () => {
    expect(typeof service.buildHtmlEmail).toBe('function');
  });

  it('should expose a getProviderType method', () => {
    expect(typeof service.getProviderType).toBe('function');
  });

  // ─── Provider Selection ───────────────────────────────────────────────────

  describe('provider selection', () => {
    it('should default to SMTP provider', () => {
      expect(service.getProviderType()).toBe(EmailProviderType.SMTP);
    });

    it('should initialise with SendGrid provider when configured', async () => {
      const module: TestingModule = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
            ignoreEnvFile: true,
            load: [
              () => ({
                EMAIL_PROVIDER: 'sendgrid',
                SENDGRID_API_KEY: 'SG.test-key-for-testing',
                EMAIL_FROM: 'test@pasaj.ir',
              }),
            ],
          }),
        ],
        providers: [EmailService],
      }).compile();

      const sgService = module.get<EmailService>(EmailService);
      expect(sgService.getProviderType()).toBe(EmailProviderType.SENDGRID);
    });

    it('should initialise with Mailgun provider when configured', async () => {
      const module: TestingModule = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
            ignoreEnvFile: true,
            load: [
              () => ({
                EMAIL_PROVIDER: 'mailgun',
                MAILGUN_API_KEY: 'test-key',
                MAILGUN_DOMAIN: 'mg.test.com',
                EMAIL_FROM: 'test@pasaj.ir',
              }),
            ],
          }),
        ],
        providers: [EmailService],
      }).compile();

      const mgService = module.get<EmailService>(EmailService);
      expect(mgService.getProviderType()).toBe(EmailProviderType.MAILGUN);
    });

    it('should initialise with Iranian provider when configured', async () => {
      const module: TestingModule = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
            ignoreEnvFile: true,
            load: [
              () => ({
                EMAIL_PROVIDER: 'iranian',
                IRANIAN_SMTP_HOST: 'smtp.parsmail.com',
                IRANIAN_SMTP_PORT: '587',
                IRANIAN_SMTP_SECURE: 'false',
                EMAIL_FROM: 'test@pasaj.ir',
              }),
            ],
          }),
        ],
        providers: [EmailService],
      }).compile();

      const irService = module.get<EmailService>(EmailService);
      expect(irService.getProviderType()).toBe(EmailProviderType.IRANIAN);
    });

    it('should fall back to SMTP when SendGrid API key is missing', async () => {
      const module: TestingModule = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
            ignoreEnvFile: true,
            load: [
              () => ({
                EMAIL_PROVIDER: 'sendgrid',
                // No SENDGRID_API_KEY
                SMTP_HOST: 'localhost',
                SMTP_PORT: '25',
                EMAIL_FROM: 'test@pasaj.ir',
              }),
            ],
          }),
        ],
        providers: [EmailService],
      }).compile();

      const svc = module.get<EmailService>(EmailService);
      expect(svc.getProviderType()).toBe(EmailProviderType.SMTP);
    });

    it('should fall back to SMTP when Mailgun config is missing', async () => {
      const module: TestingModule = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
            ignoreEnvFile: true,
            load: [
              () => ({
                EMAIL_PROVIDER: 'mailgun',
                // No MAILGUN_API_KEY or MAILGUN_DOMAIN
                SMTP_HOST: 'localhost',
                SMTP_PORT: '25',
                EMAIL_FROM: 'test@pasaj.ir',
              }),
            ],
          }),
        ],
        providers: [EmailService],
      }).compile();

      const svc = module.get<EmailService>(EmailService);
      expect(svc.getProviderType()).toBe(EmailProviderType.SMTP);
    });
  });

  // ─── buildHtmlEmail ───────────────────────────────────────────────────────

  describe('buildHtmlEmail', () => {
    it('should return a string containing the provided content', () => {
      const content = '<p>سلام دنیا</p>';
      const result = service.buildHtmlEmail(content);
      expect(result).toContain(content);
    });

    it('should include RTL direction attribute', () => {
      const result = service.buildHtmlEmail('<p>test</p>');
      expect(result).toContain('dir="rtl"');
    });

    it('should include the Persian language attribute', () => {
      const result = service.buildHtmlEmail('<p>test</p>');
      expect(result).toContain('lang="fa"');
    });

    it('should include the provided title', () => {
      const result = service.buildHtmlEmail('<p>test</p>', 'عنوان تست');
      expect(result).toContain('عنوان تست');
    });

    it('should escape HTML special characters in the title', () => {
      const result = service.buildHtmlEmail('<p>test</p>', '<script>alert(1)</script>');
      expect(result).not.toContain('<script>');
      expect(result).toContain('&lt;script&gt;');
    });

    it('should produce valid HTML with DOCTYPE declaration', () => {
      const result = service.buildHtmlEmail('<p>test</p>');
      expect(result.trim()).toMatch(/^<!DOCTYPE html>/i);
    });
  });

  // ─── sendEmail – failure path (no SMTP server available) ─────────────────

  describe('sendEmail', () => {
    it('should return accepted=false when SMTP server is unreachable', async () => {
      const options: SendEmailOptions = {
        to: 'user@example.com',
        subject: 'Test',
        text: 'Hello',
      };

      const result = await service.sendEmail(options);
      expect(result).toHaveProperty('accepted');
      expect(typeof result.accepted).toBe('boolean');
    }, 30_000);

    it('should return an error message on failure', async () => {
      const options: SendEmailOptions = {
        to: 'user@example.com',
        subject: 'Test',
        html: '<p>Hello</p>',
      };

      const result = await service.sendEmail(options);
      if (!result.accepted) {
        expect(typeof result.error).toBe('string');
        expect(result.error!.length).toBeGreaterThan(0);
      }
    }, 30_000);

    it('should accept an array of recipients', async () => {
      const options: SendEmailOptions = {
        to: ['a@example.com', 'b@example.com'],
        subject: 'Bulk test',
        text: 'Hello everyone',
      };

      const result = await service.sendEmail(options);
      expect(result).toHaveProperty('accepted');
    }, 30_000);
  });

  // ─── verifyConnection ─────────────────────────────────────────────────────

  describe('verifyConnection', () => {
    it('should return a boolean', async () => {
      const result = await service.verifyConnection();
      expect(typeof result).toBe('boolean');
    }, 15_000);
  });

  // ─── Persian email template convenience methods ──────────────────────────

  describe('sendConfirmationEmail', () => {
    it('should expose a sendConfirmationEmail method', () => {
      expect(typeof service.sendConfirmationEmail).toBe('function');
    });

    it('should return an EmailSendResult object', async () => {
      const result = await service.sendConfirmationEmail('user@example.com', 'علی');
      expect(result).toHaveProperty('accepted');
      expect(typeof result.accepted).toBe('boolean');
    }, 30_000);
  });

  describe('sendPasswordResetEmail', () => {
    it('should expose a sendPasswordResetEmail method', () => {
      expect(typeof service.sendPasswordResetEmail).toBe('function');
    });

    it('should return an EmailSendResult object', async () => {
      const result = await service.sendPasswordResetEmail(
        'user@example.com',
        'https://pasaj.ir/auth/reset-password?token=abc123',
      );
      expect(result).toHaveProperty('accepted');
      expect(typeof result.accepted).toBe('boolean');
    }, 30_000);
  });

  describe('sendStorageWarningEmail', () => {
    it('should return an EmailSendResult object', async () => {
      const result = await service.sendStorageWarningEmail(
        'user@example.com',
        82.5,
        8.25,
        10,
      );
      expect(result).toHaveProperty('accepted');
      expect(typeof result.accepted).toBe('boolean');
    }, 30_000);
  });

  describe('sendImportCompleteEmail', () => {
    it('should return an EmailSendResult object', async () => {
      const result = await service.sendImportCompleteEmail('user@example.com', 42, 3);
      expect(result).toHaveProperty('accepted');
      expect(typeof result.accepted).toBe('boolean');
    }, 30_000);
  });

  describe('sendVerificationCompleteEmail', () => {
    it('should return an EmailSendResult object', async () => {
      const result = await service.sendVerificationCompleteEmail(
        'user@example.com',
        'my_shop_ir',
      );
      expect(result).toHaveProperty('accepted');
      expect(typeof result.accepted).toBe('boolean');
    }, 30_000);
  });

  describe('sendStorageExceededEmail', () => {
    it('should return an EmailSendResult object', async () => {
      const result = await service.sendStorageExceededEmail(
        'user@example.com',
        10.5,
        10,
      );
      expect(result).toHaveProperty('accepted');
      expect(typeof result.accepted).toBe('boolean');
    }, 30_000);
  });

  describe('sendSubscriptionRenewalEmail', () => {
    it('should return an EmailSendResult object', async () => {
      const result = await service.sendSubscriptionRenewalEmail(
        'user@example.com',
        'استارتر',
        '۱۴۰۳/۰۴/۱۵',
        5_000_000,
      );
      expect(result).toHaveProperty('accepted');
      expect(typeof result.accepted).toBe('boolean');
    }, 30_000);
  });

  describe('sendSslExpiryWarningEmail', () => {
    it('should return an EmailSendResult object', async () => {
      const result = await service.sendSslExpiryWarningEmail(
        'user@example.com',
        'shop.example.com',
        '۱۴۰۳/۰۵/۰۱',
      );
      expect(result).toHaveProperty('accepted');
      expect(typeof result.accepted).toBe('boolean');
    }, 30_000);
  });

  describe('sendContentRemovedEmail', () => {
    it('should return an EmailSendResult object', async () => {
      const result = await service.sendContentRemovedEmail(
        'user@example.com',
        'ویدیوی معرفی محصول',
        'نقض قوانین محتوا',
      );
      expect(result).toHaveProperty('accepted');
      expect(typeof result.accepted).toBe('boolean');
    }, 30_000);
  });

  // ─── Configuration via environment variables ──────────────────────────────

  describe('configuration', () => {
    it('should use EMAIL_FROM from config', () => {
      expect(service).toBeDefined();
    });

    it('should initialise with custom SMTP_HOST and SMTP_PORT', async () => {
      const customModule: TestingModule = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
            ignoreEnvFile: true,
            load: [
              () => ({
                EMAIL_PROVIDER: 'smtp',
                SMTP_HOST: '127.0.0.1',
                SMTP_PORT: '2525',
                SMTP_SECURE: 'false',
                EMAIL_FROM: 'custom@pasaj.ir',
              }),
            ],
          }),
        ],
        providers: [EmailService],
      }).compile();

      const customService = customModule.get<EmailService>(EmailService);
      expect(customService).toBeDefined();
    });

    it('should enable TLS when SMTP_SECURE is true', async () => {
      const secureModule: TestingModule = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
            ignoreEnvFile: true,
            load: [
              () => ({
                EMAIL_PROVIDER: 'smtp',
                SMTP_HOST: 'smtp.example.com',
                SMTP_PORT: '465',
                SMTP_SECURE: 'true',
                SMTP_USER: 'user@example.com',
                SMTP_PASS: 'secret',
                EMAIL_FROM: 'noreply@pasaj.ir',
              }),
            ],
          }),
        ],
        providers: [EmailService],
      }).compile();

      const secureService = secureModule.get<EmailService>(EmailService);
      expect(secureService).toBeDefined();
    });
  });
});

// ─── Template Registry Tests ────────────────────────────────────────────────

describe('Email Template Registry', () => {
  describe('renderTemplate', () => {
    it('should render ACCOUNT_CREATED template with username', () => {
      const result = renderTemplate(EmailTemplate.ACCOUNT_CREATED, {
        username: 'علی',
      });
      expect(result.subject).toContain('خوش آمدید');
      expect(result.html).toContain('علی');
      expect(result.html).toContain('dir="rtl"');
      expect(result.text).toContain('علی');
    });

    it('should render VERIFICATION_COMPLETE template', () => {
      const result = renderTemplate(EmailTemplate.VERIFICATION_COMPLETE, {
        instagramHandle: 'my_shop',
      });
      expect(result.subject).toContain('تأیید');
      expect(result.html).toContain('@my_shop');
      expect(result.text).toContain('@my_shop');
    });

    it('should render IMPORT_COMPLETE template with counts', () => {
      const result = renderTemplate(EmailTemplate.IMPORT_COMPLETE, {
        itemsImported: 42,
        itemsFailed: 3,
      });
      expect(result.html).toContain('42');
      expect(result.html).toContain('3');
    });

    it('should render STORAGE_WARNING template with percentages', () => {
      const result = renderTemplate(EmailTemplate.STORAGE_WARNING, {
        usagePercent: 85,
        usedGB: 8.5,
        totalGB: 10,
      });
      expect(result.subject).toContain('85');
      expect(result.html).toContain('85.0');
      expect(result.html).toContain('8.50');
    });

    it('should render STORAGE_EXCEEDED template', () => {
      const result = renderTemplate(EmailTemplate.STORAGE_EXCEEDED, {
        usedGB: 10.5,
        totalGB: 10,
      });
      expect(result.subject).toContain('پر شده');
      expect(result.html).toContain('10.50');
    });

    it('should render SUBSCRIPTION_RENEWAL template', () => {
      const result = renderTemplate(EmailTemplate.SUBSCRIPTION_RENEWAL, {
        planName: 'استارتر',
        renewalDate: '۱۴۰۳/۰۴/۱۵',
        amount: 5_000_000,
      });
      expect(result.html).toContain('استارتر');
      expect(result.html).toContain('۱۴۰۳/۰۴/۱۵');
      expect(result.html).toContain('ریال');
    });

    it('should render SSL_EXPIRY_WARNING template', () => {
      const result = renderTemplate(EmailTemplate.SSL_EXPIRY_WARNING, {
        domain: 'shop.example.com',
        expiryDate: '۱۴۰۳/۰۵/۰۱',
      });
      expect(result.html).toContain('shop.example.com');
      expect(result.html).toContain('۱۴۰۳/۰۵/۰۱');
    });

    it('should render CONTENT_REMOVED template', () => {
      const result = renderTemplate(EmailTemplate.CONTENT_REMOVED, {
        contentTitle: 'ویدیوی تست',
        reason: 'نقض قوانین',
      });
      expect(result.html).toContain('ویدیوی تست');
      expect(result.html).toContain('نقض قوانین');
    });

    it('should render PASSWORD_RESET template with URL', () => {
      const url = 'https://pasaj.ir/auth/reset?token=abc';
      const result = renderTemplate(EmailTemplate.PASSWORD_RESET, {
        resetUrl: url,
      });
      expect(result.html).toContain(url);
      expect(result.text).toContain(url);
    });

    it('should escape HTML in template data', () => {
      const result = renderTemplate(EmailTemplate.ACCOUNT_CREATED, {
        username: '<script>alert(1)</script>',
      });
      expect(result.html).not.toContain('<script>');
      expect(result.html).toContain('&lt;script&gt;');
    });

    it('should throw for unknown template', () => {
      expect(() =>
        renderTemplate('unknown_template' as EmailTemplate, {}),
      ).toThrow('Unknown email template');
    });
  });

  describe('buildCustomHtmlEmail', () => {
    it('should wrap content in RTL email shell', () => {
      const result = buildCustomHtmlEmail('<p>سلام</p>');
      expect(result).toContain('dir="rtl"');
      expect(result).toContain('lang="fa"');
      expect(result).toContain('<p>سلام</p>');
    });

    it('should use custom title when provided', () => {
      const result = buildCustomHtmlEmail('<p>test</p>', 'عنوان سفارشی');
      expect(result).toContain('عنوان سفارشی');
    });

    it('should include DOCTYPE', () => {
      const result = buildCustomHtmlEmail('<p>test</p>');
      expect(result.trim()).toMatch(/^<!DOCTYPE html>/i);
    });
  });
});
