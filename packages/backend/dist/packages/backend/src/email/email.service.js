"use strict";
var EmailService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmailService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const email_interfaces_1 = require("./email.interfaces");
const smtp_provider_1 = require("./providers/smtp.provider");
const sendgrid_provider_1 = require("./providers/sendgrid.provider");
const mailgun_provider_1 = require("./providers/mailgun.provider");
const iranian_provider_1 = require("./providers/iranian.provider");
const email_template_registry_1 = require("./email-template.registry");
class DeliveryLog {
    records = [];
    MAX_RECORDS = 1000;
    counter = 0;
    add(record) {
        const full = {
            ...record,
            id: `email-${++this.counter}-${Date.now()}`,
        };
        this.records.push(full);
        if (this.records.length > this.MAX_RECORDS) {
            this.records.splice(0, this.records.length - this.MAX_RECORDS);
        }
        return full;
    }
    getAll() {
        return [...this.records];
    }
    getFailed() {
        return this.records.filter((r) => !r.accepted);
    }
    getStats() {
        const total = this.records.length;
        const accepted = this.records.filter((r) => r.accepted).length;
        const failed = total - accepted;
        const successRate = total > 0 ? (accepted / total) * 100 : 100;
        return { total, accepted, failed, successRate: Math.round(successRate * 100) / 100 };
    }
}
let EmailService = EmailService_1 = class EmailService {
    configService;
    logger = new common_1.Logger(EmailService_1.name);
    MAX_RETRIES = 3;
    RETRY_BASE_DELAY_MS = 1_000;
    primaryProvider;
    fallbackProvider;
    fromAddress;
    deliveryLog = new DeliveryLog();
    constructor(configService) {
        this.configService = configService;
        this.fromAddress =
            this.configService.get('EMAIL_FROM') ?? 'noreply@pasaj.ir';
        const providerType = this.resolveProviderType(this.configService.get('EMAIL_PROVIDER') ?? 'smtp');
        this.primaryProvider = this.createProvider(providerType);
        const fallbackType = this.configService.get('EMAIL_FALLBACK_PROVIDER');
        this.fallbackProvider = fallbackType
            ? this.createProvider(this.resolveProviderType(fallbackType))
            : null;
        this.logger.log(`Email service initialised – primary: ${providerType}` +
            (this.fallbackProvider ? `, fallback: ${fallbackType}` : ''));
    }
    async sendEmail(options) {
        const result = await this.sendWithRetries(this.primaryProvider, options);
        if (result.accepted) {
            return result;
        }
        if (this.fallbackProvider) {
            this.logger.warn(`Primary provider failed, attempting fallback (${this.fallbackProvider.type})`);
            const fallbackResult = await this.sendWithRetries(this.fallbackProvider, options);
            if (fallbackResult.accepted) {
                return fallbackResult;
            }
        }
        return result;
    }
    async sendTemplateEmail(template, to, data) {
        const rendered = (0, email_template_registry_1.renderTemplate)(template, data);
        return this.sendEmail({
            to,
            subject: rendered.subject,
            html: rendered.html,
            text: rendered.text,
        });
    }
    async verifyConnection() {
        try {
            const result = await this.primaryProvider.verify();
            if (result) {
                this.logger.log('Email provider connection verified successfully');
            }
            else {
                this.logger.warn('Email provider connection verification failed');
            }
            return result;
        }
        catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            this.logger.warn(`Email provider verification error: ${msg}`);
            return false;
        }
    }
    getProviderType() {
        return this.primaryProvider.type;
    }
    getDeliveryLog() {
        return this.deliveryLog.getAll();
    }
    getFailedDeliveries() {
        return this.deliveryLog.getFailed();
    }
    getDeliveryStats() {
        return this.deliveryLog.getStats();
    }
    async sendConfirmationEmail(to, username) {
        return this.sendTemplateEmail(email_interfaces_1.EmailTemplate.ACCOUNT_CREATED, to, { username });
    }
    async sendVerificationCompleteEmail(to, instagramHandle) {
        return this.sendTemplateEmail(email_interfaces_1.EmailTemplate.VERIFICATION_COMPLETE, to, {
            instagramHandle,
        });
    }
    async sendImportCompleteEmail(to, itemsImported, itemsFailed) {
        return this.sendTemplateEmail(email_interfaces_1.EmailTemplate.IMPORT_COMPLETE, to, {
            itemsImported,
            itemsFailed,
        });
    }
    async sendStorageWarningEmail(to, usagePercent, usedGB, totalGB) {
        return this.sendTemplateEmail(email_interfaces_1.EmailTemplate.STORAGE_WARNING, to, {
            usagePercent,
            usedGB,
            totalGB,
        });
    }
    async sendStorageExceededEmail(to, usedGB, totalGB) {
        return this.sendTemplateEmail(email_interfaces_1.EmailTemplate.STORAGE_EXCEEDED, to, {
            usedGB,
            totalGB,
        });
    }
    async sendSubscriptionRenewalEmail(to, planName, renewalDate, amount) {
        return this.sendTemplateEmail(email_interfaces_1.EmailTemplate.SUBSCRIPTION_RENEWAL, to, {
            planName,
            renewalDate,
            amount,
        });
    }
    async sendSslExpiryWarningEmail(to, domain, expiryDate) {
        return this.sendTemplateEmail(email_interfaces_1.EmailTemplate.SSL_EXPIRY_WARNING, to, {
            domain,
            expiryDate,
        });
    }
    async sendContentRemovedEmail(to, contentTitle, reason) {
        return this.sendTemplateEmail(email_interfaces_1.EmailTemplate.CONTENT_REMOVED, to, {
            contentTitle,
            reason,
        });
    }
    async sendBrandedEmail(to, subject, bodyHtml, branding) {
        const storeName = branding?.storeName || 'پاساژ';
        const logoUrl = branding?.logo;
        const primaryColor = branding?.primaryColor || '#6c47ff';
        const logoHtml = logoUrl
            ? `<img src="${logoUrl}" alt="${storeName}" style="height:40px;max-width:160px;object-fit:contain;" />`
            : `<span style="font-size:20px;font-weight:700;color:#ffffff;">${storeName}</span>`;
        const brandedHtml = (0, email_template_registry_1.buildCustomHtmlEmail)(bodyHtml, subject, { storeName, logoHtml, primaryColor });
        return this.sendEmail({ to, subject, html: brandedHtml });
    }
    async sendPasswordResetEmail(to, resetUrl) {
        return this.sendTemplateEmail(email_interfaces_1.EmailTemplate.PASSWORD_RESET, to, { resetUrl });
    }
    buildHtmlEmail(content, title = 'پاساژ', branding) {
        return (0, email_template_registry_1.buildCustomHtmlEmail)(content, title, branding);
    }
    async sendWithRetries(provider, options) {
        const { to } = options;
        let lastResult = { accepted: false, error: 'No attempts made' };
        let attempt = 1;
        for (; attempt <= this.MAX_RETRIES; attempt++) {
            lastResult = await provider.send(options, this.fromAddress);
            if (lastResult.accepted) {
                this.logger.log(`Email sent via ${provider.type} to ${Array.isArray(to) ? to.join(', ') : to} ` +
                    `(messageId=${lastResult.messageId}, attempt=${attempt})`);
                this.deliveryLog.add({
                    to,
                    subject: options.subject,
                    provider: provider.type,
                    accepted: true,
                    messageId: lastResult.messageId,
                    attempts: attempt,
                    sentAt: new Date(),
                });
                return lastResult;
            }
            this.logger.warn(`Email send attempt ${attempt}/${this.MAX_RETRIES} via ${provider.type} failed: ${lastResult.error}`);
            if (attempt < this.MAX_RETRIES) {
                const delay = this.RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1);
                await this.sleep(delay);
            }
        }
        this.logger.error(`Failed to send email via ${provider.type} to ${Array.isArray(to) ? to.join(', ') : to} ` +
            `after ${this.MAX_RETRIES} attempts: ${lastResult.error}`);
        this.deliveryLog.add({
            to,
            subject: options.subject,
            provider: provider.type,
            accepted: false,
            error: lastResult.error,
            attempts: attempt - 1,
            sentAt: new Date(),
        });
        return lastResult;
    }
    resolveProviderType(value) {
        const normalized = value.toLowerCase().trim();
        switch (normalized) {
            case 'sendgrid':
                return email_interfaces_1.EmailProviderType.SENDGRID;
            case 'mailgun':
                return email_interfaces_1.EmailProviderType.MAILGUN;
            case 'iranian':
                return email_interfaces_1.EmailProviderType.IRANIAN;
            case 'smtp':
            default:
                return email_interfaces_1.EmailProviderType.SMTP;
        }
    }
    createProvider(type) {
        switch (type) {
            case email_interfaces_1.EmailProviderType.SENDGRID: {
                const apiKey = this.configService.get('SENDGRID_API_KEY');
                if (!apiKey) {
                    this.logger.warn('SENDGRID_API_KEY not configured, falling back to SMTP');
                    return this.createSmtpProvider();
                }
                return new sendgrid_provider_1.SendGridProvider({ apiKey });
            }
            case email_interfaces_1.EmailProviderType.MAILGUN: {
                const apiKey = this.configService.get('MAILGUN_API_KEY');
                const domain = this.configService.get('MAILGUN_DOMAIN');
                if (!apiKey || !domain) {
                    this.logger.warn('MAILGUN_API_KEY or MAILGUN_DOMAIN not configured, falling back to SMTP');
                    return this.createSmtpProvider();
                }
                const region = this.configService.get('MAILGUN_REGION') ?? 'us';
                return new mailgun_provider_1.MailgunProvider({ apiKey, domain, region });
            }
            case email_interfaces_1.EmailProviderType.IRANIAN: {
                const host = this.configService.get('IRANIAN_SMTP_HOST') ??
                    this.configService.get('SMTP_HOST') ??
                    'localhost';
                const port = parseInt(this.configService.get('IRANIAN_SMTP_PORT') ??
                    this.configService.get('SMTP_PORT') ??
                    '587', 10);
                const secure = (this.configService.get('IRANIAN_SMTP_SECURE') ??
                    this.configService.get('SMTP_SECURE')) === 'true' ||
                    port === 465;
                const user = this.configService.get('IRANIAN_SMTP_USER') ??
                    this.configService.get('SMTP_USER');
                const pass = this.configService.get('IRANIAN_SMTP_PASS') ??
                    this.configService.get('SMTP_PASS');
                return new iranian_provider_1.IranianProvider({ host, port, secure, user, pass });
            }
            case email_interfaces_1.EmailProviderType.SMTP:
            default:
                return this.createSmtpProvider();
        }
    }
    createSmtpProvider() {
        const host = this.configService.get('SMTP_HOST') ?? 'localhost';
        const port = parseInt(this.configService.get('SMTP_PORT') ?? '587', 10);
        const secure = this.configService.get('SMTP_SECURE') === 'true' || port === 465;
        const user = this.configService.get('SMTP_USER');
        const pass = this.configService.get('SMTP_PASS');
        return new smtp_provider_1.SmtpProvider({ host, port, secure, user, pass });
    }
    sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
};
exports.EmailService = EmailService;
exports.EmailService = EmailService = EmailService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService])
], EmailService);
//# sourceMappingURL=email.service.js.map