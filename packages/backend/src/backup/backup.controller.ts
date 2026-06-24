import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BackupService } from './backup.service';
import { BackupType, BackupStatus } from '../schemas/backup.schema';

/**
 * Admin backup controller
 *
 * Requirement 22.1: Full database backup every 24 hours
 * Requirement 22.2: Retain daily backups for minimum 30 days
 *
 * Endpoints:
 *   GET  /api/admin/backups          — list recent backups
 *   GET  /api/admin/backups/:id      — get a single backup record
 *   POST /api/admin/backups/full     — trigger a full backup immediately
 *   POST /api/admin/backups/incremental — trigger an incremental backup immediately
 */
@Controller('admin/backups')
@UseGuards(JwtAuthGuard)
export class BackupController {
  constructor(private readonly backupService: BackupService) {}

  /**
   * List recent backup records.
   *
   * Query params:
   *   type   — 'full' | 'incremental'
   *   status — 'pending' | 'in_progress' | 'completed' | 'failed' | 'verified'
   *   limit  — number of results (default 50)
   *   skip   — offset (default 0)
   */
  @Get()
  @HttpCode(HttpStatus.OK)
  async listBackups(
    @Query('type') type?: string,
    @Query('status') status?: string,
    @Query('limit') limit?: string,
    @Query('skip') skip?: string,
  ) {
    const parsedType = type as BackupType | undefined;
    const parsedStatus = status as BackupStatus | undefined;
    const parsedLimit = limit ? parseInt(limit, 10) : 50;
    const parsedSkip = skip ? parseInt(skip, 10) : 0;

    if (type && !Object.values(BackupType).includes(parsedType as BackupType)) {
      throw new BadRequestException(`نوع پشتیبان نامعتبر است: ${type}`);
    }

    if (status && !Object.values(BackupStatus).includes(parsedStatus as BackupStatus)) {
      throw new BadRequestException(`وضعیت پشتیبان نامعتبر است: ${status}`);
    }

    const { backups, total } = await this.backupService.listBackups({
      type: parsedType,
      status: parsedStatus,
      limit: parsedLimit,
      skip: parsedSkip,
    });

    return {
      backups,
      total,
      limit: parsedLimit,
      skip: parsedSkip,
    };
  }

  /**
   * Get a single backup record by ID.
   */
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  async getBackup(@Param('id') id: string) {
    const backup = await this.backupService.getBackupById(id);
    if (!backup) {
      throw new NotFoundException('پشتیبان یافت نشد');
    }
    return backup;
  }

  /**
   * Trigger a full backup immediately.
   * Requirement 22.1
   */
  @Post('full')
  @HttpCode(HttpStatus.ACCEPTED)
  async triggerFullBackup() {
    const backup = await this.backupService.createFullBackup();
    return {
      message: 'پشتیبان‌گیری کامل آغاز شد',
      backup,
    };
  }

  /**
   * Trigger an incremental backup immediately.
   * Requirement 22.6
   */
  @Post('incremental')
  @HttpCode(HttpStatus.ACCEPTED)
  async triggerIncrementalBackup() {
    const backup = await this.backupService.createIncrementalBackup();
    return {
      message: 'پشتیبان‌گیری افزایشی آغاز شد',
      backup,
    };
  }
}
