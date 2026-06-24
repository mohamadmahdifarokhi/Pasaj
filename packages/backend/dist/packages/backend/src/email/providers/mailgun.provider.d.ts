import { EmailProviderType, type IEmailProvider, type SendEmailOptions, type EmailSendResult } from '../email.interfaces';
export declare class MailgunProvider implements IEmailProvider {
    readonly type = EmailProviderType.MAILGUN;
    private readonly logger;
    private readonly apiKey;
    private readonly domain;
    private readonly baseUrl;
    constructor(config: {
        apiKey: string;
        domain: string;
        region?: 'us' | 'eu';
    });
    send(options: SendEmailOptions, from: string): Promise<EmailSendResult>;
    verify(): Promise<boolean>;
}
//# sourceMappingURL=mailgun.provider.d.ts.map