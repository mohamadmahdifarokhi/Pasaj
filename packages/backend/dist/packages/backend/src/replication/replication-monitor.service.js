"use strict";
var ReplicationMonitorService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReplicationMonitorService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const replication_queue_service_1 = require("./replication-queue.service");
const replication_record_schema_1 = require("./schemas/replication-record.schema");
const safe_require_1 = require("../utils/safe-require");
let ReplicationMonitorService = class ReplicationMonitorService {
    static { ReplicationMonitorService_1 = this; }
    replicationQueueService;
    replicationRecordModel;
    logger = new common_1.Logger(ReplicationMonitorService_1.name);
    static ALERT_THRESHOLD = 1_000;
    snapshotHistory = [];
    MAX_SNAPSHOTS = 100;
    constructor(replicationQueueService, replicationRecordModel) {
        this.replicationQueueService = replicationQueueService;
        this.replicationRecordModel = replicationRecordModel;
    }
    async checkQueueHealth() {
        try {
            const snapshot = await this.captureSnapshot();
            this.storeSnapshot(snapshot);
            if (snapshot.alertTriggered) {
                this.logger.warn(`REPLICATION ALERT: Queue length (${snapshot.queueStats.waiting + snapshot.queueStats.delayed}) ` +
                    `exceeds threshold (${ReplicationMonitorService_1.ALERT_THRESHOLD}). ` +
                    `Waiting: ${snapshot.queueStats.waiting}, Delayed: ${snapshot.queueStats.delayed}`);
            }
            else {
                this.logger.debug(`Replication queue healthy — waiting: ${snapshot.queueStats.waiting}, ` +
                    `active: ${snapshot.queueStats.active}, ` +
                    `pending DB records: ${snapshot.pendingCount}`);
            }
            if (snapshot.failedCount > 0) {
                this.logger.warn(`${snapshot.failedCount} replication record(s) have permanently failed and need attention`);
            }
        }
        catch (error) {
            this.logger.error(`Replication health check failed: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    async captureSnapshot() {
        const [queueStats, pendingCount, failedCount, oldestPending] = await Promise.all([
            this.replicationQueueService.getQueueStats(),
            this.replicationRecordModel.countDocuments({
                status: { $in: ['pending', 'retrying', 'queued', 'in_progress'] },
            }),
            this.replicationRecordModel.countDocuments({
                status: 'failed',
            }),
            this.replicationRecordModel
                .findOne({ status: { $in: ['pending', 'retrying'] } })
                .sort({ createdAt: 1 })
                .lean(),
        ]);
        const queueLength = queueStats.waiting + queueStats.delayed;
        const alertTriggered = queueLength >= ReplicationMonitorService_1.ALERT_THRESHOLD;
        let oldestPendingAgeMinutes = null;
        if (oldestPending?.createdAt) {
            oldestPendingAgeMinutes = Math.round((Date.now() - new Date(oldestPending.createdAt).getTime()) / 60_000);
        }
        return {
            timestamp: new Date(),
            queueStats,
            pendingCount,
            failedCount,
            alertTriggered,
            oldestPendingAgeMinutes,
        };
    }
    getLatestSnapshot() {
        return this.snapshotHistory[this.snapshotHistory.length - 1] ?? null;
    }
    getSnapshotHistory(n = 10) {
        return this.snapshotHistory.slice(-n);
    }
    logReplicationEvent(event) {
        const emoji = {
            started: '▶',
            completed: '✓',
            failed: '✗',
            retrying: '↻',
        }[event.status];
        const msg = `[AUDIT] ${emoji} Replication ${event.status.toUpperCase()} — ` +
            `content=${event.contentId} dir=${event.direction}` +
            (event.durationMs !== undefined ? ` duration=${event.durationMs}ms` : '') +
            (event.details ? ` details="${event.details}"` : '');
        if (event.status === 'failed') {
            this.logger.error(msg);
        }
        else if (event.status === 'retrying') {
            this.logger.warn(msg);
        }
        else {
            this.logger.log(msg);
        }
    }
    async getErrorStats() {
        const [totalFailed, totalCompleted, recentFailedRecords] = await Promise.all([
            this.replicationRecordModel.countDocuments({ status: 'failed' }),
            this.replicationRecordModel.countDocuments({ status: 'completed' }),
            this.replicationRecordModel
                .find({ status: 'failed' })
                .sort({ lastAttemptAt: -1 })
                .limit(20)
                .lean(),
        ]);
        const total = totalFailed + totalCompleted;
        const errorRate = total > 0 ? Math.round((totalFailed / total) * 100 * 10) / 10 : 0;
        const recentErrors = recentFailedRecords.map((r) => ({
            contentId: r.contentId.toString(),
            direction: r.direction,
            error: r.error || 'Unknown error',
            attempts: r.attempts,
            lastAttemptAt: r.lastAttemptAt,
        }));
        return { totalFailed, recentErrors, errorRate };
    }
    async getStaleRecordCount() {
        const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
        return this.replicationRecordModel.countDocuments({
            status: 'in_progress',
            lastAttemptAt: { $lt: tenMinutesAgo },
        });
    }
    storeSnapshot(snapshot) {
        this.snapshotHistory.push(snapshot);
        if (this.snapshotHistory.length > this.MAX_SNAPSHOTS) {
            this.snapshotHistory.shift();
        }
    }
};
exports.ReplicationMonitorService = ReplicationMonitorService;
tslib_1.__decorate([
    (0, safe_require_1.Cron)(safe_require_1.CronExpression.EVERY_30_SECONDS),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", Promise)
], ReplicationMonitorService.prototype, "checkQueueHealth", null);
exports.ReplicationMonitorService = ReplicationMonitorService = ReplicationMonitorService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(1, (0, mongoose_1.InjectModel)(replication_record_schema_1.ReplicationRecord.name)),
    tslib_1.__metadata("design:paramtypes", [replication_queue_service_1.ReplicationQueueService,
        mongoose_2.Model])
], ReplicationMonitorService);
//# sourceMappingURL=replication-monitor.service.js.map