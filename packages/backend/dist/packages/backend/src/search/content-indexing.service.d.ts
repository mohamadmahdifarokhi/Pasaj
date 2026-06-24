import { Queue } from 'bull';
import { TypesenseService } from './typesense.service';
export interface ContentIndexDocument {
    id: string;
    userId: string;
    title: string;
    description?: string;
    type: string;
    tags?: string[];
    category?: string;
    createdAt: Date;
    viewCount: number;
}
export declare class ContentIndexingService {
    private readonly typesenseService;
    private readonly indexingQueue;
    private readonly logger;
    constructor(typesenseService: TypesenseService, indexingQueue: Queue);
    scheduleIndex(content: ContentIndexDocument): Promise<void>;
    scheduleDelete(contentId: string): Promise<void>;
    indexNow(content: ContentIndexDocument): Promise<void>;
    deleteNow(contentId: string): Promise<void>;
}
//# sourceMappingURL=content-indexing.service.d.ts.map