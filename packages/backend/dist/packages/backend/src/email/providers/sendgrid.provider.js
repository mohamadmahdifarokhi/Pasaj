"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SendGridProvider = void 0;
const common_1 = require("@nestjs/common");
const email_interfaces_1 = require("../email.interfaces");
class SendGridProvider {
    type = email_interfaces_1.EmailProviderType.SENDGRID;
    logger = new common_1.Logger(SendGridProvider.name);
    apiKey;
    apiUrl = 'https://api.sendgrid.com/v3/mail/send';
    constructor(config) {
        this.apiKey = config.apiKey;
        this.logger.log('SendGrid provider initialised');
    }
    async send(options, from) {
        const { to, subject, text, html, replyTo } = options;
        const recipients = Array.isArray(to) ? to : [to];
        const personalizations = [
            {
                to: recipients.map((email) => ({ email })),
            },
        ];
        const body = {
            personalizations,
            from: { email: from },
            subject,
            content: [],
        };
        const content = [];
        if (text)
            content.push({ type: 'text/plain', value: text });
        if (html)
            content.push({ type: 'text/html', value: html });
        if (content.length === 0)
            content.push({ type: 'text/plain', value: '' });
        body.content = content;
        if (replyTo) {
            body.reply_to = { email: replyTo };
        }
        try {
            const response = await fetch(this.apiUrl, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${this.apiKey}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(body),
            });
            if (response.status === 202 || response.status === 200) {
                const messageId = response.headers.get('x-message-id') || `sg-${Date.now()}`;
                return {
                    accepted: true,
                    messageId,
                    provider: this.type,
                };
            }
            const errorBody = await response.text();
            this.logger.warn(`SendGrid API returned ${response.status}: ${errorBody}`);
            return {
                accepted: false,
                error: `SendGrid API error: ${response.status} - ${errorBody}`,
                provider: this.type,
            };
        }
        catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            this.logger.warn(`SendGrid send failed: ${msg}`);
            return {
                accepted: false,
                error: msg,
                provider: this.type,
            };
        }
    }
    async verify() {
        try {
            const response = await fetch('https://api.sendgrid.com/v3/scopes', {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${this.apiKey}`,
                },
            });
            return response.status === 200;
        }
        catch {
            return false;
        }
    }
}
exports.SendGridProvider = SendGridProvider;
//# sourceMappingURL=sendgrid.provider.js.map