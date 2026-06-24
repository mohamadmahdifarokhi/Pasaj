/**
 * Jest Global Teardown
 *
 * Runs once after all test suites complete. Cleans up any shared
 * test infrastructure that was started during the test run.
 *
 * Note: Individual test suites are responsible for closing their own
 * MongoDB connections. This global teardown handles any remaining cleanup.
 */

module.exports = async function globalTeardown() {
  console.log('✓ Jest global teardown complete');
};
