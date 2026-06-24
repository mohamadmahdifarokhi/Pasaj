import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bull';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { ProductImageService } from './product-image.service';
import { ProductIndexingService } from './product-indexing.service';
import { ProductIndexingProcessor } from './product-indexing.processor';
import { InventoryService } from './inventory.service';
import { LowStockAlertService } from './low-stock-alert.service';
import { ProductPageService } from './product-page.service';
import { ProductPageController } from './product-page.controller';
import { Product, ProductSchema } from '../schemas/product.schema';
import { Content, ContentSchema } from '../schemas/content.schema';
import { InventoryChange, InventoryChangeSchema } from '../schemas/inventory-change.schema';
import { ProductPage, ProductPageSchema } from '../schemas/product-page.schema';
import { AuthModule } from '../auth/auth.module';
import { CDNModule } from '../cdn/cdn.module';
import { SearchModule } from '../search/search.module';
import { NotificationModule } from '../notifications/notification.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Product.name, schema: ProductSchema },
      { name: Content.name, schema: ContentSchema },
      { name: InventoryChange.name, schema: InventoryChangeSchema },
      { name: ProductPage.name, schema: ProductPageSchema },
    ]),
    BullModule.registerQueue({
      name: 'product-indexing',
    }),
    AuthModule,
    CDNModule,
    SearchModule,
    NotificationModule,
  ],
  controllers: [ProductsController, ProductPageController],
  providers: [
    ProductsService,
    ProductImageService,
    ProductIndexingService,
    ProductIndexingProcessor,
    InventoryService,
    LowStockAlertService,
    ProductPageService,
  ],
  exports: [ProductsService, ProductImageService, ProductIndexingService, InventoryService, LowStockAlertService, ProductPageService],
})
export class ProductsModule {}
