import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';

export interface PostData {
  id: string;
  source: 'arvan' | 'github' | 'manual';
  mediaUrl: string;
  thumbnailUrl?: string;
  caption?: string;
  instagramId?: string;
  fileSizeBytes?: number;
  createdAt: Date;
}

/**
 * StorageAbstractionService
 *
 * Implements the 3-path Instagram sync architecture:
 *
 * Path 1 — Primary (Arvan available):
 *   External VPS → Arvan Storage (S3)
 *   Internal server reads Arvan URLs from DB
 *
 * Path 2 — Fallback (Arvan down, GitHub available):
 *   External VPS → GitHub (commit images + JSON)
 *   Internal server git pull (cron job) → processes new files
 *
 * Path 3 — Emergency (everything down):
 *   Admin manual upload panel → uploads directly to internal storage
 *
 * The abstraction layer selects the correct path automatically.
 */
@Injectable()
export class StorageAbstractionService {
  private readonly logger = new Logger(StorageAbstractionService.name);

  constructor(private readonly configService: ConfigService) {}

  /**
   * Main entry point — selects the correct path automatically.
   * Used by the internal server to fetch posts.
   */
  async getPosts(userId: string, limit = 20): Promise<PostData[]> {
    if (await this.isArvanAvailable()) {
      this.logger.log(`[Path 1] Fetching posts from Arvan for user ${userId}`);
      return this.fetchFromArvan(userId, limit);
    }

    if (await this.isGithubAvailable()) {
      this.logger.log(`[Path 2] Fetching posts from GitHub local for user ${userId}`);
      return this.fetchFromGithubLocal(userId, limit);
    }

    this.logger.warn(`[Path 3] Both Arvan and GitHub unavailable — using manual uploads for user ${userId}`);
    return this.fetchFromManualUpload(userId, limit);
  }

  // ─── Path 1: Arvan ────────────────────────────────────────────────────────

  async isArvanAvailable(): Promise<boolean> {
    const endpoint = this.configService.get<string>('ARVAN_ENDPOINT');
    if (!endpoint) return false;
    try {
      await axios.get(`${endpoint}/health`, { timeout: 3000 });
      return true;
    } catch {
      this.logger.warn('Arvan health check failed — switching to fallback');
      return false;
    }
  }

  /**
   * Path 1: Read Arvan CDN URLs from the database.
   * The internal server makes NO outbound calls — it only reads URLs.
   */
  private async fetchFromArvan(userId: string, limit: number): Promise<PostData[]> {
    // The VPS has already uploaded to Arvan and stored the URLs in MongoDB.
    // We simply return the CDN URLs — no outbound calls needed.
    // This method is called by the content service which queries MongoDB directly.
    // Returning empty here; the content service handles the actual DB query.
    return [];
  }

  // ─── Path 2: GitHub ───────────────────────────────────────────────────────

  async isGithubAvailable(): Promise<boolean> {
    const repoPath = this.configService.get<string>('GITHUB_LOCAL_REPO_PATH');
    if (!repoPath) return false;
    try {
      return fs.existsSync(repoPath);
    } catch {
      return false;
    }
  }

  /**
   * Path 2: Read from local git-pulled repository.
   * The cron job runs `git pull` every X hours.
   * New JSON manifests are processed and content is created.
   */
  private async fetchFromGithubLocal(userId: string, limit: number): Promise<PostData[]> {
    const repoPath = this.configService.get<string>('GITHUB_LOCAL_REPO_PATH', '/data/instagram-sync');
    const manifestPath = path.join(repoPath, userId, 'manifest.json');

    if (!fs.existsSync(manifestPath)) {
      this.logger.warn(`No manifest found at ${manifestPath}`);
      return [];
    }

    try {
      const raw = fs.readFileSync(manifestPath, 'utf-8');
      const manifest: any[] = JSON.parse(raw);

      return manifest.slice(0, limit).map((item) => ({
        id: item.id,
        source: 'github' as const,
        mediaUrl: path.join(repoPath, userId, item.filename),
        thumbnailUrl: item.thumbnail ? path.join(repoPath, userId, item.thumbnail) : undefined,
        caption: item.caption,
        instagramId: item.instagramId,
        fileSizeBytes: item.fileSizeBytes,
        createdAt: new Date(item.createdAt),
      }));
    } catch (err) {
      this.logger.error('Failed to read GitHub local manifest', err);
      return [];
    }
  }

  /**
   * Path 2: Process new files from git pull.
   * Called by the cron job after `git pull`.
   */
  async processGithubPullResults(userId: string): Promise<{ processed: number; errors: number }> {
    const posts = await this.fetchFromGithubLocal(userId, 1000);
    let processed = 0;
    let errors = 0;

    for (const post of posts) {
      try {
        // Mark as processed in a local state file
        const repoPath = this.configService.get<string>('GITHUB_LOCAL_REPO_PATH', '/data/instagram-sync');
        const processedPath = path.join(repoPath, userId, '.processed');
        const processedIds = fs.existsSync(processedPath)
          ? new Set(fs.readFileSync(processedPath, 'utf-8').split('\n'))
          : new Set<string>();

        if (!processedIds.has(post.id)) {
          processedIds.add(post.id);
          fs.writeFileSync(processedPath, Array.from(processedIds).join('\n'));
          processed++;
        }
      } catch {
        errors++;
      }
    }

    return { processed, errors };
  }

  // ─── Path 3: Manual Upload ────────────────────────────────────────────────

  /**
   * Path 3: Fetch from manual uploads stored in local DB.
   * This always works regardless of external service availability.
   */
  private async fetchFromManualUpload(userId: string, limit: number): Promise<PostData[]> {
    // Manual uploads are stored as regular Content documents with source='upload'
    // The content service handles this — returning empty here.
    return [];
  }

  // ─── Status ───────────────────────────────────────────────────────────────

  async getSystemStatus(): Promise<{
    activePath: 1 | 2 | 3;
    arvanAvailable: boolean;
    githubAvailable: boolean;
    description: string;
  }> {
    const arvanAvailable = await this.isArvanAvailable();
    const githubAvailable = await this.isGithubAvailable();

    if (arvanAvailable) {
      return { activePath: 1, arvanAvailable, githubAvailable, description: 'مسیر اصلی (آروان) فعال است' };
    }
    if (githubAvailable) {
      return { activePath: 2, arvanAvailable, githubAvailable, description: 'مسیر پشتیبان (گیت‌هاب) فعال است' };
    }
    return { activePath: 3, arvanAvailable, githubAvailable, description: 'مسیر اضطراری (آپلود دستی) فعال است' };
  }
}
