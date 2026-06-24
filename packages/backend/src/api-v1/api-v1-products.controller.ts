import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Req,
  HttpCode,
  HttpStatus,
  UseGuards,
  UsePipes,
  ValidationPipe,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiKeyAuthGuard } from '../api-keys/api-key-auth.guard';
import { ProductsService } from '../products/products.service';

/**
 * V1 Products API Controller
 *
 * Provides product management endpoints for Enterprise API consumers.
 * All endpoints require a valid API key (Bearer token).
 *
 * Requirements: 20.7, 20.9, 20.10
 */
@Controller('v1/products')
@UseGuards(ApiKeyAuthGuard)
export class ApiV1ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  /**
   * GET /api/v1/products
   * List products for the API user.
   * Requirements: 20.7
   */
  @Get()
  async listProducts(
    @Req() req: Request,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('status') status?: 'active' | 'draft' | 'archived',
  ) {
    const userId = (req as any).apiUserId;
    const result = await this.productsService.findAll(
      userId,
      page,
      Math.min(limit, 100),
      status,
    );

    return {
      data: result.products.map((p: any) => ({
        id: p._id.toString(),
        name: p.name,
        description: p.description,
        price: p.price,
        currency: p.currency,
        category: p.category,
        tags: p.tags,
        status: p.status,
        inventory: p.inventory,
        externalLinks: p.externalLinks,
        seo: p.seo,
        images: p.images,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      })),
      pagination: {
        total: result.total,
        page: result.page,
        totalPages: result.totalPages,
      },
    };
  }

  /**
   * GET /api/v1/products/:id
   * Get a single product by ID.
   * Requirements: 20.7
   */
  @Get(':id')
  async getProduct(@Req() req: Request, @Param('id') id: string) {
    const userId = (req as any).apiUserId;
    const product = await this.productsService.findOne(id, userId);
    return {
      id: (product as any)._id.toString(),
      name: product.name,
      description: product.description,
      price: product.price,
      currency: product.currency,
      category: product.category,
      tags: product.tags,
      status: product.status,
      inventory: product.inventory,
      externalLinks: product.externalLinks,
      seo: product.seo,
      images: product.images,
      variants: product.variants,
      createdAt: (product as any).createdAt,
      updatedAt: (product as any).updatedAt,
    };
  }

  /**
   * POST /api/v1/products
   * Create a new product.
   * Requirements: 20.7
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async createProduct(@Req() req: Request, @Body() body: any) {
    const userId = (req as any).apiUserId;
    const product = await this.productsService.create(userId, body);
    return {
      id: (product as any)._id.toString(),
      name: product.name,
      status: product.status,
      createdAt: (product as any).createdAt,
    };
  }

  /**
   * PUT /api/v1/products/:id
   * Update a product.
   * Requirements: 20.7
   */
  @Put(':id')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async updateProduct(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    const userId = (req as any).apiUserId;
    const product = await this.productsService.update(id, userId, body);
    return {
      id: (product as any)._id.toString(),
      name: product.name,
      status: product.status,
      updatedAt: (product as any).updatedAt,
    };
  }

  /**
   * DELETE /api/v1/products/:id
   * Delete a product.
   * Requirements: 20.7
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteProduct(@Req() req: Request, @Param('id') id: string) {
    const userId = (req as any).apiUserId;
    await this.productsService.remove(id, userId);
  }

  /**
   * POST /api/v1/products/:id/link
   * Link a product to a content item.
   * Requirements: 20.7
   */
  @Post(':id/link')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async linkProductToContent(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: { contentId: string; timestamp?: number; position?: { x: number; y: number } },
  ) {
    const userId = (req as any).apiUserId;
    const result = await this.productsService.linkToContent(id, userId, {
      contentId: body.contentId,
      timestamp: body.timestamp,
      position: body.position,
    });
    return {
      productId: id,
      contentId: body.contentId,
      linked: true,
    };
  }
}
