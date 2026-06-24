# Test Infrastructure

## Overview

The Pasaj backend uses **Vitest** as the primary test runner for unit tests and property-based tests, with **fast-check** for property-based testing. Integration tests that require NestJS module bootstrapping can still use Jest via `pnpm test:jest`.

## Running Tests

```bash
# Run all Vitest tests (property tests + factory tests)
pnpm test

# Watch mode
pnpm test:watch

# Run with coverage
pnpm test:coverage

# Run property-based tests only
pnpm test:property

# Run integration tests (requires test services)
pnpm test:integration

# Run legacy Jest tests
pnpm test:jest
```

## Test Categories

### Unit Tests (`*.spec.ts`)
Standard unit tests for individual functions and services.

### Property-Based Tests (`*.property.spec.ts`)
Tests using fast-check to verify properties hold across many random inputs.

### Integration Tests (`*.integration.spec.ts`)
Tests requiring real database/Redis connections. Run with `docker-compose.test.yml`.

### Factory Tests (`factories/*.spec.ts`)
Tests verifying the test data factories produce valid data.

## Test Data Factories

Located in `src/test-utils/factories/`. Use these to generate consistent test data:

```typescript
import {
  UserFactory,
  ContentFactory,
  ProductFactory,
  StorefrontFactory,
  SubscriptionFactory,
  UploadSessionFactory,
  AnalyticsEventFactory,
} from '../test-utils/factories';

// Basic usage
const user = UserFactory.build();
const users = UserFactory.buildMany(5);

// With overrides
const premiumUser = UserFactory.buildWithTier('enterprise');
const verifiedUser = UserFactory.buildVerified();

// Content
const video = ContentFactory.buildVideo({ userId: 'user_1' });
const image = ContentFactory.buildImage({ userId: 'user_1' });
const instagramContent = ContentFactory.buildFromInstagram();

// Products
const product = ProductFactory.build({ userId: 'user_1' });
const productWithVariants = ProductFactory.buildWithVariants();
const discountedProduct = ProductFactory.buildDiscounted();

// Subscriptions
const sub = SubscriptionFactory.build({ plan: 'growth' });
const nearQuota = SubscriptionFactory.buildNearQuota();
const overQuota = SubscriptionFactory.buildOverQuota();

// Upload sessions
const session = UploadSessionFactory.build();
const partial = UploadSessionFactory.buildPartial(50); // 50% complete
const completed = UploadSessionFactory.buildCompleted();

// Analytics
const events = AnalyticsEventFactory.buildTimeSeries(100, {
  userId: 'user_1',
  contentId: 'content_1',
});
```

## Redis Mock

For unit tests that need Redis without a real connection:

```typescript
import { createRedisMock, resetRedisMock, getRedisTestProvider } from '../test-utils/redis-mock';

// Direct usage
const redis = createRedisMock();
await redis.set('key', 'value');
const val = await redis.get('key');

// In NestJS testing module
const module = await Test.createTestingModule({
  providers: [
    getRedisTestProvider(),
    MyService,
  ],
}).compile();

// Reset between tests
beforeEach(async () => {
  await resetRedisMock();
});
```

## Test Database

### Unit Tests (No External Dependencies)
Unit tests use MongoDB Memory Server - no Docker required:

```typescript
import { connectTestDatabase, disconnectTestDatabase } from '../test-utils/test-database';

let connection;

beforeAll(async () => {
  const result = await connectTestDatabase();
  connection = result.connection;
});

afterAll(async () => {
  await disconnectTestDatabase();
});
```

### Integration Tests (Docker Required)
Start test services first:

```bash
# Start test MongoDB (port 27018) and Redis (port 6381)
docker compose -f docker-compose.test.yml up -d

# Run integration tests
pnpm test:integration

# Stop test services
docker compose -f docker-compose.test.yml down -v
```

## Configuration Files

- `vitest.config.ts` - Main Vitest config (unit + property tests)
- `vitest.config.integration.ts` - Integration test config
- `.env.test` - Test environment variables
- `jest.config.ts` - Legacy Jest config (for NestJS integration tests)

## Jest Compatibility

The Vitest setup includes a Jest compatibility shim (`vitest.setup.ts`) that provides `jest.fn()`, `jest.spyOn()`, etc. This allows existing tests written for Jest to run under Vitest without modification.
