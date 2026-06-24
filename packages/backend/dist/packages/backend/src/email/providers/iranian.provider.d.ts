import { EmailProviderType, type IEmailProvider, type SendEmailOptions, type EmailSendResult } from '../email.interfaces';
export declare class IranianProvider implements IEmailProvider {
    readonly type = EmailProviderType.IRANIAN;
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
//# sourceMappingURL=iranian.provider.d.ts.map