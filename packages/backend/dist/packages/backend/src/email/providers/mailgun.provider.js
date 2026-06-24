"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MailgunProvider = void 0;
const common_1 = require("@nestjs/common");
const email_interfaces_1 = require("../email.interfaces");
class MailgunProvider {
    type = email_interfaces_1.EmailProviderType.MAILGUN;
    logger = new common_1.Logger(MailgunProvider.name);
    apiKey;
    domain;
    baseUrl;
    constructor(config) {
        this.apiKey = config.apiKey;
        this.domain = config.domain;
        this.baseUrl =
            config.region === 'eu'
                ? 'https://api.eu.mailgun.net/v3'
                : 'https://api.mailgun.net/v3';
        this.logger.log(`Mailgun provider initialised – domain: ${config.domain}`);
    }
    async send(options, from) {
        const { to, subject, text, html, replyTo } = options;
        const recipients = Array.isArray(to) ? to.join(', ') : to;
        const formData = new URLSearchParams();
        formData.append('from', from);
        formData.append('to', recipients);
        formData.append('subject', subject);
        if (text)
            formData.append('text', text);
        if (html)
            formData.append('html', html);
        if (replyTo)
            formData.append('h:Reply-To', replyTo);
        const url = `${this.baseUrl}/${this.domain}/messages`;
        const authHeader = `Basic ${Buffer.from(`api:${this.apiKey}`).toString('base64')}`;
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    Authorization: authHeader,
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: formData.toString(),
            });
            if (response.ok) {
                const data = (await response.json());
                return {
                    accepted: true,
                    messageId: data.id || `mg-${Date.now()}`,
                    provider: this.type,
                };
            }
            const errorBody = await response.text();
            this.logger.warn(`Mailgun API returned ${response.status}: ${errorBody}`);
            return {
                accepted: false,
                error: `Mailgun API error: ${response.status} - ${errorBody}`,
                provider: this.type,
            };
        }
        catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            this.logger.warn(`Mailgun send failed: ${msg}`);
            return {
                accepted: false,
                error: msg,
                provider: this.type,
            };
        }
    }
    async verify() {
        try {
            const url = `${this.baseUrl}/${this.domain}`;
            const authHeader = `Basic ${Buffer.from(`api:${this.apiKey}`).toString('base64')}`;
            const response = await fetch(url, {
                method: 'GET',
                headers: { Authorization: authHeader },
            });
            return response.ok;
        }
        catch {
            return false;
        }
    }
}
exports.MailgunProvider = MailgunProvider;
//# sourceMappingURL=mailgun.provider.js.map