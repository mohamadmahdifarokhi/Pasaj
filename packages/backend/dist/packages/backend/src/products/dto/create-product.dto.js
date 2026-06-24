"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CreateProductDto = void 0;
const tslib_1 = require("tslib");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const sanitize_decorator_1 = require("../../utils/sanitize.decorator");
const is_persian_safe_validator_1 = require("../../utils/validators/is-persian-safe.validator");
class ProductVariantDto {
    id;
    name;
    options;
    price;
    sku;
    inventory;
    image;
}
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    tslib_1.__metadata("design:type", String)
], ProductVariantDto.prototype, "id", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    tslib_1.__metadata("design:type", String)
], ProductVariantDto.prototype, "name", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsObject)(),
    tslib_1.__metadata("design:type", Object)
], ProductVariantDto.prototype, "options", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    tslib_1.__metadata("design:type", Number)
], ProductVariantDto.prototype, "price", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    tslib_1.__metadata("design:type", String)
], ProductVariantDto.prototype, "sku", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    tslib_1.__metadata("design:type", Number)
], ProductVariantDto.prototype, "inventory", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    tslib_1.__metadata("design:type", String)
], ProductVariantDto.prototype, "image", void 0);
class InventoryDto {
    tracked;
    quantity;
    lowStockThreshold;
    allowBackorder;
}
tslib_1.__decorate([
    (0, class_validator_1.IsBoolean)(),
    tslib_1.__metadata("design:type", Boolean)
], InventoryDto.prototype, "tracked", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    tslib_1.__metadata("design:type", Number)
], InventoryDto.prototype, "quantity", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    tslib_1.__metadata("design:type", Number)
], InventoryDto.prototype, "lowStockThreshold", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsBoolean)(),
    tslib_1.__metadata("design:type", Boolean)
], InventoryDto.prototype, "allowBackorder", void 0);
class DimensionsDto {
    length;
    width;
    height;
    unit;
}
tslib_1.__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    tslib_1.__metadata("design:type", Number)
], DimensionsDto.prototype, "length", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    tslib_1.__metadata("design:type", Number)
], DimensionsDto.prototype, "width", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    tslib_1.__metadata("design:type", Number)
], DimensionsDto.prototype, "height", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsEnum)(['cm', 'in']),
    tslib_1.__metadata("design:type", String)
], DimensionsDto.prototype, "unit", void 0);
class ExternalLinkDto {
    type;
    url;
}
tslib_1.__decorate([
    (0, class_validator_1.IsEnum)(['website', 'instagram', 'telegram', 'whatsapp']),
    tslib_1.__metadata("design:type", String)
], ExternalLinkDto.prototype, "type", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    tslib_1.__metadata("design:type", String)
], ExternalLinkDto.prototype, "url", void 0);
class PurchaseLinkDto {
    label;
    url;
    platform;
}
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    tslib_1.__metadata("design:type", String)
], PurchaseLinkDto.prototype, "label", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    tslib_1.__metadata("design:type", String)
], PurchaseLinkDto.prototype, "url", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(['digikala', 'torob', 'basalam', 'website', 'other']),
    tslib_1.__metadata("design:type", String)
], PurchaseLinkDto.prototype, "platform", void 0);
class SeoDto {
    title;
    description;
    keywords;
}
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    tslib_1.__metadata("design:type", String)
], SeoDto.prototype, "title", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    tslib_1.__metadata("design:type", String)
], SeoDto.prototype, "description", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.IsString)({ each: true }),
    tslib_1.__metadata("design:type", Array)
], SeoDto.prototype, "keywords", void 0);
class CreateProductDto {
    name;
    description;
    price;
    currency;
    compareAtPrice;
    images;
    variants;
    inventory;
    category;
    tags;
    sku;
    barcode;
    weight;
    dimensions;
    externalLinks;
    purchaseLinks;
    status;
    seo;
}
exports.CreateProductDto = CreateProductDto;
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(200),
    (0, is_persian_safe_validator_1.IsPersianSafe)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], CreateProductDto.prototype, "name", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, is_persian_safe_validator_1.IsPersianSafe)(),
    (0, sanitize_decorator_1.SanitizeRichText)(),
    tslib_1.__metadata("design:type", String)
], CreateProductDto.prototype, "description", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    tslib_1.__metadata("design:type", Number)
], CreateProductDto.prototype, "price", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(['IRR', 'USD']),
    tslib_1.__metadata("design:type", String)
], CreateProductDto.prototype, "currency", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    tslib_1.__metadata("design:type", Number)
], CreateProductDto.prototype, "compareAtPrice", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.IsString)({ each: true }),
    tslib_1.__metadata("design:type", Array)
], CreateProductDto.prototype, "images", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => ProductVariantDto),
    tslib_1.__metadata("design:type", Array)
], CreateProductDto.prototype, "variants", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateNested)(),
    (0, class_transformer_1.Type)(() => InventoryDto),
    tslib_1.__metadata("design:type", InventoryDto)
], CreateProductDto.prototype, "inventory", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsString)(),
    (0, is_persian_safe_validator_1.IsPersianSafe)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], CreateProductDto.prototype, "category", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.IsString)({ each: true }),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", Array)
], CreateProductDto.prototype, "tags", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], CreateProductDto.prototype, "sku", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, sanitize_decorator_1.SanitizePlainText)(),
    tslib_1.__metadata("design:type", String)
], CreateProductDto.prototype, "barcode", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    tslib_1.__metadata("design:type", Number)
], CreateProductDto.prototype, "weight", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateNested)(),
    (0, class_transformer_1.Type)(() => DimensionsDto),
    tslib_1.__metadata("design:type", DimensionsDto)
], CreateProductDto.prototype, "dimensions", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => ExternalLinkDto),
    tslib_1.__metadata("design:type", Array)
], CreateProductDto.prototype, "externalLinks", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => PurchaseLinkDto),
    tslib_1.__metadata("design:type", Array)
], CreateProductDto.prototype, "purchaseLinks", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(['active', 'draft', 'archived']),
    tslib_1.__metadata("design:type", String)
], CreateProductDto.prototype, "status", void 0);
tslib_1.__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateNested)(),
    (0, class_transformer_1.Type)(() => SeoDto),
    tslib_1.__metadata("design:type", SeoDto)
], CreateProductDto.prototype, "seo", void 0);
//# sourceMappingURL=create-product.dto.js.map