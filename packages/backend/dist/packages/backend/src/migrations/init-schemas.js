"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initializeSchemas = initializeSchemas;
const mongoose_1 = require("mongoose");
const user_schema_1 = require("../schemas/user.schema");
const content_schema_1 = require("../schemas/content.schema");
const product_schema_1 = require("../schemas/product.schema");
const storefront_schema_1 = require("../schemas/storefront.schema");
const analytics_event_schema_1 = require("../schemas/analytics-event.schema");
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/pasaj';
async function initializeSchemas() {
    console.log('🚀 Starting schema initialization...');
    console.log(`📦 Connecting to MongoDB: ${MONGODB_URI}`);
    try {
        await (0, mongoose_1.connect)(MONGODB_URI);
        console.log('✅ Connected to MongoDB');
        const db = mongoose_1.connection.db;
        if (!db) {
            throw new Error('Database connection not established');
        }
        const schemas = [
            { name: 'users', schema: user_schema_1.UserSchema },
            { name: 'content', schema: content_schema_1.ContentSchema },
            { name: 'products', schema: product_schema_1.ProductSchema },
            { name: 'storefronts', schema: storefront_schema_1.StorefrontSchema },
            { name: 'analytics_events', schema: analytics_event_schema_1.AnalyticsEventSchema },
        ];
        for (const { name, schema } of schemas) {
            console.log(`\n📋 Processing collection: ${name}`);
            const collections = await db.listCollections({ name }).toArray();
            if (collections.length === 0) {
                console.log(`  ➕ Creating collection: ${name}`);
                await db.createCollection(name);
            }
            else {
                console.log(`  ✓ Collection already exists: ${name}`);
            }
            const model = mongoose_1.connection.model(name, schema, name);
            console.log(`  🔍 Creating indexes for: ${name}`);
            await model.syncIndexes();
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
    }
    catch (error) {
        console.error('❌ Error during schema initialization:', error);
        throw error;
    }
    finally {
        await mongoose_1.connection.close();
        console.log('\n🔌 MongoDB connection closed');
    }
}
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
//# sourceMappingURL=init-schemas.js.map