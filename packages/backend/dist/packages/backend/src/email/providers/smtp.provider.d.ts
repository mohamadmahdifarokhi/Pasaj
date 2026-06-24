import { EmailProviderType, type IEmailProvider, type SendEmailOptions, type EmailSendResult } from '../email.interfaces';
export declare class SmtpProvider implements IEmailProvider {
    readonly type = EmailProviderType.SMTP;
    private readonly logger;
    private readonly transporter;
    constructor(config: {
        host: string;
        port: number;
        secure: boolean;
        user?: string;
        pass?: string;
    });
    send(options: SendEmailOptions, from: string): Promise<EmailSendResult>;
    verify(): Promise<boolean>;
}
//# sourceMappingURL=smtp.provider.d.ts.map