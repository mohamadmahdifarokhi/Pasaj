"use strict";
var ApiKeysService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiKeysService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const crypto = tslib_1.__importStar(require("crypto"));
const api_key_schema_1 = require("../schemas/api-key.schema");
let ApiKeysService = ApiKeysService_1 = class ApiKeysService {
    apiKeyModel;
    logger = new common_1.Logger(ApiKeysService_1.name);
    constructor(apiKeyModel) {
        this.apiKeyModel = apiKeyModel;
    }
    async createApiKey(userId, name) {
        const rawKey = crypto.randomBytes(32).toString('hex');
        const keyPrefix = rawKey.substring(0, 8);
        const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
        const apiKey = await this.apiKeyModel.create({
            userId: new mongoose_2.Types.ObjectId(userId),
            keyHash,
            keyPrefix,
            name,
            lastUsedAt: null,
            revokedAt: null,
        });
        this.logger.log(`API key created for user ${userId}: prefix=${keyPrefix}`);
        return {
            id: apiKey._id.toString(),
            key: rawKey,
            keyPrefix,
            name: apiKey.name,
            createdAt: apiKey.createdAt,
        };
    }
    async listApiKeys(userId) {
        const keys = await this.apiKeyModel
            .find({
            userId: new mongoose_2.Types.ObjectId(userId),
            revokedAt: null,
        })
            .sort({ createdAt: -1 })
            .lean();
        return keys.map((k) => ({
            id: k._id.toString(),
            keyPrefix: k.keyPrefix,
            name: k.name,
            createdAt: k.createdAt,
            lastUsedAt: k.lastUsedAt,
        }));
    }
    async revokeApiKey(userId, keyId) {
        const apiKey = await this.apiKeyModel.findById(keyId);
        if (!apiKey) {
            throw new common_1.NotFoundException('کلید API یافت نشد');
        }
        if (apiKey.userId.toString() !== userId) {
            throw new common_1.ForbiddenException('شما مجاز به حذف این کلید API نیستید');
        }
        if (apiKey.revokedAt) {
            throw new common_1.ForbiddenException('این کلید API قبلاً لغو شده است');
        }
        apiKey.revokedAt = new Date();
        await apiKey.save();
        this.logger.log(`API key ${keyId} revoked by user ${userId}`);
    }
    async validateApiKey(rawKey) {
        const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
        const apiKey = await this.apiKeyModel.findOne({
            keyHash,
            revokedAt: null,
        });
        if (!apiKey) {
            return null;
        }
        this.apiKeyModel
            .updateOne({ _id: apiKey._id }, { lastUsedAt: new Date() })
            .exec()
            .catch((err) => this.logger.error('Failed to update lastUsedAt', err));
        return apiKey.userId.toString();
    }
};
exports.ApiKeysService = ApiKeysService;
exports.ApiKeysService = ApiKeysService = ApiKeysService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(api_key_schema_1.ApiKey.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model])
], ApiKeysService);
//# sourceMappingURL=api-keys.service.js.map