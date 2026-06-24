"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IranianProvider = void 0;
const common_1 = require("@nestjs/common");
const email_interfaces_1 = require("../email.interfaces");
function getNodemailer() {
    try {
        return require('nodemailer');
    }
    catch {
        return null;
    }
}
class IranianProvider {
    type = email_interfaces_1.EmailProviderType.IRANIAN;
    logger = new common_1.Logger(IranianProvider.name);
    transporter;
    constructor(config) {
        const nodemailer = getNodemailer();
        if (!nodemailer) {
            this.logger.warn('nodemailer not available — Iranian email sending disabled');
            this.transporter = null;
            return;
        }
        this.transporter = nodemailer.createTransport({
            host: config.host,
            port: config.port,
            secure: config.secure,
            ...(config.user && config.pass
                ? { auth: { user: config.user, pass: config.pass } }
                : {}),
            pool: true,
            maxConnections: 3,
            maxMessages: 50,
            connectionTimeout: 30_000,
            greetingTimeout: 30_000,
            socketTimeout: 60_000,
            tls: {
                rejectUnauthorized: false,
            },
        });
        this.logger.log(`Iranian email provider initialised – ${config.host}:${config.port}`);
    }
    async send(options, from) {
        if (!this.transporter) {
            return { accepted: false, error: 'nodemailer not available', provider: this.type };
        }
        const { to, subject, text, html, replyTo, cc, bcc } = options;
        try {
            const info = await this.transporter.sendMail({
                from,
                to: Array.isArray(to) ? to.join(', ') : to,
                subject,
                text,
                html,
                replyTo,
                cc: Array.isArray(cc) ? cc.join(', ') : cc,
                bcc: Array.isArray(bcc) ? bcc.join(', ') : bcc,
                encoding: 'utf-8',
                headers: {
                    'Content-Language': 'fa',
                },
            });
            return {
                accepted: true,
                messageId: info.messageId,
                provider: this.type,
            };
        }
        catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            this.logger.warn(`Iranian provider send failed: ${msg}`);
            return {
                accepted: false,
                error: msg,
                provider: this.type,
            };
        }
    }
    async verify() {
        if (!this.transporter)
            return false;
        try {
            await this.transporter.verify();
            return true;
        }
        catch {
            return false;
        }
    }
}
exports.IranianProvider = IranianProvider;
//# sourceMappingURL=iranian.provider.js.map