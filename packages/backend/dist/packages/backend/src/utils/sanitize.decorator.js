"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SanitizePlainText = SanitizePlainText;
exports.SanitizeRichText = SanitizeRichText;
exports.SanitizeUrl = SanitizeUrl;
const class_transformer_1 = require("class-transformer");
const sanitization_service_1 = require("./sanitization.service");
function SanitizePlainText() {
    return (0, class_transformer_1.Transform)(({ value }) => {
        if (typeof value === 'string') {
            return sanitization_service_1.sanitizationService.sanitizePlainText(value);
        }
        if (Array.isArray(value)) {
            return sanitization_service_1.sanitizationService.sanitizePlainTextArray(value.filter((v) => typeof v === 'string'));
        }
        return value;
    });
}
function SanitizeRichText() {
    return (0, class_transformer_1.Transform)(({ value }) => {
        if (typeof value === 'string') {
            return sanitization_service_1.sanitizationService.sanitizeRichText(value);
        }
        return value;
    });
}
function SanitizeUrl() {
    return (0, class_transformer_1.Transform)(({ value }) => {
        if (typeof value === 'string') {
            return sanitization_service_1.sanitizationService.sanitizeUrl(value);
        }
        return value;
    });
}
//# sourceMappingURL=sanitize.decorator.js.map