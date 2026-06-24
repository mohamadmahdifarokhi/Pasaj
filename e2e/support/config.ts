/**
 * Central configuration for the e2e suite.
 * Override via environment variables when running against other environments.
 */
export const config = {
  baseUrl: process.env.E2E_BASE_URL || 'http://localhost:3000',
  apiUrl: process.env.E2E_API_URL || 'http://localhost:3001/api',
  headed: process.env.HEADED === '1' || process.env.HEADED === 'true',
  slowMo: process.env.SLOWMO ? parseInt(process.env.SLOWMO, 10) : 0,
  defaultTimeout: 30000,
  // Seeded credentials (override via env for real environments)
  admin: {
    email: process.env.E2E_ADMIN_EMAIL || 'admin@pasaj.ir',
    password: process.env.E2E_ADMIN_PASSWORD || 'Admin123!',
  },
  user: {
    email: process.env.E2E_USER_EMAIL || '',
    password: process.env.E2E_USER_PASSWORD || '',
  },
};
