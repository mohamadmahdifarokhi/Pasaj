/**
 * Test Data Factories
 *
 * Provides consistent, type-safe factory functions for generating test data.
 * Each factory creates realistic data with sensible defaults that can be overridden.
 *
 * Usage:
 *   import { UserFactory, ContentFactory, ProductFactory } from '../test-utils/factories';
 *
 *   const user = UserFactory.build();
 *   const user = UserFactory.build({ email: 'custom@example.com' });
 *   const users = UserFactory.buildMany(5);
 */

export { UserFactory } from './user.factory';
export { ContentFactory } from './content.factory';
export { ProductFactory } from './product.factory';
export { StorefrontFactory } from './storefront.factory';
export { SubscriptionFactory } from './subscription.factory';
export { UploadSessionFactory } from './upload-session.factory';
export { AnalyticsEventFactory } from './analytics-event.factory';
