import { ProductPageService } from './product-page.service';
export declare class ProductPageController {
    private readonly productPageService;
    constructor(productPageService: ProductPageService);
    getPage(productId: string): Promise<{
        product: import("../schemas").ProductDocument;
        page: import("../schemas/product-page.schema").ProductPageDocument | null;
        relatedContent: import("../schemas").ContentDocument[];
    }>;
    upsertPage(productId: string, req: any, body: any): Promise<import("../schemas/product-page.schema").ProductPageDocument>;
    deletePage(productId: string, req: any): Promise<void>;
    getRelatedContent(productId: string): Promise<import("../schemas").ContentDocument[]>;
}
//# sourceMappingURL=product-page.controller.d.ts.map