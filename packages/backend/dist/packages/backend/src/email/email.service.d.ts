import { ConfigService } from '@nestjs/config';
import { EmailProviderType, EmailTemplate, type SendEmailOptions, type EmailSendResult } from './email.interfaces';
export interface EmailDeliveryRecord {
    id: string;
    to: string | string[];
    subject: string;
    provider: EmailProviderType;
    accepted: boolean;
    messageId?: string;
    error?: string;
    attempts: number;
    sentAt: Date;
}
declare class DeliveryLog {
    private readonly records;
    private readonly MAX_RECORDS;
    private counter;
    add(record: Omit<EmailDeliveryRecord, 'id'>): EmailDeliveryRecord;
    getAll(): EmailDeliveryRecord[];
    getFailed(): EmailDeliveryRecord[];
    getStats(): {
        total: number;
        accepted: number;
        failed: number;
        successRate: number;
    };
}
export declare class EmailService {
    private readonly configService;
    private readonly logger;
    private readonly MAX_RETRIES;
    private readonly RETRY_BASE_DELAY_MS;
    private readonly primaryProvider;
    private readonly fallbackProvider;
    private readonly fromAddress;
    readonly deliveryLog: DeliveryLog;
    constructor(configService: ConfigService);
    sendEmail(options: SendEmailOptions): Promise<EmailSendResult>;
    sendTemplateEmail(template: EmailTemplate, to: string | string[], data: Record<string, unknown>): Promise<EmailSendResult>;
    verifyConnection(): Promise<boolean>;
    getProviderType(): EmailProviderType;
    getDeliveryLog(): EmailDeliveryRecord[];
    getFailedDeliveries(): EmailDeliveryRecord[];
    getDeliveryStats(): {
        total: number;
        accepted: number;
        failed: number;
        successRate: number;
    };
    sendConfirmationEmail(to: string, username: string): Promise<EmailSendResult>;
    sendVerificationCompleteEmail(to: string, instagramHandle: string): Promise<EmailSendResult>;
    sendImportCompleteEmail(to: string, itemsImported: number, itemsFailed: number): Promise<EmailSendResult>;
    sendStorageWarningEmail(to: string, usagePercent: number, usedGB: number, totalGB: number): Promise<EmailSendResult>;
    sendStorageExceededEmail(to: string, usedGB: number, totalGB: number): Promise<EmailSendResult>;
    sendSubscriptionRenewalEmail(to: string, planName: string, renewalDate: string, amount: number): Promise<EmailSendResult>;
    sendSslExpiryWarningEmail(to: string, domain: string, expiryDate: string): Promise<EmailSendResult>;
    sendContentRemovedEmail(to: string, contentTitle: string, reason: string): Promise<EmailSendResult>;
    sendBrandedEmail(to: string, subject: string, bodyHtml: string, branding?: {
        storeName?: string;
        logo?: string;
        primaryColor?: string;
    }): Promise<EmailSendResult>;
    sendPasswordResetEmail(to: string, resetUrl: string): Promise<EmailSendResult>;
    buildHtmlEmail(content: string, title?: string, branding?: {
        storeName?: string;
        logoHtml?: string;
        primaryColor?: string;
    }): string;
    private sendWithRetries;
    private resolveProviderType;
    private createProvider;
    private createSmtpProvider;
    private sleep;
}
export {};
//# sourceMappingURL=email.service.d.ts.map