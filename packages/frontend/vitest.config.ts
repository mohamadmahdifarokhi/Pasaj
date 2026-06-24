import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

/**
 * Vitest configuration for Pasaj frontend (Next.js 15).
 *
 * Uses jsdom environment for React component testing.
 * Supports both unit tests and property-based tests with fast-check.
 *
 * Usage:
 *   pnpm test                         # Run all tests
 *   pnpm test:unit                    # Run unit tests only
 *   pnpm test:coverage                # Run with coverage report
 */
export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    include: [
      'src/**/*.spec.ts',
      'src/**/*.spec.tsx',
      'src/**/*.test.ts',
      'src/**/*.test.tsx',
    ],
    exclude: ['**/node_modules/**', '**/.next/**'],
    testTimeout: 15000,
    setupFiles: ['./src/test-utils/vitest.setup.ts'],
    css: {
      modules: {
        classNameStrategy: 'non-scoped',
      },
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'text-summary', 'lcov', 'html'],
      reportsDirectory: './coverage',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.spec.{ts,tsx}',
        'src/**/*.test.{ts,tsx}',
        'src/**/test-utils/**',
        'src/**/*.d.ts',
        'src/app/layout.tsx',
      ],
      thresholds: {
        lines: 50,
        functions: 50,
        branches: 40,
        statements: 50,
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
