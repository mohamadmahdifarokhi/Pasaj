import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import * as crypto from 'crypto';
import {
  BackupStorageService,
  S3BackupStorageConfig,
  UploadResult,
} from './backup-storage.service';

// ─── Testable subclass ────────────────────────────────────────────────────────

/**
 * Subclass that overrides S3 HTTP operations so tests don't make real network calls.
 * Simulates successful S3 responses.
 */
class TestableBackupStorageService extends BackupStorageService {
  public putObjectCalls: Array<{ config: S3BackupStorageConfig; key: string; bodySize: number }> =
    [];
  public listObjectsCalls: Array<{ config: S3BackupStorageConfig }> = [];
  public deleteObjectCalls: Array<{ config: S3BackupStorageConfig; key: string }> = [];
  public mockListResponse: string[] = [];
  public shouldFailPut = false;
  public shouldFailList = false;
  public shouldFailDelete = false;

  protected override async putObject(
    config: S3BackupStorageConfig,
    key: string,
    body: Buffer,
    _contentMd5: string,
  ): Promise<void> {
    this.putObjectCalls.push({ config, key, bodySize: body.length });
    if (this.shouldFailPut) {
      throw new Error('S3 PUT failed with status 500: Internal Server Error');
    }
  }

  protected override async listObjects(config: S3BackupStorageConfig): Promise<string[]> {
    this.listObjectsCalls.push({ config });
    if (this.shouldFailList) {
      throw new Error('S3 LIST failed with status 500: Internal Server Error');
    }
    return this.mockListResponse;
  }

  protected override async deleteObject(config: S3BackupStorageConfig, key: string): Promise<void> {
    this.deleteObjectCalls.push({ config, key });
    if (this.shouldFailDelete) {
      throw new Error('S3 DELETE failed with status 500: Internal Server Error');
    }
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeMockConfigService(overrides: Record<string, string> = {}) {
  const defaults: Record<string, string> = {
    BACKUP_S3_ENDPOINT: 'https://s3.amazonaws.com',
    BACKUP_S3_BUCKET: 'pasaj-backups',
    BACKUP_S3_ACCESS_KEY_ID: 'AKIAIOSFODNN7EXAMPLE',
    BACKUP_S3_SECRET_ACCESS_KEY: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
    BACKUP_S3_REGION: 'eu-central-1',
    BACKUP_S3_PREFIX: 'backups/',
    ...overrides,
  };

  return {
    get: jest.fn((key: string) => defaults[key]),
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('BackupStorageService', () => {
  let service: TestableBackupStorageService;
  let configService: ReturnType<typeof makeMockConfigService>;
  let tmpDir: string;
  let testFilePath: string;

  beforeEach(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pasaj-backup-storage-test-'));
    testFilePath = path.join(tmpDir, 'full-2024-01-15T02-00-00-000Z.tar.gz');
    fs.writeFileSync(testFilePath, 'fake-backup-content-for-testing');

    configService = makeMockConfigService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        { provide: BackupStorageService, useClass: TestableBackupStorageService },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<BackupStorageService>(
      BackupStorageService,
    ) as TestableBackupStorageService;
  });

  afterEach(() => {
    if (fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  // ─── uploadBackup ─────────────────────────────────────────────────────────

  describe('uploadBackup', () => {
    it('should upload a backup file to S3 and return upload result', async () => {
      const result = await service.uploadBackup(testFilePath);

      expect(result).toBeDefined();
      expect(result.key).toBe('backups/full-2024-01-15T02-00-00-000Z.tar.gz');
      expect(result.url).toContain('pasaj-backups');
      expect(result.url).toContain('full-2024-01-15T02-00-00-000Z.tar.gz');
      expect(result.sizeBytes).toBeGreaterThan(0);
      expect(result.checksum).toMatch(/^[a-f0-9]{64}$/);
      expect(result.uploadedAt).toBeInstanceOf(Date);
    });

    it('should call putObject with correct key and body size', async () => {
      await service.uploadBackup(testFilePath);

      expect(service.putObjectCalls).toHaveLength(1);
      expect(service.putObjectCalls[0].key).toBe(
        'backups/full-2024-01-15T02-00-00-000Z.tar.gz',
      );
      expect(service.putObjectCalls[0].bodySize).toBe(
        fs.readFileSync(testFilePath).length,
      );
    });

    it('should use the configured S3 bucket and region', async () => {
      await service.uploadBackup(testFilePath);

      const call = service.putObjectCalls[0];
      expect(call.config.bucket).toBe('pasaj-backups');
      expect(call.config.region).toBe('eu-central-1');
    });

    it('should calculate correct SHA-256 checksum', async () => {
      const result = await service.uploadBackup(testFilePath);

      const expectedChecksum = crypto
        .createHash('sha256')
        .update(fs.readFileSync(testFilePath))
        .digest('hex');

      expect(result.checksum).toBe(expectedChecksum);
    });

    it('should throw when file does not exist', async () => {
      await expect(service.uploadBackup('/nonexistent/file.tar.gz')).rejects.toThrow(
        'Backup file not found',
      );
    });

    it('should throw when S3 is not configured', async () => {
      configService.get.mockReturnValue(undefined);

      await expect(service.uploadBackup(testFilePath)).rejects.toThrow(
        'Backup storage is not configured',
      );
    });

    it('should throw when S3 PUT fails', async () => {
      service.shouldFailPut = true;

      await expect(service.uploadBackup(testFilePath)).rejects.toThrow(
        'S3 PUT failed',
      );
    });

    it('should use custom prefix from configuration', async () => {
      configService.get.mockImplementation((key: string) => {
        if (key === 'BACKUP_S3_PREFIX') return 'custom-prefix/db/';
        if (key === 'BACKUP_S3_ENDPOINT') return 'https://s3.amazonaws.com';
        if (key === 'BACKUP_S3_BUCKET') return 'pasaj-backups';
        if (key === 'BACKUP_S3_ACCESS_KEY_ID') return 'AKIAIOSFODNN7EXAMPLE';
        if (key === 'BACKUP_S3_SECRET_ACCESS_KEY') return 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY';
        if (key === 'BACKUP_S3_REGION') return 'eu-central-1';
        return undefined;
      });

      const result = await service.uploadBackup(testFilePath);

      expect(result.key).toBe('custom-prefix/db/full-2024-01-15T02-00-00-000Z.tar.gz');
    });
  });

  // ─── listBackups ──────────────────────────────────────────────────────────

  describe('listBackups', () => {
    it('should return list of backup keys from S3', async () => {
      service.mockListResponse = [
        'backups/full-2024-01-15.tar.gz',
        'backups/incremental-2024-01-15.tar.gz',
      ];

      const result = await service.listBackups();

      expect(result).toHaveLength(2);
      expect(result).toContain('backups/full-2024-01-15.tar.gz');
      expect(result).toContain('backups/incremental-2024-01-15.tar.gz');
    });

    it('should return empty array when no backups exist', async () => {
      service.mockListResponse = [];

      const result = await service.listBackups();

      expect(result).toHaveLength(0);
    });

    it('should throw when S3 is not configured', async () => {
      configService.get.mockReturnValue(undefined);

      await expect(service.listBackups()).rejects.toThrow(
        'Backup storage is not configured',
      );
    });

    it('should throw when S3 LIST fails', async () => {
      service.shouldFailList = true;

      await expect(service.listBackups()).rejects.toThrow('S3 LIST failed');
    });
  });

  // ─── deleteBackup ─────────────────────────────────────────────────────────

  describe('deleteBackup', () => {
    it('should delete a backup from S3', async () => {
      await service.deleteBackup('backups/full-2024-01-15.tar.gz');

      expect(service.deleteObjectCalls).toHaveLength(1);
      expect(service.deleteObjectCalls[0].key).toBe('backups/full-2024-01-15.tar.gz');
    });

    it('should throw when S3 is not configured', async () => {
      configService.get.mockReturnValue(undefined);

      await expect(service.deleteBackup('backups/test.tar.gz')).rejects.toThrow(
        'Backup storage is not configured',
      );
    });

    it('should throw when S3 DELETE fails', async () => {
      service.shouldFailDelete = true;

      await expect(service.deleteBackup('backups/test.tar.gz')).rejects.toThrow(
        'S3 DELETE failed',
      );
    });
  });

  // ─── isConfigured ─────────────────────────────────────────────────────────

  describe('isConfigured', () => {
    it('should return true when all required config values are set', async () => {
      const result = await service.isConfigured();
      expect(result).toBe(true);
    });

    it('should return false when endpoint is missing', async () => {
      configService.get.mockImplementation((key: string) => {
        if (key === 'BACKUP_S3_ENDPOINT') return '';
        if (key === 'BACKUP_S3_BUCKET') return 'pasaj-backups';
        if (key === 'BACKUP_S3_ACCESS_KEY_ID') return 'AKIAIOSFODNN7EXAMPLE';
        if (key === 'BACKUP_S3_SECRET_ACCESS_KEY') return 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY';
        return undefined;
      });

      const result = await service.isConfigured();
      expect(result).toBe(false);
    });

    it('should return false when bucket is missing', async () => {
      configService.get.mockImplementation((key: string) => {
        if (key === 'BACKUP_S3_ENDPOINT') return 'https://s3.amazonaws.com';
        if (key === 'BACKUP_S3_BUCKET') return '';
        if (key === 'BACKUP_S3_ACCESS_KEY_ID') return 'AKIAIOSFODNN7EXAMPLE';
        if (key === 'BACKUP_S3_SECRET_ACCESS_KEY') return 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY';
        return undefined;
      });

      const result = await service.isConfigured();
      expect(result).toBe(false);
    });

    it('should return false when access key is missing', async () => {
      configService.get.mockImplementation((key: string) => {
        if (key === 'BACKUP_S3_ENDPOINT') return 'https://s3.amazonaws.com';
        if (key === 'BACKUP_S3_BUCKET') return 'pasaj-backups';
        if (key === 'BACKUP_S3_ACCESS_KEY_ID') return '';
        if (key === 'BACKUP_S3_SECRET_ACCESS_KEY') return 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY';
        return undefined;
      });

      const result = await service.isConfigured();
      expect(result).toBe(false);
    });
  });

  // ─── getStorageConfig ─────────────────────────────────────────────────────

  describe('getStorageConfig', () => {
    it('should read configuration from environment variables', () => {
      const config = service.getStorageConfig();

      expect(config.endpoint).toBe('https://s3.amazonaws.com');
      expect(config.bucket).toBe('pasaj-backups');
      expect(config.accessKeyId).toBe('AKIAIOSFODNN7EXAMPLE');
      expect(config.secretAccessKey).toBe('wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY');
      expect(config.region).toBe('eu-central-1');
      expect(config.prefix).toBe('backups/');
    });

    it('should use default region when not configured', () => {
      configService.get.mockImplementation((key: string) => {
        if (key === 'BACKUP_S3_REGION') return undefined;
        if (key === 'BACKUP_S3_ENDPOINT') return 'https://s3.amazonaws.com';
        if (key === 'BACKUP_S3_BUCKET') return 'pasaj-backups';
        if (key === 'BACKUP_S3_ACCESS_KEY_ID') return 'AKIAIOSFODNN7EXAMPLE';
        if (key === 'BACKUP_S3_SECRET_ACCESS_KEY') return 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY';
        if (key === 'BACKUP_S3_PREFIX') return 'backups/';
        return undefined;
      });

      const config = service.getStorageConfig();
      expect(config.region).toBe('us-east-1');
    });

    it('should use default prefix when not configured', () => {
      configService.get.mockImplementation((key: string) => {
        if (key === 'BACKUP_S3_PREFIX') return undefined;
        if (key === 'BACKUP_S3_ENDPOINT') return 'https://s3.amazonaws.com';
        if (key === 'BACKUP_S3_BUCKET') return 'pasaj-backups';
        if (key === 'BACKUP_S3_ACCESS_KEY_ID') return 'AKIAIOSFODNN7EXAMPLE';
        if (key === 'BACKUP_S3_SECRET_ACCESS_KEY') return 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY';
        if (key === 'BACKUP_S3_REGION') return 'eu-central-1';
        return undefined;
      });

      const config = service.getStorageConfig();
      expect(config.prefix).toBe('backups/');
    });
  });
});
