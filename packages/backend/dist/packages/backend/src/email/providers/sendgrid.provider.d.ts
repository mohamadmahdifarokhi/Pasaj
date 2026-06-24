import { EmailProviderType, type IEmailProvider, type SendEmailOptions, type EmailSendResult } from '../email.interfaces';
export declare class SendGridProvider implements IEmailProvider {
    readonly type = EmailProviderType.SENDGRID;
    private readonly logger;
    private readonly apiKey;
    private readonly apiUrl;
    constructor(config: {
        apiKey: string;
    });
    send(options: SendEmailOptions, from: string): Promise<EmailSendResult>;
    verify(): Promise<boolean>;
}
//# sourceMappingURL=sendgrid.provider.d.ts.map