export interface SendEmailOptions {
    to: string | string[];
    subject: string;
    text?: string;
    html?: string;
    replyTo?: string;
    cc?: string | string[];
    bcc?: string | string[];
}
export interface EmailTemplateData {
    [key: string]: string | number | boolean | undefined;
}
export interface EmailSendResult {
    accepted: boolean;
    messageId?: string;
    error?: string;
    provider?: EmailProviderType;
}
export declare enum EmailProviderType {
    SMTP = "smtp",
    SENDGRID = "sendgrid",
    MAILGUN = "mailgun",
    IRANIAN = "iranian"
}
export declare enum EmailTemplate {
    ACCOUNT_CREATED = "account_created",
    VERIFICATION_COMPLETE = "verification_complete",
    IMPORT_COMPLETE = "import_complete",
    STORAGE_WARNING = "storage_warning",
    STORAGE_EXCEEDED = "storage_exceeded",
    SUBSCRIPTION_RENEWAL = "subscription_renewal",
    SSL_EXPIRY_WARNING = "ssl_expiry_warning",
    CONTENT_REMOVED = "content_removed",
    PASSWORD_RESET = "password_reset"
}
export interface EmailConfig {
    host: string;
    port: number;
    secure: boolean;
    user?: string;
    pass?: string;
    from: string;
}
export interface IEmailProvider {
    readonly type: EmailProviderType;
    send(options: SendEmailOptions, from: string): Promise<EmailSendResult>;
    verify(): Promise<boolean>;
}
//# sourceMappingURL=email.interfaces.d.ts.map