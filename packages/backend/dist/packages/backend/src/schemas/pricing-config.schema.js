"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PricingConfigSchema = exports.PricingConfig = void 0;
const tslib_1 = require("tslib");
const mongoose_1 = require("@nestjs/mongoose");
let PricingConfig = class PricingConfig {
    key;
    integrationPricingTiers;
    minimumChargeIRR;
    freeMonthlyUploadMB;
    integrationBillingEnabled;
    overageRatePerGBIRR;
    createdAt;
    updatedAt;
};
exports.PricingConfig = PricingConfig;
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true, default: 'global' }),
    tslib_1.__metadata("design:type", String)
], PricingConfig.prototype, "key", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({
        type: [
            {
                label: { type: String, required: true },
                minSizeMB: { type: Number, required: true },
                maxSizeMB: { type: Number },
                pricePerMB: { type: Number, required: true },
            },
        ],
        default: [
            { label: 'کوچک (< 5 MB)', minSizeMB: 0, maxSizeMB: 5, pricePerMB: 500 },
            { label: 'متوسط (5–50 MB)', minSizeMB: 5, maxSizeMB: 50, pricePerMB: 300 },
            { label: 'بزرگ (50–200 MB)', minSizeMB: 50, maxSizeMB: 200, pricePerMB: 200 },
            { label: 'خیلی بزرگ (> 200 MB)', minSizeMB: 200, pricePerMB: 150 },
        ],
    }),
    tslib_1.__metadata("design:type", Array)
], PricingConfig.prototype, "integrationPricingTiers", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 1000 }),
    tslib_1.__metadata("design:type", Number)
], PricingConfig.prototype, "minimumChargeIRR", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 100 }),
    tslib_1.__metadata("design:type", Number)
], PricingConfig.prototype, "freeMonthlyUploadMB", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, default: true }),
    tslib_1.__metadata("design:type", Boolean)
], PricingConfig.prototype, "integrationBillingEnabled", void 0);
tslib_1.__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 60000 }),
    tslib_1.__metadata("design:type", Number)
], PricingConfig.prototype, "overageRatePerGBIRR", void 0);
exports.PricingConfig = PricingConfig = tslib_1.__decorate([
    (0, mongoose_1.Schema)({ collection: 'pricing_config', timestamps: true })
], PricingConfig);
exports.PricingConfigSchema = mongoose_1.SchemaFactory.createForClass(PricingConfig);
//# sourceMappingURL=pricing-config.schema.js.map