/**
 * Redis Mock Utilities
 *
 * Provides a mock Redis client for unit tests that don't need
 * a real Redis connection. Uses ioredis-mock for in-memory Redis emulation.
 *
 * Note: This file is intentionally compiled with the production build
 * but only used in test files. The ioredis-mock package may not be
 * available in all environments, so we use a safe require() with fallback.
 */

/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */
let RedisMock: any;
try {
  RedisMock = require('ioredis-mock');
  if (RedisMock && RedisMock.default) RedisMock = RedisMock.default;
} catch {
  // ioredis-mock not available (production build) — provide a no-op stub
  RedisMock = class MockRedis {
    data = new Map<string, string>();
    async get(key: string) { return this.data.get(key) ?? null; }
    async set(key: string, value: string) { this.data.set(key, value); return 'OK'; }
    async del(key: string) { this.data.delete(key); return 1; }
    async flushall() { this.data.clear(); return 'OK'; }
    async quit() { return 'OK'; }
    pipeline() { return { exec: async () => [] }; }
  };
}
/* eslint-enable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */

let _redisMockInstance: InstanceType<typeof RedisMock> | null = null;

/**
 * Create or return the shared Redis mock instance.
 * The mock supports most Redis commands in-memory.
 */
export function createRedisMock(): InstanceType<typeof RedisMock> {
  if (!_redisMockInstance) {
    _redisMockInstance = new RedisMock();
  }
  return _redisMockInstance;
}

/**
 * Reset the Redis mock (flush all data).
 * Call this in beforeEach/afterEach to isolate tests.
 */
export async function resetRedisMock(): Promise<void> {
  if (_redisMockInstance) {
    await _redisMockInstance.flushall();
  }
}

/**
 * Disconnect and destroy the Redis mock instance.
 * Call this in afterAll for cleanup.
 */
export async function destroyRedisMock(): Promise<void> {
  if (_redisMockInstance) {
    await _redisMockInstance.quit();
    _redisMockInstance = null;
  }
}

/**
 * Create a NestJS-compatible Redis provider for testing.
 * Use this when you need to inject Redis into a NestJS testing module.
 *
 * @example
 * const module = await Test.createTestingModule({
 *   providers: [
 *     getRedisTestProvider(),
 *     MyService,
 *   ],
 * }).compile();
 */
export function getRedisTestProvider(token: string = 'REDIS_CLIENT') {
  return {
    provide: token,
    useFactory: () => createRedisMock(),
  };
}
