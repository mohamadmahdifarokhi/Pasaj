import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { BackupController } from './backup.controller';
import { BackupService } from './backup.service';
import { BackupType, BackupStatus } from '../schemas/backup.schema';

// ─── Mock BackupService ───────────────────────────────────────────────────────

function makeMockBackupService() {
  return {
    listBackups: jest.fn().mockResolvedValue({ backups: [], total: 0 }),
    getBackupById: jest.fn().mockResolvedValue(null),
    createFullBackup: jest.fn().mockResolvedValue({
      _id: 'backup-1',
      type: BackupType.FULL,
      status: BackupStatus.COMPLETED,
    }),
    createIncrementalBackup: jest.fn().mockResolvedValue({
      _id: 'backup-2',
      type: BackupType.INCREMENTAL,
      status: BackupStatus.COMPLETED,
    }),
    cleanupExpiredBackups: jest.fn().mockResolvedValue(0),
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('BackupController', () => {
  let controller: BackupController;
  let backupService: ReturnType<typeof makeMockBackupService>;

  beforeEach(async () => {
    backupService = makeMockBackupService();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [BackupController],
      providers: [{ provide: BackupService, useValue: backupService }],
    })
      .overrideGuard(require('../auth/guards/jwt-auth.guard').JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<BackupController>(BackupController);
  });

  // ─── GET /admin/backups ────────────────────────────────────────────────────

  describe('listBackups', () => {
    it('should return backups list with total', async () => {
      const mockBackups = [
        { _id: '1', type: BackupType.FULL, status: BackupStatus.COMPLETED },
      ];
      backupService.listBackups.mockResolvedValue({ backups: mockBackups, total: 1 });

      const result = await controller.listBackups();

      expect(result.backups).toHaveLength(1);
      expect(result.total).toBe(1);
    });

    it('should pass type filter to service', async () => {
      await controller.listBackups('full');

      expect(backupService.listBackups).toHaveBeenCalledWith(
        expect.objectContaining({ type: BackupType.FULL }),
      );
    });

    it('should pass status filter to service', async () => {
      await controller.listBackups(undefined, 'completed');

      expect(backupService.listBackups).toHaveBeenCalledWith(
        expect.objectContaining({ status: BackupStatus.COMPLETED }),
      );
    });

    it('should throw BadRequestException for invalid type', async () => {
      await expect(controller.listBackups('invalid-type')).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid status', async () => {
      await expect(controller.listBackups(undefined, 'invalid-status')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should use default limit of 50', async () => {
      await controller.listBackups();

      expect(backupService.listBackups).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 50, skip: 0 }),
      );
    });

    it('should parse limit and skip from query strings', async () => {
      await controller.listBackups(undefined, undefined, '10', '20');

      expect(backupService.listBackups).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 10, skip: 20 }),
      );
    });
  });

  // ─── GET /admin/backups/:id ────────────────────────────────────────────────

  describe('getBackup', () => {
    it('should return backup when found', async () => {
      const mockBackup = { _id: 'backup-id', type: BackupType.FULL };
      backupService.getBackupById.mockResolvedValue(mockBackup);

      const result = await controller.getBackup('backup-id');

      expect(result).toEqual(mockBackup);
    });

    it('should throw NotFoundException when backup not found', async () => {
      backupService.getBackupById.mockResolvedValue(null);

      await expect(controller.getBackup('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  // ─── POST /admin/backups/full ──────────────────────────────────────────────

  describe('triggerFullBackup', () => {
    it('should call createFullBackup and return result', async () => {
      const result = await controller.triggerFullBackup();

      expect(backupService.createFullBackup).toHaveBeenCalled();
      expect(result.backup).toBeDefined();
      expect(result.message).toBeDefined();
    });
  });

  // ─── POST /admin/backups/incremental ──────────────────────────────────────

  describe('triggerIncrementalBackup', () => {
    it('should call createIncrementalBackup and return result', async () => {
      const result = await controller.triggerIncrementalBackup();

      expect(backupService.createIncrementalBackup).toHaveBeenCalled();
      expect(result.backup).toBeDefined();
      expect(result.message).toBeDefined();
    });
  });
});
