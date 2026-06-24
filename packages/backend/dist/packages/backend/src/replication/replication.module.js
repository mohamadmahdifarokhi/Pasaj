"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReplicationModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const bull_1 = require("@nestjs/bull");
const mongoose_1 = require("@nestjs/mongoose");
const config_1 = require("@nestjs/config");
const replication_queue_service_1 = require("./replication-queue.service");
const replication_queue_processor_1 = require("./replication-queue.processor");
const bidirectional_sync_service_1 = require("./bidirectional-sync.service");
const data_integrity_service_1 = require("./data-integrity.service");
const replication_monitor_service_1 = require("./replication-monitor.service");
const transfer_compression_service_1 = require("./transfer-compression.service");
const replication_record_schema_1 = require("./schemas/replication-record.schema");
const scraper_module_1 = require("../scraper/scraper.module");
const safe_require_1 = require("../utils/safe-require");
let ReplicationModule = class ReplicationModule {
};
exports.ReplicationModule = ReplicationModule;
exports.ReplicationModule = ReplicationModule = tslib_1.__decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule,
            safe_require_1.ScheduleModule.forRoot(),
            bull_1.BullModule.registerQueue({
                name: 'content-replication',
                defaultJobOptions: {
                    attempts: 5,
                    backoff: {
                        type: 'exponential',
                        delay: 60000,
                    },
                    removeOnComplete: 100,
                    removeOnFail: 500,
                },
            }),
            mongoose_1.MongooseModule.forFeature([
                { name: replication_record_schema_1.ReplicationRecord.name, schema: replication_record_schema_1.ReplicationRecordSchema },
            ]),
            scraper_module_1.ScraperModule,
        ],
        providers: [
            replication_queue_service_1.ReplicationQueueService,
            replication_queue_processor_1.ReplicationQueueProcessor,
            bidirectional_sync_service_1.BidirectionalSyncService,
            data_integrity_service_1.DataIntegrityService,
            replication_monitor_service_1.ReplicationMonitorService,
            transfer_compression_service_1.TransferCompressionService,
        ],
        exports: [
            replication_queue_service_1.ReplicationQueueService,
            bidirectional_sync_service_1.BidirectionalSyncService,
            data_integrity_service_1.DataIntegrityService,
            replication_monitor_service_1.ReplicationMonitorService,
            transfer_compression_service_1.TransferCompressionService,
        ],
    })
], ReplicationModule);
//# sourceMappingURL=replication.module.js.map