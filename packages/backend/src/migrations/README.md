# Database Migrations

This directory contains database migration scripts for the Pasaj platform.

## Available Migrations

### init-schemas.ts

Initializes all MongoDB collections and creates required indexes.

**What it does:**
- Creates collections: users, content, products, storefronts, analytics_events
- Creates indexes for optimal query performance
- Ensures data integrity with unique constraints
- Sets up TTL indexes for automatic data cleanup

**Usage:**
```bash
# From backend directory
npx ts-node src/migrations/init-schemas.ts

# Or with environment variable
MONGODB_URI=mongodb://localhost:27017/pasaj npx ts-node src/migrations/init-schemas.ts
```

### verify-schemas.ts

Verifies that all collections and indexes are properly configured.

**What it checks:**
- All required collections exist
- All required indexes are present
- Index configurations (unique, sparse, TTL) are correct

**Usage:**
```bash
# From backend directory
npx ts-node src/migrations/verify-schemas.ts

# Or with environment variable
MONGODB_URI=mongodb://localhost:27017/pasaj npx ts-node src/migrations/verify-schemas.ts
```

## Schema Overview

### Users Collection
- **Indexes:**
  - `email` (unique)
  - `username` (unique)
  - `instagram.username` (sparse)

### Content Collection
- **Indexes:**
  - `userId`
  - `status`
  - `createdAt` (descending)
  - `tags`
  - `userId + status` (compound)
  - `userId + createdAt` (compound, descending)

### Products Collection
- **Indexes:**
  - `userId`
  - `status`
  - `category`
  - `userId + status` (compound)
  - `tags`

### Storefronts Collection
- **Indexes:**
  - `userId` (unique)
  - `slug` (unique)
  - `customDomain.domain` (unique, sparse)

### Analytics Events Collection
- **Indexes:**
  - `userId`
  - `contentId`
  - `productId`
  - `timestamp` (descending)
  - `sessionId`
  - `userId + timestamp` (compound, descending)
  - `contentId + timestamp` (compound, descending)
  - `timestamp` (TTL: 90 days)

## Environment Variables

- `MONGODB_URI`: MongoDB connection string (default: `mongodb://localhost:27017/pasaj`)

## Running Migrations in Production

1. **Backup your database** before running any migrations
2. Set the correct `MONGODB_URI` environment variable
3. Run the migration script
4. Verify the results with the verification script

```bash
# Backup
mongodump --uri="mongodb://your-production-uri" --out=/backup/path

# Run migration
MONGODB_URI=mongodb://your-production-uri npx ts-node src/migrations/init-schemas.ts

# Verify
MONGODB_URI=mongodb://your-production-uri npx ts-node src/migrations/verify-schemas.ts
```

## Troubleshooting

### "Collection already exists" error
This is normal - the script will skip creating the collection and only ensure indexes are present.

### "Index already exists" error
The script uses `syncIndexes()` which handles existing indexes gracefully.

### Connection timeout
Check your MongoDB URI and ensure the database is accessible from your network.

## Adding New Migrations

When adding new migrations:

1. Create a new file in this directory
2. Follow the naming convention: `YYYY-MM-DD-description.ts`
3. Export a main function that performs the migration
4. Add error handling and logging
5. Update this README with the new migration details
