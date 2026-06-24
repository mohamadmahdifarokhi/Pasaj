import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { UserDocument } from '../../schemas/user.schema';

/**
 * AdminRoleGuard
 *
 * Ensures the authenticated user has admin privileges.
 * Must be used AFTER JwtAuthGuard so that req.user is populated.
 *
 * Requirements:
 * - 21.1: Admin interface for reviewing flagged Content_Items
 * - 21.2: Allow platform administrators to remove Content_Items
 */
@Injectable()
export class AdminRoleGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user as UserDocument | undefined;

    if (!user || !user.isAdmin) {
      throw new ForbiddenException('دسترسی به این بخش فقط برای مدیران سیستم مجاز است');
    }

    return true;
  }
}
