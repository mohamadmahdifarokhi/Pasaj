/**
 * Security Module
 * Registers global security middleware including CSP headers and NoSQL injection prevention.
 * Requirements: 19.1 (Security and Authentication)
 */

import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CspMiddleware } from './csp.middleware';
import { NoSqlInjectionGuard } from './nosql-injection.guard';

@Module({
  providers: [
    {
      provide: APP_GUARD,
      useClass: NoSqlInjectionGuard,
    },
  ],
})
export class SecurityModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CspMiddleware).forRoutes('*');
  }
}
