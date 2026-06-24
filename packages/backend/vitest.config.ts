import { defineConfig } from 'vitest/config';
import path from 'path';

/**
 * Vitest configuration for Pasaj backend.
 *
 * Supports three test categories:
 *   - Unit tests: *.spec.ts, *.test.ts
 *   - Property-based tests: *.property.spec.ts
 *   - Integration tests: *.integration.spec.ts
 *
 * Usage:
 *   pnpm test                         # Run all tests
 *   pnpm test:unit                    # Run unit tests only
 *   pnpm test:property                # Run property-based tests only
 *   pnpm test:integration             # Run integration tests only
 *   pnpm test:coverage                # Run with coverage report
 */
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    root: './src',
    include: [
      '**/*.property.spec.ts',
      '**/*.vitest.ts',
      '**/*.vitest.spec.ts',
      '**/factories/**/*.spec.ts',
    ],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/*.integration.spec.ts',
    ],
    testTimeout: 30000,
    hookTimeout: 30000,
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
    setupFiles: ['./src/test-utils/vitest.setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'text-summary', 'lcov', 'html'],
      reportsDirectory: './coverage',
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.spec.ts',
        'src/**/*.test.ts',
        'src/**/*.vitest.ts',
        'src/**/test-utils/**',
        'src/**/*.module.ts',
        'src/main.ts',
        'src/**/*.dto.ts',
        'src/**/*.interface.ts',
        'src/**/*.schema.ts',
      ],
      thresholds: {
        lines: 60,
        functions: 60,
        branches: 50,
        statements: 60,
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@pasaj/shared': path.resolve(__dirname, '../shared/src/index.ts'),
    },
  },
});
