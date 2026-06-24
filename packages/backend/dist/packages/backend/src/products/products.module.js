"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductsModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const bull_1 = require("@nestjs/bull");
const products_controller_1 = require("./products.controller");
const products_service_1 = require("./products.service");
const product_image_service_1 = require("./product-image.service");
const product_indexing_service_1 = require("./product-indexing.service");
const product_indexing_processor_1 = require("./product-indexing.processor");
const inventory_service_1 = require("./inventory.service");
const low_stock_alert_service_1 = require("./low-stock-alert.service");
const product_page_service_1 = require("./product-page.service");
const product_page_controller_1 = require("./product-page.controller");
const product_schema_1 = require("../schemas/product.schema");
const content_schema_1 = require("../schemas/content.schema");
const inventory_change_schema_1 = require("../schemas/inventory-change.schema");
const product_page_schema_1 = require("../schemas/product-page.schema");
const auth_module_1 = require("../auth/auth.module");
const cdn_module_1 = require("../cdn/cdn.module");
const search_module_1 = require("../search/search.module");
const notification_module_1 = require("../notifications/notification.module");
let ProductsModule = class ProductsModule {
};
exports.ProductsModule = ProductsModule;
exports.ProductsModule = ProductsModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([
                { name: product_schema_1.Product.name, schema: product_schema_1.ProductSchema },
                { name: content_schema_1.Content.name, schema: content_schema_1.ContentSchema },
                { name: inventory_change_schema_1.InventoryChange.name, schema: inventory_change_schema_1.InventoryChangeSchema },
                { name: product_page_schema_1.ProductPage.name, schema: product_page_schema_1.ProductPageSchema },
            ]),
            bull_1.BullModule.registerQueue({
                name: 'product-indexing',
            }),
            auth_module_1.AuthModule,
            cdn_module_1.CDNModule,
            search_module_1.SearchModule,
            notification_module_1.NotificationModule,
        ],
        controllers: [products_controller_1.ProductsController, product_page_controller_1.ProductPageController],
        providers: [
            products_service_1.ProductsService,
            product_image_service_1.ProductImageService,
            product_indexing_service_1.ProductIndexingService,
            product_indexing_processor_1.ProductIndexingProcessor,
            inventory_service_1.InventoryService,
            low_stock_alert_service_1.LowStockAlertService,
            product_page_service_1.ProductPageService,
        ],
        exports: [products_service_1.ProductsService, product_image_service_1.ProductImageService, product_indexing_service_1.ProductIndexingService, inventory_service_1.InventoryService, low_stock_alert_service_1.LowStockAlertService, product_page_service_1.ProductPageService],
    })
], ProductsModule);
//# sourceMappingURL=products.module.js.map