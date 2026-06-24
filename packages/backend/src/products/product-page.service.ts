import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ProductPage, ProductPageDocument } from '../schemas/product-page.schema';
import { Product, ProductDocument } from '../schemas/product.schema';
import { Content, ContentDocument } from '../schemas/content.schema';

@Injectable()
export class ProductPageService {
  private readonly logger = new Logger(ProductPageService.name);

  constructor(
    @InjectModel(ProductPage.name) private readonly pageModel: Model<ProductPageDocument>,
    @InjectModel(Product.name) private readonly productModel: Model<ProductDocument>,
    @InjectModel(Content.name) private readonly contentModel: Model<ContentDocument>,
  ) {}

  async getPage(productId: string): Promise<ProductPageDocument | null> {
    return this.pageModel.findOne({ productId: new Types.ObjectId(productId) });
  }

  async upsertPage(
    userId: string,
    productId: string,
    data: Partial<{
      body: string;
      specs: Array<{ key: string; value: string }>;
      faqs: Array<{ question: string; answer: string }>;
      images: string[];
      seo: { title?: string; description?: string; keywords?: string[] };
      status: 'draft' | 'published';
    }>,
  ): Promise<ProductPageDocument> {
    // Verify product belongs to user
    const product = await this.productModel.findOne({
      _id: new Types.ObjectId(productId),
      userId: new Types.ObjectId(userId),
    });
    if (!product) throw new NotFoundException('محصول یافت نشد');

    const existing = await this.pageModel.findOne({ productId: new Types.ObjectId(productId) });
    if (existing) {
      Object.assign(existing, data);
      await existing.save();
      return existing;
    }

    return this.pageModel.create({
      productId: new Types.ObjectId(productId),
      userId: new Types.ObjectId(userId),
      ...data,
    });
  }

  async deletePage(userId: string, productId: string): Promise<void> {
    const page = await this.pageModel.findOne({ productId: new Types.ObjectId(productId) });
    if (!page) throw new NotFoundException('صفحه محصول یافت نشد');
    if (page.userId.toString() !== userId) throw new ForbiddenException('دسترسی غیرمجاز');
    await page.deleteOne();
  }

  /**
   * Get all content linked to a product (for the product page "related content" section).
   */
  async getRelatedContent(productId: string, limit = 12): Promise<ContentDocument[]> {
    return this.contentModel
      .find({
        'products.productId': new Types.ObjectId(productId),
        status: 'ready',
        visibility: 'public',
      })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('userId', 'username profile.displayName profile.avatar');
  }

  /**
   * Get full product page with product details and related content.
   */
  async getFullProductPage(productId: string): Promise<{
    product: ProductDocument;
    page: ProductPageDocument | null;
    relatedContent: ContentDocument[];
  }> {
    const product = await this.productModel
      .findById(new Types.ObjectId(productId))
      .populate('userId', 'username profile.displayName profile.avatar');

    if (!product) throw new NotFoundException('محصول یافت نشد');

    const [page, relatedContent] = await Promise.all([
      this.getPage(productId),
      this.getRelatedContent(productId),
    ]);

    return { product, page, relatedContent };
  }
}
