import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
  UsePipes,
  ValidationPipe,
  ParseIntPipe,
  DefaultValuePipe,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request } from 'express';
import { ProductsService } from './products.service';
import { ProductImageService } from './product-image.service';
import { InventoryService } from './inventory.service';
import { LowStockAlertService } from './low-stock-alert.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { LinkProductDto, UnlinkProductDto } from './dto/link-product.dto';
import { ReorderProductsDto } from './dto/reorder-products.dto';
import { CreateVariantDto, UpdateVariantDto } from './dto/variant.dto';
import { UpdateInventoryDto } from './dto/update-inventory.dto';
import { AdjustStockDto, SetStockDto, EnableTrackingDto, ProcessSaleDto, ProcessReturnDto } from './dto/adjust-stock.dto';
import { SetLowStockThresholdDto } from './dto/set-low-stock-threshold.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CsrfGuard } from '../auth/guards/csrf.guard';
import { UserDocument } from '../schemas/user.schema';

@Controller('products')
@UseGuards(JwtAuthGuard)
export class ProductsController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly productImageService: ProductImageService,
    private readonly inventoryService: InventoryService,
    private readonly lowStockAlertService: LowStockAlertService,
  ) {}

  /**
   * Create a new product
   * POST /api/products
   * Requirements: 5.1
   */
  @Post()
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.CREATED)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async create(
    @Req() req: Request & { user: UserDocument },
    @Body() createProductDto: CreateProductDto,
  ) {
    const userId = (req.user as any)._id.toString();
    const product = await this.productsService.create(userId, createProductDto);

    return {
      id: (product as any)._id.toString(),
      userId: product.userId.toString(),
      name: product.name,
      description: product.description,
      price: product.price,
      currency: product.currency,
      compareAtPrice: product.compareAtPrice,
      images: product.images,
      variants: product.variants,
      inventory: product.inventory,
      category: product.category,
      tags: product.tags,
      sku: product.sku,
      barcode: product.barcode,
      weight: product.weight,
      dimensions: product.dimensions,
      linkedContent: product.linkedContent.map((id) => id.toString()),
      externalLinks: product.externalLinks,
      purchaseLinks: (product as any).purchaseLinks || [],
      status: product.status,
      seo: product.seo,
      analytics: product.analytics,
      createdAt: (product as any).createdAt,
      updatedAt: (product as any).updatedAt,
    };
  }

  /**
   * Get all products for the authenticated user with pagination
   * GET /api/products
   * Requirements: 5.1
   */
  @Get()
  @HttpCode(HttpStatus.OK)
  async findAll(
    @Req() req: Request & { user: UserDocument },
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('status') status?: 'active' | 'draft' | 'archived',
    @Query('q') q?: string,
  ) {
    const userId = (req.user as any)._id.toString();

    // Validate pagination parameters
    if (page < 1) {
      page = 1;
    }
    if (limit < 1 || limit > 100) {
      limit = 20;
    }

    const result = await this.productsService.findAll(userId, page, limit, status, q);

    return {
      products: result.products.map((product) => ({
        id: (product as any)._id.toString(),
        _id: (product as any)._id.toString(),
        userId: product.userId.toString(),
        name: product.name,
        description: product.description,
        price: product.price,
        currency: product.currency,
        compareAtPrice: product.compareAtPrice,
        images: product.images,
        variants: product.variants,
        inventory: product.inventory,
        category: product.category,
        tags: product.tags,
        sku: product.sku,
        barcode: product.barcode,
        weight: product.weight,
        dimensions: product.dimensions,
        linkedContent: product.linkedContent.map((id) => id.toString()),
        externalLinks: product.externalLinks,
        purchaseLinks: (product as any).purchaseLinks || [],
        status: product.status,
        seo: product.seo,
        analytics: product.analytics,
        createdAt: (product as any).createdAt,
        updatedAt: (product as any).updatedAt,
      })),
      pagination: {
        total: result.total,
        page: result.page,
        limit,
        totalPages: result.totalPages,
      },
    };
  }

  /**
   * Get a single product by ID
   * GET /api/products/:id
   * Requirements: 5.1
   */
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  async findOne(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
  ) {
    const userId = (req.user as any)._id.toString();
    const product = await this.productsService.findOne(id, userId);

    return {
      id: (product as any)._id.toString(),
      userId: product.userId.toString(),
      name: product.name,
      description: product.description,
      price: product.price,
      currency: product.currency,
      compareAtPrice: product.compareAtPrice,
      images: product.images,
      variants: product.variants,
      inventory: product.inventory,
      category: product.category,
      tags: product.tags,
      sku: product.sku,
      barcode: product.barcode,
      weight: product.weight,
      dimensions: product.dimensions,
      linkedContent: product.linkedContent.map((id) => id.toString()),
      externalLinks: product.externalLinks,
      purchaseLinks: (product as any).purchaseLinks || [],
      status: product.status,
      seo: product.seo,
      analytics: product.analytics,
      createdAt: (product as any).createdAt,
      updatedAt: (product as any).updatedAt,
    };
  }

  /**
   * Update a product
   * PUT /api/products/:id
   * Requirements: 5.1
   */
  @Put(':id')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async update(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
    @Body() updateProductDto: UpdateProductDto,
  ) {
    const userId = (req.user as any)._id.toString();
    const product = await this.productsService.update(id, userId, updateProductDto);

    return {
      id: (product as any)._id.toString(),
      userId: product.userId.toString(),
      name: product.name,
      description: product.description,
      price: product.price,
      currency: product.currency,
      compareAtPrice: product.compareAtPrice,
      images: product.images,
      variants: product.variants,
      inventory: product.inventory,
      category: product.category,
      tags: product.tags,
      sku: product.sku,
      barcode: product.barcode,
      weight: product.weight,
      dimensions: product.dimensions,
      linkedContent: product.linkedContent.map((id) => id.toString()),
      externalLinks: product.externalLinks,
      purchaseLinks: (product as any).purchaseLinks || [],
      status: product.status,
      seo: product.seo,
      analytics: product.analytics,
      createdAt: (product as any).createdAt,
      updatedAt: (product as any).updatedAt,
    };
  }

  /**
   * Delete a product
   * DELETE /api/products/:id
   * Requirements: 5.1, 5.6
   */
  @Delete(':id')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
  ) {
    const userId = (req.user as any)._id.toString();
    await this.productsService.remove(id, userId);
  }

  /**
   * Link a product to content
   * POST /api/products/:id/link
   * Requirements: 5.2, 5.3, 5.5
   */
  @Post(':id/link')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async linkToContent(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
    @Body() linkProductDto: LinkProductDto,
  ) {
    const userId = (req.user as any)._id.toString();
    const result = await this.productsService.linkToContent(id, userId, linkProductDto);

    return {
      message: 'محصول با موفقیت به محتوا متصل شد',
      product: {
        id: (result.product as any)._id.toString(),
        linkedContent: result.product.linkedContent.map((id) => id.toString()),
      },
      content: {
        id: (result.content as any)._id.toString(),
        products: result.content.products.map((p) => ({
          productId: p.productId.toString(),
          timestamp: p.timestamp,
          position: p.position,
        })),
      },
    };
  }

  /**
   * Unlink a product from content
   * DELETE /api/products/:id/link/:contentId
   * Requirements: 5.2
   */
  @Delete(':id/link/:contentId')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  async unlinkFromContent(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
    @Param('contentId') contentId: string,
  ) {
    const userId = (req.user as any)._id.toString();
    const result = await this.productsService.unlinkFromContent(id, userId, contentId);

    return {
      message: 'محصول با موفقیت از محتوا جدا شد',
      product: {
        id: (result.product as any)._id.toString(),
        linkedContent: result.product.linkedContent.map((id) => id.toString()),
      },
      content: {
        id: (result.content as any)._id.toString(),
        products: result.content.products.map((p) => ({
          productId: p.productId.toString(),
          timestamp: p.timestamp,
          position: p.position,
        })),
      },
    };
  }

  /**
   * Get all content linked to a product
   * GET /api/products/:id/content
   * Requirements: 5.2
   */
  @Get(':id/content')
  @HttpCode(HttpStatus.OK)
  async getLinkedContent(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
  ) {
    const userId = (req.user as any)._id.toString();
    const content = await this.productsService.getLinkedContent(id, userId);

    return {
      content: content.map((c) => ({
        id: (c as any)._id.toString(),
        userId: c.userId.toString(),
        type: c.type,
        title: c.title,
        description: c.description,
        media: c.media,
        products: c.products.map((p) => ({
          productId: p.productId.toString(),
          timestamp: p.timestamp,
          position: p.position,
        })),
        status: c.status,
        visibility: c.visibility,
        createdAt: (c as any).createdAt,
        updatedAt: (c as any).updatedAt,
      })),
    };
  }

  /**
   * Upload a product image
   * POST /api/products/:id/images
   * Requirements: 5.1 (Support multiple product images, Upload images to CDN, Generate thumbnails)
   */
  @Post(':id/images')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor('image'))
  async uploadImage(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('No image file provided');
    }

    const userId = (req.user as any)._id.toString();

    // Verify product exists and user owns it
    const product = await this.productsService.findOne(id, userId);

    // Upload image and generate thumbnail
    const imageResult = await this.productImageService.uploadProductImage(
      file.buffer,
      file.originalname,
      userId,
    );

    // Add image URL to product
    const updatedProduct = await this.productsService.addProductImage(
      id,
      userId,
      imageResult.originalUrl,
    );

    return {
      message: 'تصویر محصول با موفقیت آپلود شد',
      image: {
        url: imageResult.originalUrl,
        thumbnailUrl: imageResult.thumbnailUrl,
        width: imageResult.width,
        height: imageResult.height,
        size: imageResult.size,
      },
      product: {
        id: (updatedProduct as any)._id.toString(),
        images: updatedProduct.images,
      },
    };
  }

  /**
   * Delete a product image
   * DELETE /api/products/:id/images
   * Requirements: 5.1 (Product image management)
   */
  @Delete(':id/images')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  async deleteImage(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
    @Body('imageUrl') imageUrl: string,
  ) {
    if (!imageUrl) {
      throw new BadRequestException('Image URL is required');
    }

    const userId = (req.user as any)._id.toString();

    // Remove image from product
    const updatedProduct = await this.productsService.removeProductImage(
      id,
      userId,
      imageUrl,
    );

    // Delete image from CDN
    await this.productImageService.deleteProductImages([imageUrl]);

    return {
      message: 'تصویر محصول با موفقیت حذف شد',
      product: {
        id: (updatedProduct as any)._id.toString(),
        images: updatedProduct.images,
      },
    };
  }

  /**
   * Add a variant to a product
   * POST /api/products/:id/variants
   * Requirements: 5.1 (Product variants with options, pricing, and inventory)
   */
  @Post(':id/variants')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.CREATED)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async addVariant(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
    @Body() createVariantDto: CreateVariantDto,
  ) {
    const userId = (req.user as any)._id.toString();
    const product = await this.productsService.addVariant(id, userId, createVariantDto);

    return {
      message: 'نوع محصول با موفقیت اضافه شد',
      product: {
        id: (product as any)._id.toString(),
        variants: product.variants.map((v) => ({
          id: v.id,
          name: v.name,
          options: Object.fromEntries(v.options),
          price: v.price,
          sku: v.sku,
          inventory: v.inventory,
          image: v.image,
        })),
      },
    };
  }

  /**
   * Update a variant in a product
   * PUT /api/products/:id/variants/:variantId
   * Requirements: 5.1 (Product variants with options, pricing, and inventory)
   */
  @Put(':id/variants/:variantId')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async updateVariant(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
    @Param('variantId') variantId: string,
    @Body() updateVariantDto: UpdateVariantDto,
  ) {
    const userId = (req.user as any)._id.toString();
    const product = await this.productsService.updateVariant(
      id,
      userId,
      variantId,
      updateVariantDto,
    );

    return {
      message: 'نوع محصول با موفقیت به‌روزرسانی شد',
      product: {
        id: (product as any)._id.toString(),
        variants: product.variants.map((v) => ({
          id: v.id,
          name: v.name,
          options: Object.fromEntries(v.options),
          price: v.price,
          sku: v.sku,
          inventory: v.inventory,
          image: v.image,
        })),
      },
    };
  }

  /**
   * Delete a variant from a product
   * DELETE /api/products/:id/variants/:variantId
   * Requirements: 5.1 (Product variants with options, pricing, and inventory)
   */
  @Delete(':id/variants/:variantId')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  async removeVariant(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
    @Param('variantId') variantId: string,
  ) {
    const userId = (req.user as any)._id.toString();
    const product = await this.productsService.removeVariant(id, userId, variantId);

    return {
      message: 'نوع محصول با موفقیت حذف شد',
      product: {
        id: (product as any)._id.toString(),
        variants: product.variants.map((v) => ({
          id: v.id,
          name: v.name,
          options: Object.fromEntries(v.options),
          price: v.price,
          sku: v.sku,
          inventory: v.inventory,
          image: v.image,
        })),
      },
    };
  }

  /**
   * Get a specific variant from a product
   * GET /api/products/:id/variants/:variantId
   * Requirements: 5.1 (Product variants with options, pricing, and inventory)
   */
  @Get(':id/variants/:variantId')
  @HttpCode(HttpStatus.OK)
  async getVariant(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
    @Param('variantId') variantId: string,
  ) {
    const userId = (req.user as any)._id.toString();
    const variant = await this.productsService.getVariant(id, userId, variantId);

    return {
      id: variant.id,
      name: variant.name,
      options: Object.fromEntries(variant.options),
      price: variant.price,
      sku: variant.sku,
      inventory: variant.inventory,
      image: variant.image,
    };
  }

  /**
   * Update inventory for a product
   * PATCH /api/products/:id/inventory
   * Requirements: 5.1
   */
  @Patch(':id/inventory')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async updateInventory(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
    @Body() updateInventoryDto: UpdateInventoryDto,
  ) {
    const userId = (req.user as any)._id.toString();
    const product = await this.productsService.updateInventory(id, userId, updateInventoryDto);

    return {
      message: 'موجودی محصول با موفقیت به‌روزرسانی شد',
      inventory: product.inventory,
    };
  }

  /**
   * Get inventory status for a product
   * GET /api/products/:id/inventory
   * Requirements: 5.1
   */
  @Get(':id/inventory')
  @HttpCode(HttpStatus.OK)
  async getInventoryStatus(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
  ) {
    const userId = (req.user as any)._id.toString();
    return this.productsService.getInventoryStatus(id, userId);
  }

  /**
   * Reorder products on a content item
   * PATCH /api/content/:contentId/products/reorder
   * Requirements: 5.7
   */
  @Patch('/content/:contentId/products/reorder')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async reorderProducts(
    @Req() req: Request & { user: UserDocument },
    @Param('contentId') contentId: string,
    @Body() reorderProductsDto: ReorderProductsDto,
  ) {
    const userId = (req.user as any)._id.toString();
    const content = await this.productsService.reorderProducts(
      contentId,
      userId,
      reorderProductsDto.productIds,
    );

    return {
      message: 'محصولات با موفقیت مرتب شدند',
      content: {
        id: (content as any)._id.toString(),
        products: content.products.map((p) => ({
          productId: p.productId.toString(),
          timestamp: p.timestamp,
          position: p.position,
        })),
      },
    };
  }

  /**
   * Enable inventory tracking for a product and set initial quantity.
   * POST /api/products/:id/inventory/enable
   * Requirements: 5.1 (inventory tracking)
   */
  @Post(':id/inventory/enable')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async enableInventoryTracking(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
    @Body() enableTrackingDto: EnableTrackingDto,
  ) {
    const userId = (req.user as any)._id.toString();
    const product = await this.inventoryService.enableTracking(
      id,
      userId,
      enableTrackingDto.initialQuantity,
      enableTrackingDto.lowStockThreshold,
    );

    return {
      message: 'ردیابی موجودی با موفقیت فعال شد',
      inventory: product.inventory,
    };
  }

  /**
   * Adjust stock quantity by a delta (positive or negative).
   * PATCH /api/products/:id/inventory/adjust
   * Requirements: 5.1 (inventory tracking, prevent negative inventory)
   */
  @Patch(':id/inventory/adjust')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async adjustStock(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
    @Body() adjustStockDto: AdjustStockDto,
  ) {
    const userId = (req.user as any)._id.toString();
    const product = await this.inventoryService.adjustStock(id, userId, {
      delta: adjustStockDto.delta,
      reason: adjustStockDto.reason,
      note: adjustStockDto.note,
    });

    return {
      message: 'موجودی محصول با موفقیت تنظیم شد',
      inventory: product.inventory,
    };
  }

  /**
   * Set stock to an absolute quantity.
   * PATCH /api/products/:id/inventory/set
   * Requirements: 5.1 (inventory tracking)
   */
  @Patch(':id/inventory/set')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async setStock(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
    @Body() setStockDto: SetStockDto,
  ) {
    const userId = (req.user as any)._id.toString();
    const product = await this.inventoryService.setStock(id, userId, {
      quantity: setStockDto.quantity,
      reason: setStockDto.reason,
      note: setStockDto.note,
    });

    return {
      message: 'موجودی محصول با موفقیت تنظیم شد',
      inventory: product.inventory,
    };
  }

  /**
   * Get inventory change history for a product.
   * GET /api/products/:id/inventory/history
   * Requirements: 5.1 (track inventory changes)
   */
  @Get(':id/inventory/history')
  @HttpCode(HttpStatus.OK)
  async getInventoryHistory(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number,
  ) {
    const userId = (req.user as any)._id.toString();
    const history = await this.inventoryService.getInventoryHistory(id, userId, limit);

    return {
      history: history.map((change) => ({
        id: (change as any)._id.toString(),
        productId: change.productId.toString(),
        delta: change.delta,
        previousQuantity: change.previousQuantity,
        newQuantity: change.newQuantity,
        reason: change.reason,
        note: change.note,
        createdAt: (change as any).createdAt,
      })),
    };
  }

  /**
   * Process a sale - decrease inventory by the sold quantity.
   * POST /api/products/:id/inventory/sale
   * Requirements: 5.1 (track inventory changes on sales, prevent negative inventory)
   */
  @Post(':id/inventory/sale')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async processSale(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
    @Body() processSaleDto: ProcessSaleDto,
  ) {
    const userId = (req.user as any)._id.toString();
    const product = await this.inventoryService.processSale(
      id,
      userId,
      processSaleDto.quantity,
      processSaleDto.note,
    );

    return {
      message: 'فروش با موفقیت ثبت شد',
      inventory: product.inventory,
    };
  }

  /**
   * Process a return - increase inventory by the returned quantity.
   * POST /api/products/:id/inventory/return
   * Requirements: 5.1 (track inventory changes on returns)
   */
  @Post(':id/inventory/return')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async processReturn(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
    @Body() processReturnDto: ProcessReturnDto,
  ) {
    const userId = (req.user as any)._id.toString();
    const product = await this.inventoryService.processReturn(
      id,
      userId,
      processReturnDto.quantity,
      processReturnDto.note,
    );

    return {
      message: 'مرجوعی با موفقیت ثبت شد',
      inventory: product.inventory,
    };
  }

  /**
   * Set or update the low stock threshold for a product.
   * PATCH /api/products/:id/inventory/threshold
   * Requirements: 5.1 (low stock alerts)
   */
  @Patch(':id/inventory/threshold')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async setLowStockThreshold(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
    @Body() dto: SetLowStockThresholdDto,
  ) {
    const userId = (req.user as any)._id.toString();
    const result = await this.lowStockAlertService.setThreshold(
      id,
      userId,
      dto.threshold,
    );

    return {
      message: 'آستانه موجودی کم با موفقیت تنظیم شد',
      threshold: dto.threshold,
      alertSent: result.alertSent,
      alertCleared: result.alertCleared,
    };
  }

  /**
   * Get low stock alert status for a product.
   * GET /api/products/:id/inventory/alert-status
   * Requirements: 5.1 (low stock alerts)
   */
  @Get(':id/inventory/alert-status')
  @HttpCode(HttpStatus.OK)
  async getLowStockAlertStatus(
    @Req() req: Request & { user: UserDocument },
    @Param('id') id: string,
  ) {
    const userId = (req.user as any)._id.toString();

    // Verify ownership via inventory status check
    const inventoryStatus = await this.inventoryService.getInventoryStatus(id, userId);
    const alertActive = await this.lowStockAlertService.isAlertActive(id);

    return {
      productId: id,
      alertActive,
      inventoryStatus,
    };
  }

  /**
   * Get products at a specific timestamp in a video.
   * GET /api/products/content/:contentId/at-timestamp?t=<seconds>
   * Requirements: 5.2 (product timestamp linking for videos)
   */
  @Get('content/:contentId/at-timestamp')
  @HttpCode(HttpStatus.OK)
  async getProductsAtTimestamp(
    @Req() req: Request & { user: UserDocument },
    @Param('contentId') contentId: string,
    @Query('t') t: string,
  ) {
    if (!t || isNaN(parseFloat(t))) {
      throw new BadRequestException('پارامتر t (زمان در ثانیه) الزامی است');
    }
    const userId = (req.user as any)._id.toString();
    const products = await this.productsService.getProductsAtTimestamp(
      contentId,
      userId,
      parseFloat(t),
    );
    return { contentId, timestamp: parseFloat(t), products };
  }

  /**
   * Get product hotspot positions for an image.
   * GET /api/products/content/:contentId/hotspots
   * Requirements: 5.2 (product position hotspots for images)
   */
  @Get('content/:contentId/hotspots')
  @HttpCode(HttpStatus.OK)
  async getProductHotspots(
    @Req() req: Request & { user: UserDocument },
    @Param('contentId') contentId: string,
  ) {
    const userId = (req.user as any)._id.toString();
    const hotspots = await this.productsService.getProductHotspots(contentId, userId);
    return { contentId, hotspots };
  }
}
