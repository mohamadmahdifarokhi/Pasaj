# Search Module

This module provides full-text search functionality using Typesense with comprehensive Persian text support.

## Features

- **Persian Text Normalization**: Handles Persian/Arabic character variants (ی/ي, ک/ك)
- **Fuzzy Matching**: Supports up to 2 character differences for typo tolerance
- **Faceted Search**: Filter by categories, tags, price ranges, and more
- **Auto-complete**: Search suggestions for better UX
- **Real-time Indexing**: Updates search index within 30 seconds

## Collections

### Content Collection
Indexes content items (videos, images) with:
- Title and description (Persian text)
- Tags and categories
- View counts for relevance ranking
- User ID for filtering

### Products Collection
Indexes products with:
- Name and description (Persian text)
- Price (with range filtering)
- Categories and tags
- SKU for exact matching
- Status for filtering

## Usage

### Indexing Content

```typescript
import { TypesenseService } from './search';

// Inject the service
constructor(private typesenseService: TypesenseService) {}

// Index a content item
await this.typesenseService.indexContent({
  id: 'content-123',
  userId: 'user-456',
  title: 'عنوان محتوا',
  description: 'توضیحات محتوا',
  type: 'video',
  tags: ['تگ۱', 'تگ۲'],
  category: 'دسته‌بندی',
  createdAt: new Date(),
  viewCount: 100,
});
```

### Indexing Products

```typescript
await this.typesenseService.indexProduct({
  id: 'product-123',
  userId: 'user-456',
  name: 'نام محصول',
  description: 'توضیحات محصول',
  price: 150000,
  category: 'دسته‌بندی',
  tags: ['تگ۱', 'تگ۲'],
  status: 'active',
  sku: 'SKU-123',
});
```

### Searching Content

```typescript
const results = await this.typesenseService.searchContent({
  query: 'جستجو',
  userId: 'user-456', // Optional: filter by user
  type: ['video'], // Optional: filter by type
  tags: ['تگ۱'], // Optional: filter by tags
  category: 'دسته‌بندی', // Optional: filter by category
  page: 1,
  perPage: 20,
});

// Results include:
// - hits: Array of matching documents
// - found: Total number of matches
// - page: Current page number
```

### Searching Products

```typescript
const results = await this.typesenseService.searchProducts({
  query: 'محصول',
  userId: 'user-456', // Optional: filter by user
  priceRange: { min: 100000, max: 500000 }, // Optional: price filter
  categories: ['دسته۱'], // Optional: filter by categories
  tags: ['تگ۱'], // Optional: filter by tags
  status: ['active'], // Optional: filter by status
  page: 1,
  perPage: 20,
});

// Results include facets for filtering:
// - facet_counts: Available filters with counts
```

### Getting Suggestions

```typescript
const suggestions = await this.typesenseService.getSuggestions(
  'جست',
  'content', // or 'products'
);
// Returns: ['جستجو', 'جستجوی محصول', ...]
```

### Deleting from Index

```typescript
await this.typesenseService.deleteContent('content-123');
await this.typesenseService.deleteProduct('product-123');
```

## Persian Text Utilities

The module includes utilities for Persian text processing:

```typescript
import {
  normalizePersianForSearch,
  preparePersianTextForIndexing,
  preparePersianSearchQuery,
  tokenizePersianText,
  stemPersianWord,
} from './search';

// Normalize Persian text
const normalized = normalizePersianForSearch('متن فارسی');

// Prepare for indexing (same as search query preparation)
const indexed = preparePersianTextForIndexing('متن فارسی');

// Tokenize Persian text
const tokens = tokenizePersianText('این یک متن فارسی است');
// Returns: ['این', 'یک', 'متن', 'فارسی', 'است']

// Stem Persian words
const stem = stemPersianWord('کتاب‌ها');
// Returns: 'کتاب'
```

## Configuration

The service uses configuration from `config/typesense.config.ts`:

```typescript
{
  host: process.env.TYPESENSE_HOST || 'localhost',
  port: parseInt(process.env.TYPESENSE_PORT || '8108', 10),
  protocol: process.env.TYPESENSE_PROTOCOL || 'http',
  apiKey: process.env.TYPESENSE_API_KEY || 'xyz',
  connectionTimeoutSeconds: 10,
  numRetries: 3,
  retryIntervalSeconds: 0.1,
  healthcheckIntervalSeconds: 60,
  logLevel: process.env.NODE_ENV === 'production' ? 'warn' : 'debug',
}
```

## Environment Variables

```env
TYPESENSE_HOST=localhost
TYPESENSE_PORT=8108
TYPESENSE_PROTOCOL=http
TYPESENSE_API_KEY=your-api-key-here
```

## Collection Initialization

Collections are automatically initialized when the module starts:
- Creates collections if they don't exist
- Updates collections if schema changes
- Logs initialization status

## Health Check

```typescript
const isHealthy = await this.typesenseService.healthCheck();
```

## Collection Statistics

```typescript
const stats = await this.typesenseService.getCollectionStats('content');
// Returns: { name, num_documents, fields, ... }
```

## Persian Text Features

### Character Normalization
- Arabic Yeh (ي) → Persian Yeh (ی)
- Arabic Kaf (ك) → Persian Kaf (ک)
- Various Alef forms → Standard Alef (ا)
- Hamza variants normalized

### Diacritics Removal
- Removes all Arabic diacritical marks (harakat)
- Improves search matching

### Zero-Width Characters
- Normalizes ZWNJ (Zero-Width Non-Joiner)
- Removes other zero-width characters

### Tokenization
- Splits on whitespace and Persian punctuation (،؛)
- Filters out very short tokens

### Stemming
- Removes common Persian suffixes (ها، های، ان، etc.)
- Improves search recall

## Performance

- **Search Response Time**: < 200ms (requirement 7.2)
- **Index Update Time**: < 30 seconds (requirement 7.8)
- **Fuzzy Matching**: Up to 2 character differences (requirement 7.3)

## Requirements Validation

This module validates the following requirements:
- **7.1**: Index products and content with Persian text
- **7.2**: Return search results within 200ms
- **7.3**: Support fuzzy matching with up to 2 character differences
- **7.8**: Update index within 30 seconds of changes
- **7.10**: Handle Persian-specific characters correctly
