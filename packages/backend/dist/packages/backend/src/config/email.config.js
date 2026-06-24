"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("@nestjs/config");
exports.default = (0, config_1.registerAs)('email', () => {
    const port = parseInt(process.env.SMTP_PORT ?? '587', 10);
    const secure = process.env.SMTP_SECURE === 'true' || port === 465;
    return {
        host: process.env.SMTP_HOST ?? 'localhost',
        port,
        secure,
        user: process.env.SMTP_USER ?? '',
        pass: process.env.SMTP_PASS ?? '',
        from: process.env.EMAIL_FROM ?? 'noreply@pasaj.ir',
        maxRetries: parseInt(process.env.EMAIL_MAX_RETRIES ?? '3', 10),
        retryBaseDelayMs: parseInt(process.env.EMAIL_RETRY_BASE_DELAY_MS ?? '1000', 10),
        poolMaxConnections: parseInt(process.env.EMAIL_POOL_MAX_CONNECTIONS ?? '5', 10),
        poolMaxMessages: parseInt(process.env.EMAIL_POOL_MAX_MESSAGES ?? '100', 10),
    };
});
//# sourceMappingURL=email.config.js.map