/**
 * Task 15.5 – Domain Validation Monitoring
 * Tests: DomainMonitorService
 * Requirements: 17.10
 */

import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { DomainMonitorService } from './domain-monitor.service';
import { DnsVerificationService } from './dns-verification.service';
import { SslProvisioningService } from './ssl-provisioning.service';
import { EmailService } from '../email/email.service';
import { Storefront } from '../schemas/storefront.schema';
import { User } from '../schemas/user.schema';

function makeMockStorefront(domain: string, verified = true, overrides: any = {}) {
  return {
    userId: { toString: () => 'user-1' },
    slug: 'mystore',
    customDomain: { domain, verified, sslEnabled: verified },
    save: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('DomainMonitorService (15.5)', () => {
  let service: DomainMonitorService;
  let storefrontModel: any;
  let userModel: any;
  let dnsService: any;
  let sslService: any;
  let emailService: any;

  beforeEach(async () => {
    storefrontModel = {
      find: jest.fn(),
    };
    userModel = {
      findById: jest.fn(),
    };
    dnsService = {
      isApexDomain: jest.fn().mockReturnValue(false),
      verifyCnameRecord: jest.fn().mockResolvedValue(true),
      verifyARecord: jest.fn().mockResolvedValue(true),
    };
    sslService = {
      checkAndRenewCertificate: jest.fn().mockResolvedValue({
        needsRenewal: false,
        renewed: false,
        message: 'valid',
      }),
    };
    emailService = {
      sendEmail: jest.fn().mockResolvedValue({ accepted: true }),
      buildHtmlEmail: jest.fn().mockReturnValue('<html>test</html>'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DomainMonitorService,
        { provide: getModelToken(Storefront.name), useValue: storefrontModel },
        { provide: getModelToken(User.name), useValue: userModel },
        { provide: DnsVerificationService, useValue: dnsService },
        { provide: SslProvisioningService, useValue: sslService },
        { provide: EmailService, useValue: emailService },
      ],
    }).compile();

    service = module.get<DomainMonitorService>(DomainMonitorService);
  });

  describe('checkAllDomains (15.5)', () => {
    it('should return valid count when all domains have correct DNS', async () => {
      const storefronts = [
        makeMockStorefront('shop.example.com'),
        makeMockStorefront('store.another.com'),
      ];
      storefrontModel.find.mockResolvedValue(storefronts);
      dnsService.verifyCnameRecord.mockResolvedValue(true);

      const result = await service.checkAllDomains();

      expect(result.checked).toBe(2);
      expect(result.valid).toBe(2);
      expect(result.invalid).toBe(0);
    });

    it('should mark domain as unverified when DNS becomes invalid', async () => {
      const storefront = makeMockStorefront('shop.example.com');
      storefrontModel.find.mockResolvedValue([storefront]);
      dnsService.verifyCnameRecord.mockResolvedValue(false); // DNS invalid

      userModel.findById.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue({ email: 'owner@example.com' }),
      });

      const result = await service.checkAllDomains();

      // valid: the check ran without throwing (handling graceful, not exception)
      expect(result.checked).toBe(1);
      // Domain should be marked unverified + SSL disabled
      expect(storefront.customDomain.verified).toBe(false);
      expect(storefront.customDomain.sslEnabled).toBe(false);
      expect(storefront.save).toHaveBeenCalled();
    });

    it('should send email notification when DNS becomes invalid', async () => {
      const storefront = makeMockStorefront('shop.example.com');
      storefrontModel.find.mockResolvedValue([storefront]);
      dnsService.verifyCnameRecord.mockResolvedValue(false);

      userModel.findById.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue({ email: 'owner@example.com' }),
      });

      await service.checkAllDomains();

      expect(emailService.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'owner@example.com',
          subject: expect.stringContaining('shop.example.com'),
        }),
      );
    });

    it('should verify both A record and www CNAME for apex domains', async () => {
      const storefront = makeMockStorefront('example.com');
      storefrontModel.find.mockResolvedValue([storefront]);
      dnsService.isApexDomain.mockReturnValue(true);
      dnsService.verifyARecord.mockResolvedValue(true);
      dnsService.verifyCnameRecord.mockResolvedValue(true);

      const result = await service.checkAllDomains();

      expect(result.valid).toBe(1);
      expect(dnsService.verifyARecord).toHaveBeenCalledWith('example.com');
      expect(dnsService.verifyCnameRecord).toHaveBeenCalledWith('www.example.com');
    });

    it('should handle empty list gracefully', async () => {
      storefrontModel.find.mockResolvedValue([]);

      const result = await service.checkAllDomains();

      expect(result.checked).toBe(0);
      expect(result.valid).toBe(0);
      expect(result.invalid).toBe(0);
    });

    it('should not send email if no user email found', async () => {
      const storefront = makeMockStorefront('shop.example.com');
      storefrontModel.find.mockResolvedValue([storefront]);
      dnsService.verifyCnameRecord.mockResolvedValue(false);

      userModel.findById.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(null), // no user found
      });

      await service.checkAllDomains();

      expect(emailService.sendEmail).not.toHaveBeenCalled();
    });
  });

  describe('checkAllSslCertificates (17.8)', () => {
    it('should count renewed certificates', async () => {
      const storefronts = [
        makeMockStorefront('shop.example.com'),
        makeMockStorefront('store.test.com'),
      ];
      storefrontModel.find.mockResolvedValue(storefronts);
      sslService.checkAndRenewCertificate
        .mockResolvedValueOnce({ needsRenewal: true, renewed: true, message: 'renewed' })
        .mockResolvedValueOnce({ needsRenewal: false, renewed: false, message: 'ok' });

      const result = await service.checkAllSslCertificates();

      expect(result.checked).toBe(2);
      expect(result.renewed).toBe(1);
      expect(result.errors).toHaveLength(0);
    });

    it('should collect errors without throwing', async () => {
      const storefront = makeMockStorefront('broken.example.com');
      storefrontModel.find.mockResolvedValue([storefront]);
      sslService.checkAndRenewCertificate.mockRejectedValue(new Error('SSL API unavailable'));

      const result = await service.checkAllSslCertificates();

      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain('broken.example.com');
    });
  });
});
