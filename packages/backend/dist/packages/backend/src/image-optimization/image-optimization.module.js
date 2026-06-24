"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImageOptimizationModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const image_optimization_service_1 = require("./image-optimization.service");
let ImageOptimizationModule = class ImageOptimizationModule {
};
exports.ImageOptimizationModule = ImageOptimizationModule;
exports.ImageOptimizationModule = ImageOptimizationModule = tslib_1.__decorate([
    (0, common_1.Module)({
        providers: [image_optimization_service_1.ImageOptimizationService],
        exports: [image_optimization_service_1.ImageOptimizationService],
    })
], ImageOptimizationModule);
//# sourceMappingURL=image-optimization.module.js.map