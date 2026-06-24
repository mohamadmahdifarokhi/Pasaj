import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DnsVerificationService } from './dns-verification.service';
import { Storefront } from '../schemas/storefront.schema';

// Mock the dns module
jest.mock('dns', () => ({
  resolveCname: jest.fn(),
  resolve4: jest.fn(),
}));

import * as dns from 'dns';

const mockResolveCname = dns.resolveCname as unknown as jest.Mock;
const mockResolve4 = dns.resolve4 as unknown as jest.Mock;

describe('DnsVerificationService', () => {
  let service: DnsVerificationService;

  const mockStorefrontModel = {
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DnsVerificationService,
        {
          provide: getModelToken(Storefront.name),
          useValue: mockStorefrontModel,
        },
      ],
    }).compile();

    service = module.get<DnsVerificationService>(DnsVerificationService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('isApexDomain', () => {
    it('should return true for apex domains', () => {
      expect(service.isApexDomain('example.com')).toBe(true);
      expect(service.isApexDomain('myshop.ir')).toBe(true);
    });

    it('should return false for subdomains', () => {
      expect(service.isApexDomain('shop.example.com')).toBe(false);
      expect(service.isApexDomain('www.example.com')).toBe(false);
      expect(service.isApexDomain('a.b.example.com')).toBe(false);
    });
  });

  describe('verifyCnameRecord', () => {
    it('should return true when CNAME points to platform', async () => {
      mockResolveCname.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback(null, ['storefront.pasaj.ir']);
        },
      );

      const result = await service.verifyCnameRecord('shop.example.com');
      expect(result).toBe(true);
    });

    it('should return true when CNAME matches case-insensitively', async () => {
      mockResolveCname.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback(null, ['Storefront.Pasaj.IR']);
        },
      );

      const result = await service.verifyCnameRecord('shop.example.com');
      expect(result).toBe(true);
    });

    it('should return false when CNAME points elsewhere', async () => {
      mockResolveCname.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback(null, ['other-platform.example.com']);
        },
      );

      const result = await service.verifyCnameRecord('shop.example.com');
      expect(result).toBe(false);
    });

    it('should return false when DNS lookup fails', async () => {
      mockResolveCname.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback({ code: 'ENOTFOUND', message: 'DNS lookup failed' }, []);
        },
      );

      const result = await service.verifyCnameRecord('shop.example.com');
      expect(result).toBe(false);
    });
  });

  describe('verifyARecord', () => {
    it('should return true when A record points to platform IP', async () => {
      mockResolve4.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback(null, ['185.143.234.10']);
        },
      );

      const result = await service.verifyARecord('example.com');
      expect(result).toBe(true);
    });

    it('should return true when platform IP is among multiple A records', async () => {
      mockResolve4.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback(null, ['1.2.3.4', '185.143.234.10', '5.6.7.8']);
        },
      );

      const result = await service.verifyARecord('example.com');
      expect(result).toBe(true);
    });

    it('should return false when A record points elsewhere', async () => {
      mockResolve4.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback(null, ['1.2.3.4']);
        },
      );

      const result = await service.verifyARecord('example.com');
      expect(result).toBe(false);
    });

    it('should return false when DNS lookup fails', async () => {
      mockResolve4.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback({ code: 'ENOTFOUND', message: 'DNS lookup failed' }, []);
        },
      );

      const result = await service.verifyARecord('example.com');
      expect(result).toBe(false);
    });
  });

  describe('verifyDomain', () => {
    const userId = new Types.ObjectId().toString();

    it('should throw BadRequestException for invalid userId', async () => {
      await expect(service.verifyDomain('invalid-id')).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when storefront does not exist', async () => {
      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.verifyDomain(userId)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when no custom domain is configured', async () => {
      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          customDomain: undefined,
        }),
      });

      await expect(service.verifyDomain(userId)).rejects.toThrow(BadRequestException);
    });

    it('should verify a subdomain with correct CNAME', async () => {
      const mockStorefront = {
        customDomain: {
          domain: 'shop.example.com',
          verified: false,
          sslEnabled: false,
          verificationToken: 'pasaj-verify=abc123',
        },
        save: jest.fn().mockResolvedValue(undefined),
      };

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockStorefront),
      });

      mockResolveCname.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback(null, ['storefront.pasaj.ir']);
        },
      );

      const result = await service.verifyDomain(userId);

      expect(result.verified).toBe(true);
      expect(result.domain).toBe('shop.example.com');
      expect(result.apexVerified).toBe(true);
      expect(result.wwwVerified).toBe(true);
      expect(mockStorefront.customDomain.verified).toBe(true);
      expect(mockStorefront.save).toHaveBeenCalled();
    });

    it('should fail verification for subdomain with wrong CNAME', async () => {
      const mockStorefront = {
        customDomain: {
          domain: 'shop.example.com',
          verified: false,
          sslEnabled: false,
          verificationToken: 'pasaj-verify=abc123',
        },
        save: jest.fn(),
      };

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockStorefront),
      });

      mockResolveCname.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback(null, ['other.example.com']);
        },
      );

      const result = await service.verifyDomain(userId);

      expect(result.verified).toBe(false);
      expect(result.apexVerified).toBe(false);
      expect(mockStorefront.save).not.toHaveBeenCalled();
    });

    it('should verify an apex domain with correct A record and www CNAME', async () => {
      const mockStorefront = {
        customDomain: {
          domain: 'example.com',
          verified: false,
          sslEnabled: false,
          verificationToken: 'pasaj-verify=abc123',
        },
        save: jest.fn().mockResolvedValue(undefined),
      };

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockStorefront),
      });

      mockResolve4.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback(null, ['185.143.234.10']);
        },
      );

      mockResolveCname.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback(null, ['storefront.pasaj.ir']);
        },
      );

      const result = await service.verifyDomain(userId);

      expect(result.verified).toBe(true);
      expect(result.domain).toBe('example.com');
      expect(result.apexVerified).toBe(true);
      expect(result.wwwVerified).toBe(true);
      expect(mockStorefront.customDomain.verified).toBe(true);
      expect(mockStorefront.save).toHaveBeenCalled();
    });

    it('should fail verification for apex domain when A record is wrong', async () => {
      const mockStorefront = {
        customDomain: {
          domain: 'example.com',
          verified: false,
          sslEnabled: false,
          verificationToken: 'pasaj-verify=abc123',
        },
        save: jest.fn(),
      };

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockStorefront),
      });

      mockResolve4.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback(null, ['1.2.3.4']);
        },
      );

      mockResolveCname.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback(null, ['storefront.pasaj.ir']);
        },
      );

      const result = await service.verifyDomain(userId);

      expect(result.verified).toBe(false);
      expect(result.apexVerified).toBe(false);
      expect(result.wwwVerified).toBe(true);
      expect(mockStorefront.save).not.toHaveBeenCalled();
    });

    it('should fail verification for apex domain when www CNAME is wrong', async () => {
      const mockStorefront = {
        customDomain: {
          domain: 'example.com',
          verified: false,
          sslEnabled: false,
          verificationToken: 'pasaj-verify=abc123',
        },
        save: jest.fn(),
      };

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockStorefront),
      });

      mockResolve4.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback(null, ['185.143.234.10']);
        },
      );

      mockResolveCname.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback(null, ['other.example.com']);
        },
      );

      const result = await service.verifyDomain(userId);

      expect(result.verified).toBe(false);
      expect(result.apexVerified).toBe(true);
      expect(result.wwwVerified).toBe(false);
      expect(mockStorefront.save).not.toHaveBeenCalled();
    });

    it('should fail verification for apex domain when both records are wrong', async () => {
      const mockStorefront = {
        customDomain: {
          domain: 'example.com',
          verified: false,
          sslEnabled: false,
          verificationToken: 'pasaj-verify=abc123',
        },
        save: jest.fn(),
      };

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockStorefront),
      });

      mockResolve4.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback({ code: 'ENOTFOUND' }, []);
        },
      );

      mockResolveCname.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback({ code: 'ENOTFOUND' }, []);
        },
      );

      const result = await service.verifyDomain(userId);

      expect(result.verified).toBe(false);
      expect(result.apexVerified).toBe(false);
      expect(result.wwwVerified).toBe(false);
      expect(mockStorefront.save).not.toHaveBeenCalled();
    });

    it('should return Persian details message on success', async () => {
      const mockStorefront = {
        customDomain: {
          domain: 'shop.example.com',
          verified: false,
          sslEnabled: false,
          verificationToken: 'pasaj-verify=abc123',
        },
        save: jest.fn().mockResolvedValue(undefined),
      };

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockStorefront),
      });

      mockResolveCname.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback(null, ['storefront.pasaj.ir']);
        },
      );

      const result = await service.verifyDomain(userId);

      expect(result.details).toContain('shop.example.com');
      expect(result.details).toContain('تأیید شد');
    });

    it('should return Persian details message on failure', async () => {
      const mockStorefront = {
        customDomain: {
          domain: 'shop.example.com',
          verified: false,
          sslEnabled: false,
          verificationToken: 'pasaj-verify=abc123',
        },
        save: jest.fn(),
      };

      mockStorefrontModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockStorefront),
      });

      mockResolveCname.mockImplementation(
        (hostname: string, callback: (err: any, addresses: string[]) => void) => {
          callback({ code: 'ENOTFOUND' }, []);
        },
      );

      const result = await service.verifyDomain(userId);

      expect(result.details).toContain('shop.example.com');
      expect(result.details).toContain('storefront.pasaj.ir');
    });
  });
});
