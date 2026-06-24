import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ProductPageService } from './product-page.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('products/:productId/page')
export class ProductPageController {
  constructor(private readonly productPageService: ProductPageService) {}

  /** GET /api/products/:productId/page — public, no auth required */
  @Get()
  async getPage(@Param('productId') productId: string) {
    return this.productPageService.getFullProductPage(productId);
  }

  /** POST /api/products/:productId/page — create or update page */
  @Post()
  @UseGuards(JwtAuthGuard)
  async upsertPage(
    @Param('productId') productId: string,
    @Request() req: any,
    @Body() body: any,
  ) {
    return this.productPageService.upsertPage(req.user.userId, productId, body);
  }

  /** DELETE /api/products/:productId/page */
  @Delete()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async deletePage(@Param('productId') productId: string, @Request() req: any) {
    await this.productPageService.deletePage(req.user.userId, productId);
  }

  /** GET /api/products/:productId/page/related-content */
  @Get('related-content')
  async getRelatedContent(@Param('productId') productId: string) {
    return this.productPageService.getRelatedContent(productId);
  }
}
