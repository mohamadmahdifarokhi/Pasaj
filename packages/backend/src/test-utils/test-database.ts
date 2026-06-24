/**
 * Test database utilities
 * Provides MongoDB connection for integration tests
 */

import { Connection, connect } from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongod: MongoMemoryServer | null = null;
let mongoConnection: Connection | null = null;

/**
 * Connect to test database
 * Uses real MongoDB if available (from docker-compose), otherwise falls back to MongoDB Memory Server
 */
export async function connectTestDatabase(): Promise<{ uri: string; connection: Connection }> {
  // Try to use real MongoDB from docker-compose first
  const realMongoUri = process.env.TEST_MONGODB_URI || 'mongodb://pasaj_admin:pasaj_dev_password@localhost:27017/pasaj_test?authSource=admin';

  try {
    // Try to connect to real MongoDB with increased timeout
    mongoConnection = (await connect(realMongoUri, {
      serverSelectionTimeoutMS: 10000, // 10 second timeout
      connectTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    })).connection;

    console.log('✓ Connected to real MongoDB for tests');
    return { uri: realMongoUri, connection: mongoConnection };
  } catch (error) {
    console.log('⚠ Real MongoDB not available, using MongoDB Memory Server...');
    console.log(`   Error: ${error.message}`);

    // Fall back to MongoDB Memory Server with optimized configuration
    if (!mongod) {
      mongod = await MongoMemoryServer.create({
        binary: {
          version: '6.0.12',
          downloadDir: './mongodb-binaries',
          // Skip MD5 check to speed up download
          checkMD5: false,
        },
        instance: {
          dbName: 'test',
          storageEngine: 'wiredTiger',
          // Reduce memory usage
          args: ['--nojournal', '--quiet'],
        },
        // Increase spawn timeout
        spawn: {
          timeout: 180000, // 3 minutes
        },
      });
    }

    const uri = mongod.getUri();
    mongoConnection = (await connect(uri, {
      serverSelectionTimeoutMS: 30000,
      connectTimeoutMS: 30000,
    })).connection;

    console.log('✓ Connected to MongoDB Memory Server for tests');
    return { uri, connection: mongoConnection };
  }
}

/**
 * Disconnect from test database and clean up
 */
export async function disconnectTestDatabase(): Promise<void> {
  if (mongoConnection) {
    await mongoConnection.dropDatabase();
    await mongoConnection.close();
    mongoConnection = null;
  }

  if (mongod) {
    await mongod.stop();
    mongod = null;
  }
}

/**
 * Clean all collections in the test database
 */
export async function cleanTestDatabase(connection: Connection): Promise<void> {
  const collections = connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
}
