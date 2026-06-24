import { Model } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import { StorefrontDocument } from '../schemas/storefront.schema';
import { EmailService } from '../email/email.service';
export declare class SslProvisioningService {
    private readonly storefrontModel;
    private readonly configService;
    private readonly emailService;
    private readonly logger;
    static readonly PROVISIONING_TIMEOUT_MS: number;
    static readonly RENEWAL_DAYS_BEFORE_EXPIRY = 30;
    constructor(storefrontModel: Model<StorefrontDocument>, configService: ConfigService, emailService: EmailService);
    provisionCertificate(userId: string): Promise<{
        success: boolean;
        domain: string;
        message: string;
        expiresAt?: Date;
    }>;
    checkAndRenewCertificate(domain: string): Promise<{
        needsRenewal: boolean;
        renewed: boolean;
        expiresAt?: Date;
        message: string;
    }>;
    revokeCertificate(domain: string): Promise<void>;
    private getStorefront;
    private requestCertificate;
    private getCertificateInfo;
    private sleep;
    private simulateDelay;
}
//# sourceMappingURL=ssl-provisioning.service.d.ts.map