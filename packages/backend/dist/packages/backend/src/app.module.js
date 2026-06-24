"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const mongoose_1 = require("@nestjs/mongoose");
const app_controller_1 = require("./app.controller");
const app_service_1 = require("./app.service");
const health_controller_1 = require("./health.controller");
const redis_1 = require("./redis");
const search_1 = require("./search");
const auth_module_1 = require("./auth/auth.module");
const upload_module_1 = require("./upload/upload.module");
const storage_module_1 = require("./storage/storage.module");
const video_compression_module_1 = require("./video-compression/video-compression.module");
const image_optimization_module_1 = require("./image-optimization/image-optimization.module");
const products_module_1 = require("./products/products.module");
const storefronts_module_1 = require("./storefronts/storefronts.module");
const content_module_1 = require("./content/content.module");
const subscription_module_1 = require("./subscription/subscription.module");
const api_keys_module_1 = require("./api-keys/api-keys.module");
const backup_module_1 = require("./backup/backup.module");
const import_module_1 = require("./import/import.module");
const qr_code_module_1 = require("./qr-code/qr-code.module");
const short_link_module_1 = require("./short-link/short-link.module");
const email_module_1 = require("./email/email.module");
const monitoring_module_1 = require("./monitoring/monitoring.module");
const moderation_module_1 = require("./moderation/moderation.module");
const scraper_module_1 = require("./scraper/scraper.module");
const replication_module_1 = require("./replication/replication.module");
const security_1 = require("./security");
const analytics_module_1 = require("./analytics/analytics.module");
const api_v1_module_1 = require("./api-v1/api-v1.module");
const wallet_module_1 = require("./wallet/wallet.module");
const media_proxy_module_1 = require("./media-proxy/media-proxy.module");
const mongoose = tslib_1.__importStar(require("mongoose"));
mongoose.plugin(security_1.mongoSanitizePlugin);
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule.forRoot({
                isGlobal: true,
                envFilePath: '.env',
            }),
            mongoose_1.MongooseModule.forRootAsync({
                imports: [config_1.ConfigModule],
                useFactory: async (configService) => ({
                    uri: configService.get('MONGODB_URI') || 'mongodb://localhost:27017/pasaj',
                    monitorCommands: true,
                    connectionFactory: (connection) => {
                        connection.on('connected', () => {
                            console.log('MongoDB connected with UTF-8 encoding support and command monitoring');
                        });
                        return connection;
                    },
                }),
                inject: [config_1.ConfigService],
            }),
            redis_1.RedisModule,
            search_1.SearchModule,
            auth_module_1.AuthModule,
            upload_module_1.UploadModule,
            storage_module_1.StorageModule,
            subscription_module_1.SubscriptionModule,
            api_keys_module_1.ApiKeysModule,
            video_compression_module_1.VideoCompressionModule,
            image_optimization_module_1.ImageOptimizationModule,
            products_module_1.ProductsModule,
            storefronts_module_1.StorefrontsModule,
            content_module_1.ContentModule,
            import_module_1.ImportModule,
            qr_code_module_1.QrCodeModule,
            short_link_module_1.ShortLinkModule,
            backup_module_1.BackupModule,
            email_module_1.EmailModule,
            moderation_module_1.ModerationModule,
            monitoring_module_1.MonitoringModule,
            scraper_module_1.ScraperModule,
            replication_module_1.ReplicationModule,
            security_1.SecurityModule,
            analytics_module_1.AnalyticsModule,
            api_v1_module_1.ApiV1Module,
            wallet_module_1.WalletModule,
            media_proxy_module_1.MediaProxyModule,
        ],
        controllers: [app_controller_1.AppController, health_controller_1.HealthController],
        providers: [app_service_1.AppService],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map