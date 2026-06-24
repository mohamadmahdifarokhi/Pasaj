import { Model } from 'mongoose';
import { ContentDocument } from '../schemas/content.schema';
import { ModerationDocument } from '../schemas/moderation.schema';
export interface FilterResult {
    flagged: boolean;
    matchedKeywords: string[];
    contentId: string;
}
export declare class ContentFilterService {
    private readonly contentModel;
    private readonly moderationModel;
    private readonly logger;
    private prohibitedKeywords;
    constructor(contentModel: Model<ContentDocument>, moderationModel: Model<ModerationDocument>);
    scanContent(contentId: string): Promise<FilterResult>;
    scanBatch(contentIds: string[]): Promise<FilterResult[]>;
    addKeyword(keyword: string): void;
    removeKeyword(keyword: string): void;
    getKeywords(): string[];
    checkText(text: string): {
        flagged: boolean;
        matchedKeywords: string[];
    };
    private autoFlagContent;
}
//# sourceMappingURL=content-filter.service.d.ts.map