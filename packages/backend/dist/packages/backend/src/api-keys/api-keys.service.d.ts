import { Model } from 'mongoose';
import { ApiKeyDocument } from '../schemas/api-key.schema';
export declare class ApiKeysService {
    private readonly apiKeyModel;
    private readonly logger;
    constructor(apiKeyModel: Model<ApiKeyDocument>);
    createApiKey(userId: string, name: string): Promise<{
        id: string;
        key: string;
        keyPrefix: string;
        name: string;
        createdAt: Date;
    }>;
    listApiKeys(userId: string): Promise<{
        id: string;
        keyPrefix: string;
        name: string;
        createdAt: Date;
        lastUsedAt: Date | null;
    }[]>;
    revokeApiKey(userId: string, keyId: string): Promise<void>;
    validateApiKey(rawKey: string): Promise<string | null>;
}
//# sourceMappingURL=api-keys.service.d.ts.map