import { Job } from 'bull';
import { TypesenseService } from './typesense.service';
import { ContentIndexDocument } from './content-indexing.service';
export declare class ContentIndexingProcessor {
    private readonly typesenseService;
    private readonly logger;
    constructor(typesenseService: TypesenseService);
    handleUpsert(job: Job<{
        content: ContentIndexDocument;
    }>): Promise<void>;
    handleDelete(job: Job<{
        contentId: string;
    }>): Promise<void>;
}
//# sourceMappingURL=content-indexing.processor.d.ts.map