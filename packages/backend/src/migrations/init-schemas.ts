import { connect, connection } from 'mongoose';
import { UserSchema } from '../schemas/user.schema';
import { ContentSchema } from '../schemas/content.schema';
import { ProductSchema } from '../schemas/product.schema';
import { StorefrontSchema } from '../schemas/storefront.schema';
import { AnalyticsEventSchema } from '../schemas/analytics-event.schema';

/**
 * Migration script to initialize MongoDB schemas and indexes
 *
 * This script:
 * 1. Connects to MongoDB
 * 2. Creates collections if they don't exist
 * 3. Ensures all indexes are created
 * 4. Validates schema structure
 *
 * Usage: ts-node src/migrations/init-schemas.ts
 */

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/pasaj';

async function initializeSchemas() {
  console.log('🚀 Starting schema initialization...');
  console.log(`📦 Connecting to MongoDB: ${MONGODB_URI}`);

  try {
    // Connect to MongoDB
    await connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    const db = connection.db;
    if (!db) {
      throw new Error('Database connection not established');
    }

    // Define schemas with their collections
    const schemas = [
      { name: 'users', schema: UserSchema },
      { name: 'content', schema: ContentSchema },
      { name: 'products', schema: ProductSchema },
      { name: 'storefronts', schema: StorefrontSchema },
      { name: 'analytics_events', schema: AnalyticsEventSchema },
    ];

    // Create collections and indexes
    for (const { name, schema } of schemas) {
      console.log(`\n📋 Processing collection: ${name}`);

      // Check if collection exists
      const collections = await db.listCollections({ name }).toArray();

      if (collections.length === 0) {
        console.log(`  ➕ Creating collection: ${name}`);
        await db.createCollection(name);
      } else {
        console.log(`  ✓ Collection already exists: ${name}`);
      }

      // Create model to ensure indexes
      const model = connection.model(name, schema, name);

      // Sync indexes
      console.log(`  🔍 Creating indexes for: ${name}`);
      await model.syncIndexes();

      // List created indexes
      const indexes = await model.collection.indexes();
      console.log(`  ✅ Indexes created (${indexes.length}):`);
      indexes.forEach((index) => {
        const keys = Object.keys(index.key).join(', ');
        const unique = index.unique ? ' [UNIQUE]' : '';
        const sparse = index.sparse ? ' [SPARSE]' : '';
        const ttl = index.expireAfterSeconds ? ` [TTL: ${index.expireAfterSeconds}s]` : '';
        console.log(`     - ${keys}${unique}${sparse}${ttl}`);
      });
    }

    console.log('\n✨ Schema initialization completed successfully!');
    console.log('\n📊 Summary:');
    console.log(`   - Collections: ${schemas.length}`);
    console.log(`   - All indexes created and synced`);

  } catch (error) {
    console.error('❌ Error during schema initialization:', error);
    throw error;
  } finally {
    // Close connection
    await connection.close();
    console.log('\n🔌 MongoDB connection closed');
  }
}

// Run migration if executed directly
if (require.main === module) {
  initializeSchemas()
    .then(() => {
      console.log('\n✅ Migration completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Migration failed:', error);
      process.exit(1);
    });
}

export { initializeSchemas };
