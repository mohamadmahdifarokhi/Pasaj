"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CspMiddleware = void 0;
exports.getDefaultCspDirectives = getDefaultCspDirectives;
exports.buildCspHeaderValue = buildCspHeaderValue;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
function getDefaultCspDirectives() {
    return {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: [
            "'self'",
            'data:',
            'https://*.arvancloud.ir',
            'https://*.bunny.net',
            'https://*.b-cdn.net',
        ],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://cdn.jsdelivr.net'],
        connectSrc: [
            "'self'",
            'https://*.arvancloud.ir',
            'https://*.bunny.net',
            'https://*.b-cdn.net',
        ],
        mediaSrc: [
            "'self'",
            'https://*.arvancloud.ir',
            'https://*.bunny.net',
            'https://*.b-cdn.net',
        ],
        objectSrc: ["'none'"],
        frameSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: true,
    };
}
function buildCspHeaderValue(directives) {
    const parts = [];
    parts.push(`default-src ${directives.defaultSrc.join(' ')}`);
    parts.push(`script-src ${directives.scriptSrc.join(' ')}`);
    parts.push(`style-src ${directives.styleSrc.join(' ')}`);
    parts.push(`img-src ${directives.imgSrc.join(' ')}`);
    parts.push(`font-src ${directives.fontSrc.join(' ')}`);
    parts.push(`connect-src ${directives.connectSrc.join(' ')}`);
    parts.push(`media-src ${directives.mediaSrc.join(' ')}`);
    parts.push(`object-src ${directives.objectSrc.join(' ')}`);
    parts.push(`frame-src ${directives.frameSrc.join(' ')}`);
    parts.push(`base-uri ${directives.baseUri.join(' ')}`);
    parts.push(`form-action ${directives.formAction.join(' ')}`);
    parts.push(`frame-ancestors ${directives.frameAncestors.join(' ')}`);
    if (directives.upgradeInsecureRequests) {
        parts.push('upgrade-insecure-requests');
    }
    return parts.join('; ');
}
let CspMiddleware = class CspMiddleware {
    cspHeaderValue;
    constructor() {
        const directives = getDefaultCspDirectives();
        this.cspHeaderValue = buildCspHeaderValue(directives);
    }
    use(_req, res, next) {
        res.setHeader('Content-Security-Policy', this.cspHeaderValue);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Frame-Options', 'DENY');
        res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
        next();
    }
};
exports.CspMiddleware = CspMiddleware;
exports.CspMiddleware = CspMiddleware = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [])
], CspMiddleware);
//# sourceMappingURL=csp.middleware.js.map