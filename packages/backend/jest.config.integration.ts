import type { Config } from 'jest';

/**
 * Jest configuration for integration tests.
 *
 * Integration tests connect to real services (MongoDB Memory Server, etc.)
 * and test the full request/response cycle. They are slower than unit tests
 * and run serially to avoid resource conflicts.
 *
 * Run with: pnpm test:integration
 */
const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  // Match only integration test files
  testMatch: ['**/*.integration.spec.ts'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.spec.ts',
    '!src/**/*.interface.ts',
    '!src/main.ts',
    '!src/migrations/**',
    '!src/**/*.module.ts',
  ],
  coverageDirectory: 'coverage-integration',
  coverageReporters: ['text', 'lcov', 'html'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@pasaj/shared$': '<rootDir>/../shared/src/index.ts',
  },
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      {
        tsconfig: {
          esModuleInterop: true,
          allowSyntheticDefaultImports: true,
        },
      },
    ],
  },
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  globalSetup: '<rootDir>/jest.global-setup.js',
  globalTeardown: '<rootDir>/jest.global-teardown.js',
  // Integration tests run serially to avoid MongoDB Memory Server conflicts
  maxWorkers: 1,
  // Longer timeout for integration tests that spin up real services
  testTimeout: 180000,
  // Force exit after tests complete to avoid hanging async operations
  forceExit: true,
};

export default config;
