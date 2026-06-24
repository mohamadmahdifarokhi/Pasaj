"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SecurityModule = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const csp_middleware_1 = require("./csp.middleware");
const nosql_injection_guard_1 = require("./nosql-injection.guard");
let SecurityModule = class SecurityModule {
    configure(consumer) {
        consumer.apply(csp_middleware_1.CspMiddleware).forRoutes('*');
    }
};
exports.SecurityModule = SecurityModule;
exports.SecurityModule = SecurityModule = tslib_1.__decorate([
    (0, common_1.Module)({
        providers: [
            {
                provide: core_1.APP_GUARD,
                useClass: nosql_injection_guard_1.NoSqlInjectionGuard,
            },
        ],
    })
], SecurityModule);
//# sourceMappingURL=security.module.js.map