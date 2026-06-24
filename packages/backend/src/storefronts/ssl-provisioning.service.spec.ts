/**
 * Task 15.3 – Provision SSL Certificates
 * Tests: SslProvisioningService
 * Requirements: 17.4, 17.8
 */

import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { SslProvisioningService } from './ssl-provisioning.service';
import { Storefront } from '../schemas/storefront.schema';
import { EmailService } from '../email/email.service';

const MOCK_USER_ID = new Types.ObjectId().toString();

function makeMockStorefront(overrides: any = {}) {
  return {
    userId: new Types.ObjectId(MOCK_USER_ID),
    slug: 'mystore',
    customDomain: {
      domain: 'shop.example.com',
      verified: true,
      sslEnabled: false,
      verificationToken: 'pasaj-verify=abc123',
    },
    save: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('SslProvisioningService (15.3)', () => {
  let service: SslProvisioningService;
  let mockModel: any;
  let mockConfigService: any;

  beforeEach(async () => {
    mockModel = {
      findOne: jest.fn(),
    };
    mockConfigService = {
      get: jest.fn().mockImplementation((key: string) => {
        if (key === 'NODE_ENV') return 'development';
        return undefined;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SslProvisioningService,
        { provide: getModelToken(Storefront.name), useValue: mockModel },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: EmailService, useValue: { sendEmail: jest.fn() } },
      ],
    }).compile();

    service = module.get<SslProvisioningService>(SslProvisioningService);
  });

  describe('provisionCertificate', () => {
    it('should provision SSL for a verified domain', async () => {
      const storefront = makeMockStorefront();
      mockModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(storefront) });

      const result = await service.provisionCertificate(MOCK_USER_ID);

      expect(result.success).toBe(true);
      expect(result.domain).toBe('shop.example.com');
      expect(result.expiresAt).toBeInstanceOf(Date);
      expect(storefront.customDomain.sslEnabled).toBe(true);
      expect(storefront.save).toHaveBeenCalled();
    });

    it('should return success immediately if SSL is already enabled', async () => {
      const storefront = makeMockStorefront({
        customDomain: { domain: 'shop.example.com', verified: true, sslEnabled: true },
      });
      mockModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(storefront) });

      const result = await service.provisionCertificate(MOCK_USER_ID);

      expect(result.success).toBe(true);
      expect(storefront.save).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when domain is not verified', async () => {
      const storefront = makeMockStorefront({
        customDomain: { domain: 'shop.example.com', verified: false, sslEnabled: false },
      });
      mockModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(storefront) });

      await expect(service.provisionCertificate(MOCK_USER_ID)).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when no custom domain is configured', async () => {
      const storefront = makeMockStorefront({ customDomain: undefined });
      mockModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(storefront) });

      await expect(service.provisionCertificate(MOCK_USER_ID)).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when storefront does not exist', async () => {
      mockModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });

      await expect(service.provisionCertificate(MOCK_USER_ID)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid userId', async () => {
      await expect(service.provisionCertificate('invalid-id')).rejects.toThrow(BadRequestException);
    });

    it('should provision within the 10-minute SLA', async () => {
      const storefront = makeMockStorefront();
      mockModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(storefront) });

      const start = Date.now();
      const result = await service.provisionCertificate(MOCK_USER_ID);
      const elapsed = Date.now() - start;

      expect(result.success).toBe(true);
      expect(elapsed).toBeLessThan(SslProvisioningService.PROVISIONING_TIMEOUT_MS);
    });

    it('should set expiry ~90 days in development environment', async () => {
      const storefront = makeMockStorefront();
      mockModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(storefront) });

      const result = await service.provisionCertificate(MOCK_USER_ID);

      const expectedExpiry = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
      const diff = Math.abs(result.expiresAt!.getTime() - expectedExpiry.getTime());
      expect(diff).toBeLessThan(5000); // within 5 seconds
    });
  });

  describe('checkAndRenewCertificate', () => {
    it('should detect that certificate needs renewal within 30 days', async () => {
      // In dev mode, simulated cert expires in 45 days → renewal threshold is 30 days → no renewal
      const result = await service.checkAndRenewCertificate('shop.example.com');

      // 45 days > 30-day renewal threshold, so no renewal needed
      expect(result.needsRenewal).toBe(false);
      expect(result.renewed).toBe(false);
    });
  });

  describe('revokeCertificate', () => {
    it('should revoke without throwing', async () => {
      await expect(
        service.revokeCertificate('shop.example.com'),
      ).resolves.not.toThrow();
    });
  });

  describe('constants', () => {
    it('PROVISIONING_TIMEOUT_MS should be 10 minutes', () => {
      expect(SslProvisioningService.PROVISIONING_TIMEOUT_MS).toBe(10 * 60 * 1000);
    });

    it('RENEWAL_DAYS_BEFORE_EXPIRY should be 30', () => {
      expect(SslProvisioningService.RENEWAL_DAYS_BEFORE_EXPIRY).toBe(30);
    });
  });
});
