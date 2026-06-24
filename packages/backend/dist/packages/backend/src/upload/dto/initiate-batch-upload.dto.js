"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InitiateBatchUploadDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const initiate_upload_dto_1 = require("./initiate-upload.dto");
class InitiateBatchUploadDto {
    files;
}
exports.InitiateBatchUploadDto = InitiateBatchUploadDto;
tslib_1.__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1, { message: 'At least one file must be provided' }),
    (0, class_validator_1.ArrayMaxSize)(50, { message: 'Maximum 50 files can be uploaded in a batch' }),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => initiate_upload_dto_1.InitiateUploadDto),
    tslib_1.__metadata("design:type", Array)
], InitiateBatchUploadDto.prototype, "files", void 0);
//# sourceMappingURL=initiate-batch-upload.dto.js.map