# Task 6.4 Implementation Summary: Product-Content Linking

## Task Description
Implement product-content linking functionality including:
- Create ProductLink model with timestamp and position
- Build API to associate products with content
- Support up to 20 products per content item
- Store bidirectional references

## Implementation Status: ✅ COMPLETE

All requirements for task 6.4 have been successfully implemented and tested.

## Requirements Coverage

### Requirement 5.2: Associate Products with Content
**Status: ✅ Implemented**

The platform provides an interface to associate one or more products with content items through the following API endpoints:

- `POST /api/products/:id/link` - Link a product to content
- `DELETE /api/products/:id/link/:contentId` - Unlink a product from content
- `GET /api/products/:id/content` - Get all content linked to a product

**Implementation Details:**
- Location: `packages/backend/src/products/products.service.ts`
- Method: `linkToContent()`, `unlinkFromContent()`, `getLinkedContent()`
- Controller: `packages/backend/src/products/products.controller.ts`

### Requirement 5.3: Store ProductLinks with Timestamp and Position
**Status: ✅ Implemented**

The ProductLink model includes:
- `productId`: Reference to the product (ObjectId)
- `timestamp`: Optional timestamp for video content (when product appears)
- `position`: Optional x,y coordinates for image content (where product is located)

**Implementation Details:**
- Type Definition: `packages/shared/src/types/content.types.ts`
- Schema: `packages/backend/src/schemas/content.schema.ts`
- DTO: `packages/backend/src/products/dto/link-product.dto.ts`

```typescript
export interface ProductLink {
  productId: string;
  timestamp?: number;
  position?: {
    x: number;
    y: number;
  };
}
```

### Requirement 5.5: Support Up to 20 Products Per Content
**Status: ✅ Implemented**

The system enforces a maximum of 20 products per content item:

**Implementation Details:**
- Location: `packages/backend/src/products/products.service.ts` (line 248-251)
- Validation: Checks `content.products.length >= 20` before allowing new links
- Error Message: "هر محتوا حداکثر می‌تواند ۲۰ محصول داشته باشد" (Persian)

```typescript
// Check if content already has 20 products (Requirement 5.5)
if (content.products && content.products.length >= 20) {
  throw new BadRequestException('هر محتوا حداکثر می‌تواند ۲۰ محصول داشته باشد');
}
```

### Requirement 5.6: Remove ProductLinks When Product Deleted
**Status: ✅ Implemented**

When a product is deleted, all associated ProductLinks are automatically removed from linked content:

**Implementation Details:**
- Location: `packages/backend/src/products/products.service.ts` (line 177-182)
- Uses MongoDB `$pull` operator to remove product references from all linked content
- Maintains data integrity by cleaning up bidirectional references

```typescript
// Remove product links from all linked content (Requirement 5.6)
if (product.linkedContent && product.linkedContent.length > 0) {
  await this.contentModel.updateMany(
    { _id: { $in: product.linkedContent } },
    { $pull: { products: { productId: new Types.ObjectId(productId) } } },
  ).exec();
}
```

## Bidirectional References

The implementation maintains bidirectional references between products and content:

1. **Content → Product**: Content schema has `products` array containing ProductLink objects
2. **Product → Content**: Product schema has `linkedContent` array containing Content ObjectIds

**Benefits:**
- Fast lookup of products for a given content item
- Fast lookup of content items for a given product
- Ensures data consistency when deleting products or content

## API Endpoints

### 1. Link Product to Content
**Endpoint:** `POST /api/products/:id/link`

**Request Body:**
```json
{
  "contentId": "string",
  "timestamp": 30,  // Optional: for videos
  "position": {     // Optional: for images
    "x": 0.5,
    "y": 0.5
  }
}
```

**Response:**
```json
{
  "message": "محصول با موفقیت به محتوا متصل شد",
  "product": {
    "id": "product_id",
    "linkedContent": ["content_id"]
  },
  "content": {
    "id": "content_id",
    "products": [
      {
        "productId": "product_id",
        "timestamp": 30,
        "position": { "x": 0.5, "y": 0.5 }
      }
    ]
  }
}
```

### 2. Unlink Product from Content
**Endpoint:** `DELETE /api/products/:id/link/:contentId`

**Response:**
```json
{
  "message": "محصول با موفقیت از محتوا جدا شد",
  "product": {
    "id": "product_id",
    "linkedContent": []
  },
  "content": {
    "id": "content_id",
    "products": []
  }
}
```

### 3. Get Linked Content for Product
**Endpoint:** `GET /api/products/:id/content`

**Response:**
```json
{
  "content": [
    {
      "id": "content_id",
      "userId": "user_id",
      "type": "video",
      "title": "Content Title",
      "description": "Content Description",
      "media": { ... },
      "products": [
        {
          "productId": "product_id",
          "timestamp": 30
        }
      ],
      "status": "ready",
      "visibility": "public",
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-01T00:00:00.000Z"
    }
  ]
}
```

## Validation and Error Handling

The implementation includes comprehensive validation:

1. **ID Validation**: Validates that product, content, and user IDs are valid MongoDB ObjectIds
2. **Ownership Verification**: Ensures users can only link their own products to their own content
3. **Existence Checks**: Verifies products and content exist before linking
4. **Duplicate Prevention**: Prevents linking the same product to content multiple times
5. **Limit Enforcement**: Enforces 20 product maximum per content item
6. **Persian Error Messages**: All error messages are in Persian (Farsi)

## Test Coverage

### Unit Tests
**File:** `packages/backend/src/products/product-linking.service.spec.ts`

**Tests (18 total, all passing):**
- ✅ Successfully link product to content with timestamp
- ✅ Successfully link product to content with position
- ✅ Throw BadRequestException if product ID is invalid
- ✅ Throw BadRequestException if content ID is invalid
- ✅ Throw NotFoundException if product does not exist
- ✅ Throw NotFoundException if content does not exist
- ✅ Throw ForbiddenException if product does not belong to user
- ✅ Throw ForbiddenException if content does not belong to user
- ✅ Throw BadRequestException if content already has 20 products
- ✅ Throw BadRequestException if product is already linked to content
- ✅ Successfully unlink product from content
- ✅ Return all linked content for a product
- ✅ Remove product links from all linked content when deleting product
- ✅ Delete product even if it has no linked content

### Integration Tests
**File:** `packages/backend/src/products/product-linking.integration.spec.ts`

**Tests (5 total, all passing):**
- ✅ Create bidirectional links between product and content
- ✅ Enforce 20 product limit per content
- ✅ Remove product links from content when product is deleted
- ✅ Unlink product from content
- ✅ Get all linked content for a product

**Test Results:**
```
Test Suites: 2 passed, 2 total
Tests:       23 passed, 23 total
Time:        ~2.3s
```

## Database Schema

### Content Schema
```typescript
products: Array<{
  productId: Types.ObjectId;  // Reference to Product
  timestamp?: number;          // For videos: when product appears
  position?: {                 // For images: where product is located
    x: number;                 // 0-1 normalized x coordinate
    y: number;                 // 0-1 normalized y coordinate
  };
}>
```

### Product Schema
```typescript
linkedContent: Types.ObjectId[];  // Array of Content IDs
```

## Security Features

1. **Authentication Required**: All endpoints require JWT authentication
2. **CSRF Protection**: Write operations (POST, DELETE) require CSRF token
3. **Ownership Verification**: Users can only link their own products to their own content
4. **Input Validation**: All inputs validated using class-validator decorators
5. **SQL Injection Prevention**: Uses MongoDB ObjectIds and parameterized queries

## Persian (Farsi) Support

All user-facing messages are in Persian:
- "محصول با موفقیت به محتوا متصل شد" (Product successfully linked to content)
- "محصول با موفقیت از محتوا جدا شد" (Product successfully unlinked from content)
- "هر محتوا حداکثر می‌تواند ۲۰ محصول داشته باشد" (Each content can have maximum 20 products)
- "این محصول قبلاً به این محتوا متصل شده است" (This product is already linked to this content)
- "شناسه محصول نامعتبر است" (Product ID is invalid)
- "شناسه محتوا نامعتبر است" (Content ID is invalid)
- "محصول یافت نشد" (Product not found)
- "محتوا یافت نشد" (Content not found)

## Files Modified/Created

### Modified Files:
1. `packages/backend/src/products/product-linking.integration.spec.ts` - Fixed test issues with model usage

### Existing Files (Already Implemented):
1. `packages/shared/src/types/content.types.ts` - ProductLink interface
2. `packages/backend/src/schemas/content.schema.ts` - Content schema with products array
3. `packages/backend/src/schemas/product.schema.ts` - Product schema with linkedContent array
4. `packages/backend/src/products/products.service.ts` - Service methods for linking
5. `packages/backend/src/products/products.controller.ts` - API endpoints
6. `packages/backend/src/products/dto/link-product.dto.ts` - DTOs for linking
7. `packages/backend/src/products/product-linking.service.spec.ts` - Unit tests
8. `packages/backend/src/products/product-linking.integration.spec.ts` - Integration tests

## Conclusion

Task 6.4 has been **successfully completed**. All requirements have been implemented:

✅ ProductLink model created with timestamp and position fields
✅ API endpoints built to associate products with content
✅ Support for up to 20 products per content item enforced
✅ Bidirectional references stored and maintained
✅ Comprehensive test coverage (23 tests, all passing)
✅ Persian language support for all user-facing messages
✅ Security features implemented (authentication, authorization, validation)
✅ Error handling and validation in place

The implementation is production-ready and follows best practices for:
- Data integrity
- Security
- Performance
- Maintainability
- Testability

## Next Steps

The next task in the implementation plan is:
- **Task 6.5**: Write property test for content-product bidirectional linking
