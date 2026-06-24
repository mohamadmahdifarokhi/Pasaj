import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { SubscriptionService } from '../subscription.service';

/**
 * Guard to enforce storage quota limits before upload operations
 * Requirements: 13.2, 13.3, 13.4
 *
 * This guard checks if the user has sufficient storage quota before allowing
 * upload operations. It enforces the following quotas:
 * - Free: 10GB
 * - Starter: 50GB
 * - Growth: 150GB
 * - Enterprise: Unlimited
 *
 * When a user upgrades, new quota applies immediately (Req 13.3)
 * When a user downgrades, existing content is maintained but new uploads
 * exceeding the new quota are blocked (Req 13.4)
 */
@Injectable()
export class StorageQuotaGuard implements CanActivate {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const userId = request.user?.userId || request.user?.id;

    if (!userId) {
      throw new ForbiddenException('User not authenticated');
    }

    // Get file size from request body
    // For single uploads, it's in dto.fileSize
    // For batch uploads, we need to sum all file sizes
    let totalFileSize = 0;

    if (request.body?.fileSize) {
      // Single file upload
      totalFileSize = request.body.fileSize;
    } else if (request.body?.files && Array.isArray(request.body.files)) {
      // Batch upload - sum all file sizes
      totalFileSize = request.body.files.reduce(
        (sum: number, file: any) => sum + (file.fileSize || 0),
        0,
      );
    }

    if (totalFileSize === 0) {
      // If no file size specified, allow the request to proceed
      // The actual quota check will happen in the service layer
      return true;
    }

    // Check storage quota using SubscriptionService
    const quotaCheck = await this.subscriptionService.enforceStorageQuota(userId, totalFileSize);

    if (!quotaCheck.allowed) {
      throw new ForbiddenException(quotaCheck.message);
    }

    // Attach quota info to request for later use (e.g., logging, analytics)
    request.quotaCheck = quotaCheck;

    return true;
  }
}
