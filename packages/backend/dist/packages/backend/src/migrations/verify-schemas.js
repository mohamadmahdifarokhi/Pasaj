"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifySchemas = verifySchemas;
const mongoose_1 = require("mongoose");
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/pasaj';
const EXPECTED_SCHEMAS = [
    {
        collection: 'users',
        expectedIndexes: [
            { keys: { email: 1 }, unique: true },
            { keys: { username: 1 }, unique: true },
            { keys: { 'instagram.username': 1 }, sparse: true },
        ],
    },
    {
        collection: 'content',
        expectedIndexes: [
            { keys: { userId: 1 } },
            { keys: { status: 1 } },
            { keys: { createdAt: -1 } },
            { keys: { tags: 1 } },
            { keys: { userId: 1, status: 1 } },
            { keys: { userId: 1, createdAt: -1 } },
        ],
    },
    {
        collection: 'products',
        expectedIndexes: [
            { keys: { userId: 1 } },
            { keys: { status: 1 } },
            { keys: { category: 1 } },
            { keys: { userId: 1, status: 1 } },
            { keys: { tags: 1 } },
        ],
    },
    {
        collection: 'storefronts',
        expectedIndexes: [
            { keys: { userId: 1 }, unique: true },
            { keys: { slug: 1 }, unique: true },
            { keys: { 'customDomain.domain': 1 }, unique: true, sparse: true },
        ],
    },
    {
        collection: 'analytics_events',
        expectedIndexes: [
            { keys: { userId: 1 } },
            { keys: { contentId: 1 } },
            { keys: { productId: 1 } },
            { keys: { timestamp: -1 } },
            { keys: { sessionId: 1 } },
            { keys: { userId: 1, timestamp: -1 } },
            { keys: { contentId: 1, timestamp: -1 } },
            { keys: { timestamp: 1 }, expireAfterSeconds: 7776000 },
        ],
    },
];
function indexMatches(actual, expected) {
    const actualKeys = JSON.stringify(actual.key);
    const expectedKeys = JSON.stringify(expected.keys);
    if (actualKeys !== expectedKeys) {
        return false;
    }
    if (expected.unique && !actual.unique) {
        return false;
    }
    if (expected.sparse && !actual.sparse) {
        return false;
    }
    if (expected.expireAfterSeconds && actual.expireAfterSeconds !== expected.expireAfterSeconds) {
        return false;
    }
    return true;
}
async function verifySchemas() {
    console.log('🔍 Starting schema verification...');
    console.log(`📦 Connecting to MongoDB: ${MONGODB_URI}`);
    try {
        await (0, mongoose_1.connect)(MONGODB_URI);
        console.log('✅ Connected to MongoDB\n');
        const db = mongoose_1.connection.db;
        let allValid = true;
        for (const schemaCheck of EXPECTED_SCHEMAS) {
            console.log(`📋 Verifying collection: ${schemaCheck.collection}`);
            const collections = await db.listCollections({ name: schemaCheck.collection }).toArray();
            if (collections.length === 0) {
                console.log(`  ❌ Collection does not exist: ${schemaCheck.collection}`);
                allValid = false;
                continue;
            }
            console.log(`  ✓ Collection exists`);
            const collection = db.collection(schemaCheck.collection);
            const actualIndexes = await collection.indexes();
            console.log(`  🔍 Checking ${schemaCheck.expectedIndexes.length} expected indexes:`);
            for (const expectedIndex of schemaCheck.expectedIndexes) {
                const found = actualIndexes.some(actual => indexMatches(actual, expectedIndex));
                const keys = Object.keys(expectedIndex.keys).join(', ');
                const unique = expectedIndex.unique ? ' [UNIQUE]' : '';
                const sparse = expectedIndex.sparse ? ' [SPARSE]' : '';
                const ttl = expectedIndex.expireAfterSeconds ? ` [TTL: ${expectedIndex.expireAfterSeconds}s]` : '';
                if (found) {
                    console.log(`     ✅ ${keys}${unique}${sparse}${ttl}`);
                }
                else {
                    console.log(`     ❌ MISSING: ${keys}${unique}${sparse}${ttl}`);
                    allValid = false;
                }
            }
            console.log('');
        }
        if (allValid) {
            console.log('✨ All schemas and indexes are valid!');
            return true;
        }
        else {
            console.log('❌ Some schemas or indexes are missing or invalid');
            console.log('💡 Run the init-schemas migration to fix issues');
            return false;
        }
    }
    catch (error) {
        console.error('❌ Error during schema verification:', error);
        throw error;
    }
    finally {
        await mongoose_1.connection.close();
        console.log('🔌 MongoDB connection closed');
    }
}
if (require.main === module) {
    verifySchemas()
        .then((valid) => {
        process.exit(valid ? 0 : 1);
    })
        .catch((error) => {
        console.error('❌ Verification failed:', error);
        process.exit(1);
    });
}
//# sourceMappingURL=verify-schemas.js.map