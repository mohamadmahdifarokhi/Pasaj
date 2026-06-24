/**
 * Vitest setup file for Pasaj backend.
 *
 * Configures the test environment:
 * - Loads environment variables from .env.test
 * - Sets NODE_ENV to 'test'
 * - Provides Jest compatibility shim for existing tests
 * - Sets up MongoDB Memory Server for isolated tests
 */

import * as fs from 'fs';
import * as path from 'path';

// vi is only available when running under vitest — safe no-op in production build
/* eslint-disable @typescript-eslint/no-explicit-any */
let vi: any;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  vi = require('vitest').vi;
} catch {
  vi = { fn: () => () => {}, spyOn: () => {}, clearAllMocks: () => {}, resetAllMocks: () => {} };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// Load .env.test variables
const envTestPath = path.join(__dirname, '../../.env.test');
if (fs.existsSync(envTestPath)) {
  const envContent = fs.readFileSync(envTestPath, 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.substring(0, eqIndex).trim();
    const value = trimmed.substring(eqIndex + 1).trim();
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

// Ensure test environment
process.env.NODE_ENV = 'test';

// Jest compatibility shim - allows existing tests using jest.fn() to work with Vitest
(globalThis as any).jest = {
  fn: vi.fn,
  spyOn: vi.spyOn,
  clearAllMocks: () => vi.clearAllMocks(),
  resetAllMocks: () => vi.resetAllMocks(),
  restoreAllMocks: () => vi.restoreAllMocks(),
  useFakeTimers: () => vi.useFakeTimers(),
  useRealTimers: () => vi.useRealTimers(),
  advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms),
  runAllTimers: () => vi.runAllTimers(),
};

// Suppress console.log in tests unless DEBUG is set
if (!process.env.DEBUG) {
  const originalConsoleLog = console.log;
  console.log = (...args: unknown[]) => {
    // Allow test framework output through
    const msg = args[0];
    if (typeof msg === 'string' && (msg.startsWith('✓') || msg.startsWith('✗') || msg.startsWith('⚠'))) {
      originalConsoleLog(...args);
    }
  };
}
