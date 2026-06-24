import { registerAs } from '@nestjs/config';

export default registerAs('typesense', () => ({
  host: process.env.TYPESENSE_HOST || 'localhost',
  port: parseInt(process.env.TYPESENSE_PORT || '8108', 10),
  protocol: process.env.TYPESENSE_PROTOCOL || 'http',
  apiKey: process.env.TYPESENSE_API_KEY || 'xyz',
  connectionTimeoutSeconds: 10,
  numRetries: 3,
  retryIntervalSeconds: 0.1,
  healthcheckIntervalSeconds: 60,
  logLevel: process.env.NODE_ENV === 'production' ? 'warn' : 'debug',
}));
