import { defineConfig } from 'vitest/config';
import path from 'path';

/**
 * Vitest configuration for Pasaj shared package.
 *
 * Tests shared types, utilities, and validation logic.
 * Supports both unit tests and property-based tests with fast-check.
 *
 * Usage:
 *   pnpm test                         # Run all tests
 *   pnpm test:coverage                # Run with coverage report
 */
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: [
      'src/**/*.spec.ts',
      'src/**/*.test.ts',
    ],
    exclude: ['**/node_modules/**', '**/dist/**'],
    testTimeout: 15000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'text-summary', 'lcov', 'html'],
      reportsDirectory: './coverage',
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.spec.ts',
        'src/**/*.test.ts',
        'src/**/*.d.ts',
        'src/index.ts',
      ],
      thresholds: {
        lines: 70,
        functions: 70,
        branches: 60,
        statements: 70,
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
