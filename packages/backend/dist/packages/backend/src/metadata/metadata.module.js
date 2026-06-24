"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MetadataModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const metadata_extraction_service_1 = require("./metadata-extraction.service");
let MetadataModule = class MetadataModule {
};
exports.MetadataModule = MetadataModule;
exports.MetadataModule = MetadataModule = tslib_1.__decorate([
    (0, common_1.Module)({
        providers: [metadata_extraction_service_1.MetadataExtractionService],
        exports: [metadata_extraction_service_1.MetadataExtractionService],
    })
], MetadataModule);
//# sourceMappingURL=metadata.module.js.map