"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VideoCompressionModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const bull_1 = require("@nestjs/bull");
const mongoose_1 = require("@nestjs/mongoose");
const video_compression_service_1 = require("./video-compression.service");
const video_compression_processor_1 = require("./video-compression.processor");
const content_schema_1 = require("../schemas/content.schema");
const processing_job_schema_1 = require("../schemas/processing-job.schema");
const cdn_module_1 = require("../cdn/cdn.module");
const metadata_module_1 = require("../metadata/metadata.module");
const notification_module_1 = require("../notifications/notification.module");
const watermark_module_1 = require("../watermark/watermark.module");
const search_module_1 = require("../search/search.module");
let VideoCompressionModule = class VideoCompressionModule {
};
exports.VideoCompressionModule = VideoCompressionModule;
exports.VideoCompressionModule = VideoCompressionModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            bull_1.BullModule.registerQueue({
                name: 'video-compression',
            }),
            mongoose_1.MongooseModule.forFeature([
                { name: content_schema_1.Content.name, schema: content_schema_1.ContentSchema },
                { name: processing_job_schema_1.ProcessingJob.name, schema: processing_job_schema_1.ProcessingJobSchema },
            ]),
            cdn_module_1.CDNModule,
            metadata_module_1.MetadataModule,
            notification_module_1.NotificationModule,
            watermark_module_1.WatermarkModule,
            search_module_1.SearchModule,
        ],
        providers: [video_compression_service_1.VideoCompressionService, video_compression_processor_1.VideoCompressionProcessor],
        exports: [video_compression_service_1.VideoCompressionService],
    })
], VideoCompressionModule);
//# sourceMappingURL=video-compression.module.js.map