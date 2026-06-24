import { Request } from 'express';
import { ApiKeysService } from './api-keys.service';
import { CreateApiKeyDto } from './dto/create-api-key.dto';
import { UserDocument } from '../schemas/user.schema';
export declare class ApiKeysController {
    private readonly apiKeysService;
    constructor(apiKeysService: ApiKeysService);
    createApiKey(req: Request & {
        user: UserDocument;
    }, createApiKeyDto: CreateApiKeyDto): Promise<{
        id: string;
        key: string;
        keyPrefix: string;
        name: string;
        createdAt: Date;
        message: string;
    }>;
    listApiKeys(req: Request & {
        user: UserDocument;
    }): Promise<{
        apiKeys: {
            id: string;
            keyPrefix: string;
            name: string;
            createdAt: Date;
            lastUsedAt: Date | null;
        }[];
    }>;
    revokeApiKey(req: Request & {
        user: UserDocument;
    }, keyId: string): Promise<{
        message: string;
    }>;
}
//# sourceMappingURL=api-keys.controller.d.ts.map