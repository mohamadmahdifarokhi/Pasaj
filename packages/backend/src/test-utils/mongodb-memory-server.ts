/**
 * Shared MongoDB Memory Server instance for integration tests
 * This prevents multiple downloads of MongoDB binary and speeds up tests
 */

import { MongoMemoryServer } from 'mongodb-memory-server';

let mongod: MongoMemoryServer | null = null;

/**
 * Get or create a shared MongoDB Memory Server instance
 * This reuses the same instance across all tests to avoid timeouts
 */
export async function getMongoMemoryServer(): Promise<MongoMemoryServer> {
  if (!mongod) {
    mongod = await MongoMemoryServer.create({
      binary: {
        version: '6.0.12', // Use a specific version to avoid download issues
        downloadDir: './mongodb-binaries', // Cache binaries locally
      },
      instance: {
        dbName: 'test',
        storageEngine: 'wiredTiger',
      },
    });
  }
  return mongod;
}

/**
 * Stop the shared MongoDB Memory Server instance
 * Call this in global teardown
 */
export async function stopMongoMemoryServer(): Promise<void> {
  if (mongod) {
    await mongod.stop();
    mongod = null;
  }
}

/**
 * Get the URI of the shared MongoDB Memory Server
 */
export async function getMongoUri(): Promise<string> {
  const server = await getMongoMemoryServer();
  return server.getUri();
}
