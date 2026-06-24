/**
 * Jest Global Setup
 *
 * Runs once before all test suites. Sets up shared test infrastructure
 * such as environment variables for the test run.
 *
 * Note: MongoDB Memory Server is started per-test-suite (in test-database.ts)
 * to allow parallel test isolation. This global setup handles environment
 * configuration only.
 */

module.exports = async function globalSetup() {
  // Set NODE_ENV to test if not already set
  process.env.NODE_ENV = 'test';

  // Load test environment variables from .env.test
  const path = require('path');
  const fs = require('fs');

  const envTestPath = path.join(__dirname, '.env.test');
  if (fs.existsSync(envTestPath)) {
    const envContent = fs.readFileSync(envTestPath, 'utf-8');
    for (const line of envContent.split('\n')) {
      const trimmed = line.trim();
      // Skip comments and empty lines
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIndex = trimmed.indexOf('=');
      if (eqIndex === -1) continue;
      const key = trimmed.substring(0, eqIndex).trim();
      const value = trimmed.substring(eqIndex + 1).trim();
      // Only set if not already defined in environment
      if (!process.env[key]) {
        process.env[key] = value;
      }
    }
  }

  console.log('✓ Jest global setup complete (NODE_ENV=test)');
};
