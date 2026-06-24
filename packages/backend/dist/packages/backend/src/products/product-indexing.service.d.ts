import { Queue } from 'bull';
import { TypesenseService } from '../search/typesense.service';
import { ProductDocument } from '../schemas/product.schema';
export interface ProductIndexDocument {
    id: string;
    userId: string;
    name: string;
    description: string;
    price: number;
    category: string;
    tags: string[];
    status: string;
    sku?: string;
}
export declare class ProductIndexingService {
    private readonly typesenseService;
    private readonly indexingQueue;
    private readonly logger;
    constructor(typesenseService: TypesenseService, indexingQueue: Queue);
    scheduleIndex(product: ProductIndexDocument): Promise<void>;
    scheduleDelete(productId: string): Promise<void>;
    indexProduct(product: ProductDocument): Promise<void>;
    indexNow(product: ProductIndexDocument): Promise<void>;
    deleteNow(productId: string): Promise<void>;
    updateProductIndex(product: ProductDocument): Promise<void>;
    removeProductFromIndex(productId: string): Promise<void>;
    bulkIndexProducts(products: ProductDocument[]): Promise<void>;
    private toIndexDocument;
}
//# sourceMappingURL=product-indexing.service.d.ts.map