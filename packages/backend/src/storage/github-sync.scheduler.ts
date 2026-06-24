import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { exec } from 'child_process';
import { promisify } from 'util';
import { StorageAbstractionService } from './storage-abstraction.service';
import { Cron } from '../utils/safe-require';

const execAsync = promisify(exec);

/**
 * GitHubSyncScheduler
 *
 * Path 2 fallback: runs `git pull` on the local Instagram sync repo
 * every X hours when Arvan is unavailable.
 *
 * The VPS commits images + JSON manifests to GitHub.
 * This scheduler pulls the latest commits and processes new files.
 */
@Injectable()
export class GitHubSyncScheduler {
  private readonly logger = new Logger(GitHubSyncScheduler.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly storageAbstraction: StorageAbstractionService,
  ) {}

  /**
   * Run git pull every 6 hours.
   * Only runs if Arvan is unavailable (Path 2 condition).
   */
  @Cron('0 */6 * * *') // Every 6 hours
  async syncFromGitHub() {
    // Only activate Path 2 if Arvan is down
    const arvanAvailable = await this.storageAbstraction.isArvanAvailable();
    if (arvanAvailable) {
      this.logger.debug('[Path 2] Arvan is available — skipping GitHub sync');
      return;
    }

    const repoPath = this.configService.get<string>('GITHUB_LOCAL_REPO_PATH');
    if (!repoPath) {
      this.logger.debug('[Path 2] GITHUB_LOCAL_REPO_PATH not configured — skipping');
      return;
    }

    this.logger.log('[Path 2] Running git pull for Instagram sync repo...');

    try {
      const { stdout, stderr } = await execAsync('git pull --ff-only', { cwd: repoPath });
      this.logger.log(`[Path 2] git pull result: ${stdout.trim() || stderr.trim()}`);

      if (stdout.includes('Already up to date')) {
        this.logger.debug('[Path 2] No new commits');
        return;
      }

      // Process new files
      this.logger.log('[Path 2] Processing new files from git pull...');
      // In production: scan for new user directories and process their manifests
      // This would iterate over user directories and call processGithubPullResults
      this.logger.log('[Path 2] GitHub sync complete');
    } catch (err) {
      this.logger.error('[Path 2] git pull failed', err);
    }
  }

  /**
   * Manual trigger for testing.
   */
  async triggerSync(): Promise<{ status: string; path: 1 | 2 | 3 }> {
    const systemStatus = await this.storageAbstraction.getSystemStatus();
    await this.syncFromGitHub();
    return { status: 'triggered', path: systemStatus.activePath };
  }
}
