import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Product, ProductDocument } from '../schemas/product.schema';
import { Content, ContentDocument } from '../schemas/content.schema';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { UpdateInventoryDto } from './dto/update-inventory.dto';
import { LinkProductDto } from './dto/link-product.dto';
import { CreateVariantDto, UpdateVariantDto } from './dto/variant.dto';
import { ProductIndexingService } from './product-indexing.service';

@Injectable()
export class ProductsService {
  constructor(
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(Content.name) private contentModel: Model<ContentDocument>,
    private readonly productIndexingService: ProductIndexingService,
  ) {}

  /**
   * Create a new product
   * Requirements: 5.1
   */
  async create(userId: string, createProductDto: CreateProductDto): Promise<ProductDocument> {
    // Validate userId is a valid ObjectId
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const product = new this.productModel({
      ...createProductDto,
      userId: new Types.ObjectId(userId),
      // Set defaults if not provided
      currency: createProductDto.currency || 'IRR',
      status: createProductDto.status || 'draft',
      images: createProductDto.images || [],
      tags: createProductDto.tags || [],
      variants: createProductDto.variants || [],
      linkedContent: [],
      externalLinks: createProductDto.externalLinks || [],
      purchaseLinks: (createProductDto as any).purchaseLinks || [],
      inventory: createProductDto.inventory || {
        tracked: false,
        allowBackorder: false,
      },
      analytics: {
        views: 0,
        clicks: 0,
        conversionRate: 0,
      },
    });

    const savedProduct = await product.save();

    // Index the new product in Typesense (Requirements: 7.1)
    await this.productIndexingService.indexProduct(savedProduct);

    return savedProduct;
  }

  /**
   * Get all products for a user with pagination
   * Requirements: 5.1
   */
  async findAll(
    userId: string,
    page: number = 1,
    limit: number = 20,
    status?: 'active' | 'draft' | 'archived',
    q?: string,
  ): Promise<{ products: ProductDocument[]; total: number; page: number; totalPages: number }> {
    // Validate userId is a valid ObjectId
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    // Build query
    const query: any = { userId: new Types.ObjectId(userId) };
    if (status) {
      query.status = status;
    }
    if (q && q.trim()) {
      query.name = { $regex: q.trim(), $options: 'i' };
    }

    // Calculate skip
    const skip = (page - 1) * limit;

    // Execute query with pagination
    const [products, total] = await Promise.all([
      this.productModel
        .find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.productModel.countDocuments(query).exec(),
    ]);

    return {
      products,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Get a single product by ID
   * Requirements: 5.1
   */
  async findOne(productId: string, userId: string): Promise<ProductDocument> {
    // Validate IDs are valid ObjectIds
    if (!Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('شناسه محصول نامعتبر است');
    }
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const product = await this.productModel.findById(productId).exec();

    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }

    // Verify the product belongs to the user
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به دسترسی به این محصول نیستید');
    }

    return product;
  }

  /**
   * Update a product
   * Requirements: 5.1
   */
  async update(
    productId: string,
    userId: string,
    updateProductDto: UpdateProductDto,
  ): Promise<ProductDocument> {
    // Validate IDs are valid ObjectIds
    if (!Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('شناسه محصول نامعتبر است');
    }
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const product = await this.productModel.findById(productId).exec();

    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }

    // Verify the product belongs to the user
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
    }

    // Update the product
    Object.assign(product, updateProductDto);
    const updatedProduct = await product.save();

    // Update the product in Typesense index (Requirements: 7.1)
    await this.productIndexingService.updateProductIndex(updatedProduct);

    return updatedProduct;
  }

  /**
   * Delete a product
   * Requirements: 5.1, 5.6
   */
  async remove(productId: string, userId: string): Promise<void> {
    // Validate IDs are valid ObjectIds
    if (!Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('شناسه محصول نامعتبر است');
    }
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const product = await this.productModel.findById(productId).exec();

    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }

    // Verify the product belongs to the user
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به حذف این محصول نیستید');
    }

    // Remove product links from all linked content (Requirement 5.6)
    if (product.linkedContent && product.linkedContent.length > 0) {
      await this.contentModel.updateMany(
        { _id: { $in: product.linkedContent } },
        { $pull: { products: { productId: new Types.ObjectId(productId) } } },
      ).exec();
    }

    await this.productModel.findByIdAndDelete(productId).exec();

    // Remove the product from Typesense index (Requirements: 7.1)
    await this.productIndexingService.removeProductFromIndex(productId);
  }

  /**
   * Link a product to content
   * Requirements: 5.2, 5.3, 5.5
   */
  async linkToContent(
    productId: string,
    userId: string,
    linkProductDto: LinkProductDto,
  ): Promise<{ product: ProductDocument; content: ContentDocument }> {
    const { contentId, timestamp, position } = linkProductDto;

    // Validate IDs are valid ObjectIds
    if (!Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('شناسه محصول نامعتبر است');
    }
    if (!Types.ObjectId.isValid(contentId)) {
      throw new BadRequestException('شناسه محتوا نامعتبر است');
    }
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    // Find product and verify ownership
    const product = await this.productModel.findById(productId).exec();
    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
    }

    // Find content and verify ownership
    const content = await this.contentModel.findById(contentId).exec();
    if (!content) {
      throw new NotFoundException('محتوا یافت نشد');
    }
    if (content.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به ویرایش این محتوا نیستید');
    }

    // Check if content already has 20 products (Requirement 5.5)
    if (content.products && content.products.length >= 20) {
      throw new BadRequestException('هر محتوا حداکثر می‌تواند ۲۰ محصول داشته باشد');
    }

    // Check if product is already linked to this content
    const existingLink = content.products?.find(
      (p) => p.productId.toString() === productId,
    );
    if (existingLink) {
      throw new BadRequestException('این محصول قبلاً به این محتوا متصل شده است');
    }

    // Add product to content's products array (Requirement 5.3)
    const productLink: any = {
      productId: new Types.ObjectId(productId),
    };
    if (timestamp !== undefined) {
      productLink.timestamp = timestamp;
    }
    if (position) {
      productLink.position = position;
    }

    content.products = content.products || [];
    content.products.push(productLink);
    await content.save();

    // Add content to product's linkedContent array (bidirectional reference)
    if (!product.linkedContent.some((id) => id.toString() === contentId)) {
      product.linkedContent.push(new Types.ObjectId(contentId));
      await product.save();
    }

    return { product, content };
  }

  /**
   * Unlink a product from content
   * Requirements: 5.2
   */
  async unlinkFromContent(
    productId: string,
    userId: string,
    contentId: string,
  ): Promise<{ product: ProductDocument; content: ContentDocument }> {
    // Validate IDs are valid ObjectIds
    if (!Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('شناسه محصول نامعتبر است');
    }
    if (!Types.ObjectId.isValid(contentId)) {
      throw new BadRequestException('شناسه محتوا نامعتبر است');
    }
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    // Find product and verify ownership
    const product = await this.productModel.findById(productId).exec();
    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
    }

    // Find content and verify ownership
    const content = await this.contentModel.findById(contentId).exec();
    if (!content) {
      throw new NotFoundException('محتوا یافت نشد');
    }
    if (content.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به ویرایش این محتوا نیستید');
    }

    // Remove product from content's products array
    content.products = content.products?.filter(
      (p) => p.productId.toString() !== productId,
    ) || [];
    await content.save();

    // Remove content from product's linkedContent array
    product.linkedContent = product.linkedContent.filter(
      (id) => id.toString() !== contentId,
    );
    await product.save();

    return { product, content };
  }

  /**
   * Get all content linked to a product
   * Requirements: 5.2
   */
  async getLinkedContent(
    productId: string,
    userId: string,
  ): Promise<ContentDocument[]> {
    // Validate IDs are valid ObjectIds
    if (!Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('شناسه محصول نامعتبر است');
    }
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    // Find product and verify ownership
    const product = await this.productModel.findById(productId).exec();
    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به دسترسی به این محصول نیستید');
    }

    // Get all linked content
    const content = await this.contentModel
      .find({ _id: { $in: product.linkedContent } })
      .exec();

    return content;
  }

  /**
   * Add an image to a product
   * Requirements: 5.1 (Support multiple product images)
   */
  async addProductImage(
    productId: string,
    userId: string,
    imageUrl: string,
  ): Promise<ProductDocument> {
    // Validate IDs are valid ObjectIds
    if (!Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('شناسه محصول نامعتبر است');
    }
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const product = await this.productModel.findById(productId).exec();

    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }

    // Verify the product belongs to the user
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
    }

    // Add image URL to images array
    product.images.push(imageUrl);
    return product.save();
  }

  /**
   * Remove an image from a product
   * Requirements: 5.1 (Product image management)
   */
  async removeProductImage(
    productId: string,
    userId: string,
    imageUrl: string,
  ): Promise<ProductDocument> {
    // Validate IDs are valid ObjectIds
    if (!Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('شناسه محصول نامعتبر است');
    }
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const product = await this.productModel.findById(productId).exec();

    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }

    // Verify the product belongs to the user
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
    }

    // Remove image URL from images array
    product.images = product.images.filter((url) => url !== imageUrl);
    return product.save();
  }

  /**
   * Add a variant to a product
   * Requirements: 5.1 (Product variants with options, pricing, and inventory)
   */
  async addVariant(
    productId: string,
    userId: string,
    createVariantDto: CreateVariantDto,
  ): Promise<ProductDocument> {
    // Validate IDs are valid ObjectIds
    if (!Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('شناسه محصول نامعتبر است');
    }
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const product = await this.productModel.findById(productId).exec();

    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }

    // Verify the product belongs to the user
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
    }

    // Generate unique variant ID
    const variantId = new Types.ObjectId().toString();

    // Create variant object
    const variant = {
      id: variantId,
      name: createVariantDto.name,
      options: new Map(Object.entries(createVariantDto.options)),
      price: createVariantDto.price,
      sku: createVariantDto.sku,
      inventory: createVariantDto.inventory,
      image: createVariantDto.image,
    };

    // Add variant to product
    product.variants.push(variant);
    return product.save();
  }

  /**
   * Update a variant in a product
   * Requirements: 5.1 (Product variants with options, pricing, and inventory)
   */
  async updateVariant(
    productId: string,
    userId: string,
    variantId: string,
    updateVariantDto: UpdateVariantDto,
  ): Promise<ProductDocument> {
    // Validate IDs are valid ObjectIds
    if (!Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('شناسه محصول نامعتبر است');
    }
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const product = await this.productModel.findById(productId).exec();

    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }

    // Verify the product belongs to the user
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
    }

    // Find the variant
    const variantIndex = product.variants.findIndex((v) => v.id === variantId);
    if (variantIndex === -1) {
      throw new NotFoundException('نوع محصول یافت نشد');
    }

    // Update variant fields
    const variant = product.variants[variantIndex];
    if (updateVariantDto.name !== undefined) {
      variant.name = updateVariantDto.name;
    }
    if (updateVariantDto.options !== undefined) {
      variant.options = new Map(Object.entries(updateVariantDto.options));
    }
    if (updateVariantDto.price !== undefined) {
      variant.price = updateVariantDto.price;
    }
    if (updateVariantDto.sku !== undefined) {
      variant.sku = updateVariantDto.sku;
    }
    if (updateVariantDto.inventory !== undefined) {
      variant.inventory = updateVariantDto.inventory;
    }
    if (updateVariantDto.image !== undefined) {
      variant.image = updateVariantDto.image;
    }

    product.variants[variantIndex] = variant;
    return product.save();
  }

  /**
   * Remove a variant from a product
   * Requirements: 5.1 (Product variants with options, pricing, and inventory)
   */
  async removeVariant(
    productId: string,
    userId: string,
    variantId: string,
  ): Promise<ProductDocument> {
    // Validate IDs are valid ObjectIds
    if (!Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('شناسه محصول نامعتبر است');
    }
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const product = await this.productModel.findById(productId).exec();

    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }

    // Verify the product belongs to the user
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
    }

    // Find and remove the variant
    const variantIndex = product.variants.findIndex((v) => v.id === variantId);
    if (variantIndex === -1) {
      throw new NotFoundException('نوع محصول یافت نشد');
    }

    product.variants.splice(variantIndex, 1);
    return product.save();
  }

  /**
   * Get a specific variant from a product
   * Requirements: 5.1 (Product variants with options, pricing, and inventory)
   */
  async getVariant(
    productId: string,
    userId: string,
    variantId: string,
  ): Promise<any> {
    // Validate IDs are valid ObjectIds
    if (!Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('شناسه محصول نامعتبر است');
    }
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const product = await this.productModel.findById(productId).exec();

    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }

    // Verify the product belongs to the user
    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به دسترسی به این محصول نیستید');
    }

    // Find the variant
    const variant = product.variants.find((v) => v.id === variantId);
    if (!variant) {
      throw new NotFoundException('نوع محصول یافت نشد');
    }

    return variant;
  }

  /**
   * Update inventory for a product
   * Requirements: 5.1
   */
  async updateInventory(
    productId: string,
    userId: string,
    updateInventoryDto: UpdateInventoryDto,
  ): Promise<ProductDocument> {
    if (!Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('شناسه محصول نامعتبر است');
    }
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const product = await this.productModel.findById(productId).exec();

    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }

    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به ویرایش این محصول نیستید');
    }

    // Validate: when tracked, quantity must be provided and >= 0
    if (updateInventoryDto.tracked && updateInventoryDto.quantity === undefined) {
      throw new BadRequestException('هنگام فعال بودن ردیابی موجودی، مقدار موجودی الزامی است');
    }

    product.inventory = {
      tracked: updateInventoryDto.tracked,
      quantity: updateInventoryDto.quantity,
      lowStockThreshold: updateInventoryDto.lowStockThreshold,
      allowBackorder: updateInventoryDto.allowBackorder,
    };

    return product.save();
  }

  /**
   * Get inventory status for a product
   * Requirements: 5.1
   */
  async getInventoryStatus(
    productId: string,
    userId: string,
  ): Promise<{
    tracked: boolean;
    quantity?: number;
    lowStockThreshold?: number;
    allowBackorder: boolean;
    inStock: boolean;
    lowStock: boolean;
  }> {
    if (!Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('شناسه محصول نامعتبر است');
    }
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    const product = await this.productModel.findById(productId).exec();

    if (!product) {
      throw new NotFoundException('محصول یافت نشد');
    }

    if (product.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به دسترسی به این محصول نیستید');
    }

    const { tracked, quantity, lowStockThreshold, allowBackorder } = product.inventory;

    // Determine stock status
    let inStock = true;
    let lowStock = false;

    if (tracked) {
      const qty = quantity ?? 0;
      inStock = qty > 0 || allowBackorder;
      lowStock =
        lowStockThreshold !== undefined && qty <= lowStockThreshold && qty > 0;
    }

    return {
      tracked,
      quantity,
      lowStockThreshold,
      allowBackorder,
      inStock,
      lowStock,
    };
  }

  /**
   * Get products linked to a video at a specific timestamp.
   * Returns products whose timestamp falls within ±2 seconds of the query time.
   * Requirements: 5.2 (product timestamp linking for videos)
   */
  async getProductsAtTimestamp(
    contentId: string,
    userId: string,
    timestampSeconds: number,
  ): Promise<Array<{ productId: string; timestamp: number }>> {
    if (!Types.ObjectId.isValid(contentId)) {
      throw new BadRequestException('شناسه محتوا نامعتبر است');
    }

    const content = await this.contentModel.findById(contentId).exec();
    if (!content) {
      throw new NotFoundException('محتوا یافت نشد');
    }
    if (content.type !== 'video') {
      throw new BadRequestException('این محتوا ویدیو نیست');
    }

    const TOLERANCE_SECONDS = 2;
    const matching = content.products.filter(
      (p) =>
        p.timestamp !== undefined &&
        Math.abs(p.timestamp - timestampSeconds) <= TOLERANCE_SECONDS,
    );

    return matching.map((p) => ({
      productId: p.productId.toString(),
      timestamp: p.timestamp as number,
    }));
  }

  /**
   * Get products with hotspot positions for an image.
   * Returns all products that have x,y coordinates defined.
   * Requirements: 5.2 (product position hotspots for images)
   */
  async getProductHotspots(
    contentId: string,
    userId: string,
  ): Promise<Array<{ productId: string; position: { x: number; y: number } }>> {
    if (!Types.ObjectId.isValid(contentId)) {
      throw new BadRequestException('شناسه محتوا نامعتبر است');
    }

    const content = await this.contentModel.findById(contentId).exec();
    if (!content) {
      throw new NotFoundException('محتوا یافت نشد');
    }
    if (content.type !== 'image') {
      throw new BadRequestException('این محتوا تصویر نیست');
    }

    const hotspots = content.products.filter(
      (p) => p.position && p.position.x !== undefined && p.position.y !== undefined,
    );

    return hotspots.map((p) => ({
      productId: p.productId.toString(),
      position: p.position as { x: number; y: number },
    }));
  }

  /**
   * Reorder products on a content item
   * Requirements: 5.7
   */
  async reorderProducts(
    contentId: string,
    userId: string,
    productIds: string[],
  ): Promise<ContentDocument> {
    // Validate contentId is a valid ObjectId
    if (!Types.ObjectId.isValid(contentId)) {
      throw new BadRequestException('شناسه محتوا نامعتبر است');
    }
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('شناسه کاربر نامعتبر است');
    }

    // Validate all product IDs are valid ObjectIds
    for (const productId of productIds) {
      if (!Types.ObjectId.isValid(productId)) {
        throw new BadRequestException(`شناسه محصول نامعتبر است: ${productId}`);
      }
    }

    // Find content and verify ownership
    const content = await this.contentModel.findById(contentId).exec();
    if (!content) {
      throw new NotFoundException('محتوا یافت نشد');
    }
    if (content.userId.toString() !== userId) {
      throw new ForbiddenException('شما مجاز به ویرایش این محتوا نیستید');
    }

    // Check for duplicate product IDs in the request
    const uniqueProductIds = new Set(productIds);
    if (uniqueProductIds.size !== productIds.length) {
      throw new BadRequestException('شناسه‌های محصول نباید تکراری باشند');
    }

    // Validate that all product IDs in the request exist in the content's products array
    const existingProductIds = new Set(
      content.products.map((p) => p.productId.toString()),
    );

    for (const productId of productIds) {
      if (!existingProductIds.has(productId)) {
        throw new BadRequestException(
          `محصول با شناسه ${productId} در این محتوا وجود ندارد`,
        );
      }
    }

    // Validate that the request includes all products from the content
    if (productIds.length !== content.products.length) {
      throw new BadRequestException(
        'باید همه محصولات موجود در محتوا را در درخواست قرار دهید',
      );
    }

    // Create a map of existing products for quick lookup
    const productMap = new Map(
      content.products.map((p) => [p.productId.toString(), p]),
    );

    // Reorder products based on the provided array
    content.products = productIds.map((productId) => {
      const existingProduct = productMap.get(productId);
      return {
        productId: new Types.ObjectId(productId),
        timestamp: existingProduct?.timestamp,
        position: existingProduct?.position,
      };
    });

    return content.save();
  }
}
