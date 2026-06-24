import { ConfigService } from '@nestjs/config';
import { EmailService as CoreEmailService } from '../email/email.service';
export declare class EmailService {
    private readonly configService;
    private readonly coreEmailService;
    private readonly logger;
    constructor(configService: ConfigService, coreEmailService: CoreEmailService);
    sendConfirmationEmail(email: string, username: string): Promise<void>;
    sendPasswordResetEmail(email: string, resetToken: string): Promise<void>;
}
//# sourceMappingURL=email.service.d.ts.map