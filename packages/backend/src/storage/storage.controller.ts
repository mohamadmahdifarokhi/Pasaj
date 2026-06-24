import { Controller, Get, UseGuards, Request, Logger, Post, Param, Res } from '@nestjs/common';
import { Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';
import { StorageService } from './storage.service';
import { StorageAbstractionService } from './storage-abstraction.service';
import { MediaDownloadService } from './media-download.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminRoleGuard } from '../auth/guards/admin-role.guard';

/**
 * Storage Controller
 * Provides endpoints for storage usage information
 * Requirements: 13.9 (Display storage usage as percentage)
 */
@Controller('storage')
@UseGuards(JwtAuthGuard)
export class StorageController {
  private readonly logger = new Logger(StorageController.name);

  constructor(
    private readonly storageService: StorageService,
    private readonly storageAbstraction: StorageAbstractionService,
    private readonly mediaDownload: MediaDownloadService,
  ) {}

  /**
   * Get current storage usage statistics
   * Requirements: 13.9
   */
  @Get('usage')
  async getStorageUsage(@Request() req: any) {
    const userId = req.user.userId;
    const plan = req.user.subscription?.plan || 'free';

    this.logger.log(`Getting storage usage for user ${userId} (plan: ${plan})`);

    const stats = await this.storageService.getStorageStats(userId, plan);

    // Add formatted strings for display
    const formatted = {
      used: this.storageService.formatBytes(stats.usedBytes),
      quota: this.storageService.formatBytes(stats.quotaBytes),
      remaining: this.storageService.formatBytes(stats.remainingBytes),
    };

    return {
      ...stats,
      formatted,
    };
  }

  /**
   * Check if user is near storage quota (80% threshold)
   * Requirements: 13.10
   */
  @Get('quota-warning')
  async getQuotaWarning(@Request() req: any) {
    const userId = req.user.userId;
    const plan = req.user.subscription?.plan || 'free';

    this.logger.log(`Checking quota warning for user ${userId} (plan: ${plan})`);

    const warning = await this.storageService.isNearQuota(userId, plan);

    let message: string;
    if (warning.isNearQuota) {
      message = `Warning: You have used ${warning.percentageUsed.toFixed(1)}% of your storage quota. Consider upgrading your plan or deleting unused content.`;
    } else {
      message = `You have used ${warning.percentageUsed.toFixed(1)}% of your storage quota.`;
    }

    return {
      ...warning,
      message,
    };
  }

  /**
   * GET /api/storage/system-status — admin only
   */
  @Get('system-status')
  @UseGuards(AdminRoleGuard)
  async getSystemStatus() {
    return this.storageAbstraction.getSystemStatus();
  }

  /**
   * POST /api/storage/download-media — download all media to local storage
   * Moves content from Instagram CDN to internal storage.
   */
  @Post('download-media')
  async downloadMedia(@Request() req: any) {
    const userId = req.user.userId;
    const result = await this.mediaDownload.downloadAllForUser(userId);
    return {
      success: true,
      message: `دانلود کامل شد: ${result.downloaded} فایل ذخیره شد`,
      ...result,
    };
  }

  /**
   * GET /api/storage/local-stats — get local storage stats
   */
  @Get('local-stats')
  async getLocalStats(@Request() req: any) {
    return this.mediaDownload.getStorageStats(req.user.userId);
  }
}
