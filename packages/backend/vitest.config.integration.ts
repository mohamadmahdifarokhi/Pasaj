import { defineConfig } from 'vitest/config';
import path from 'path';

/**
 * Vitest configuration for backend integration tests.
 *
 * Integration tests require running services (MongoDB, Redis).
 * Use docker-compose.test.yml to start test services before running.
 *
 * Usage:
 *   pnpm test:integration
 */
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    root: './src',
    include: ['**/*.integration.spec.ts'],
    exclude: ['**/node_modules/**', '**/dist/**'],
    testTimeout: 60000,
    hookTimeout: 60000,
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
    setupFiles: ['./src/test-utils/vitest.setup.ts'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@pasaj/shared': path.resolve(__dirname, '../shared/src/index.ts'),
    },
  },
});
