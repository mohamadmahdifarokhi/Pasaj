import { Job } from 'bull';
import { ReplicationQueueService } from './replication-queue.service';
import { DataIntegrityService } from './data-integrity.service';
import { ReplicationMonitorService } from './replication-monitor.service';
import { ServerCommunicationService } from '../scraper/server-communication.service';
import { ReplicationJobData, ReplicationJobResult } from './replication.types';
export declare class ReplicationQueueProcessor {
    private readonly replicationQueueService;
    private readonly serverCommunicationService;
    private readonly dataIntegrityService;
    private readonly replicationMonitorService;
    private readonly logger;
    constructor(replicationQueueService: ReplicationQueueService, serverCommunicationService: ServerCommunicationService, dataIntegrityService: DataIntegrityService, replicationMonitorService: ReplicationMonitorService);
    onActive(job: Job<ReplicationJobData>): Promise<void>;
    handleReplication(job: Job<ReplicationJobData>): Promise<ReplicationJobResult>;
    onCompleted(job: Job<ReplicationJobData>, result: ReplicationJobResult): void;
    onFailed(job: Job<ReplicationJobData>, error: Error): void;
}
//# sourceMappingURL=replication-queue.processor.d.ts.map