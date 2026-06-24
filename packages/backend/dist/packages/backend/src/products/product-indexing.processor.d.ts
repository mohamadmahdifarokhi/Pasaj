import { Job } from 'bull';
import { TypesenseService } from '../search/typesense.service';
import { ProductIndexDocument } from './product-indexing.service';
export declare class ProductIndexingProcessor {
    private readonly typesenseService;
    private readonly logger;
    constructor(typesenseService: TypesenseService);
    handleUpsert(job: Job<{
        product: ProductIndexDocument;
    }>): Promise<void>;
    handleDelete(job: Job<{
        productId: string;
    }>): Promise<void>;
}
//# sourceMappingURL=product-indexing.processor.d.ts.map