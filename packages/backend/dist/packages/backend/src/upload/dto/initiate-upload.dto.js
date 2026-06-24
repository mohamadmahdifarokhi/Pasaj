"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InitiateUploadDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const sanitize_decorator_1 = require("../../utils/sanitize.decorator");
const is_persian_safe_validator_1 = require("../../utils/validators/is-persian-safe.validator");
class InitiateUploadDto {
    fileName;
    fileSize;
    mimeType;
    contentType;
    title;
    description;
    caption;
    tags;
    category;
    chunkSize;
}
exports.InitiateUploadDto = InitiateUploadDto;
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], InitiateUploadDto.prototype, "fileName", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(1),
    tslib_1.__metadata("design:type", Number)
], InitiateUploadDto.prototype, "fileSize", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^(video\/(mp4|quicktime|x-msvideo|webm)|image\/(jpeg|png|webp))$/, {
        message: 'Invalid MIME type. Supported formats: MP4, MOV, AVI, WebM (video); JPEG, PNG, WebP (image)',
    }),
    tslib_1.__metadata("design:type", String)
], InitiateUploadDto.prototype, "mimeType", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsEnum)(['video', 'image']),
    tslib_1.__metadata("design:type", String)
], InitiateUploadDto.prototype, "contentType", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, is_persian_safe_validator_1.IsPersianSafe)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], InitiateUploadDto.prototype, "title", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, is_persian_safe_validator_1.IsPersianSafe)(),
    (0, sanitize_decorator_1.SanitizeRichText)(),
    tslib_1.__metadata("design:type", String)
], InitiateUploadDto.prototype, "description", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, is_persian_safe_validator_1.IsPersianSafe)(),
    (0, sanitize_decorator_1.SanitizeRichText)(),
    tslib_1.__metadata("design:type", String)
], InitiateUploadDto.prototype, "caption", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.IsString)({ each: true }),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", Array)
], InitiateUploadDto.prototype, "tags", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], InitiateUploadDto.prototype, "category", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(1048576),
    (0, class_validator_1.Max)(10485760),
    tslib_1.__metadata("design:type", Number)
], InitiateUploadDto.prototype, "chunkSize", void 0);
//# sourceMappingURL=initiate-upload.dto.js.map