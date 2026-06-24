import { Model } from 'mongoose';
import { StorefrontDocument } from '../schemas/storefront.schema';
import { DnsVerificationService } from './dns-verification.service';
import { SslProvisioningService } from './ssl-provisioning.service';
import { EmailService } from '../email/email.service';
import { UserDocument } from '../schemas/user.schema';
export declare class DomainMonitorService {
    private readonly storefrontModel;
    private readonly userModel;
    private readonly dnsVerificationService;
    private readonly sslProvisioningService;
    private readonly emailService;
    private readonly logger;
    constructor(storefrontModel: Model<StorefrontDocument>, userModel: Model<UserDocument>, dnsVerificationService: DnsVerificationService, sslProvisioningService: SslProvisioningService, emailService: EmailService);
    scheduledDnsCheck(): Promise<void>;
    scheduledSslRenewalCheck(): Promise<void>;
    checkAllDomains(): Promise<{
        checked: number;
        valid: number;
        invalid: number;
        errors: string[];
    }>;
    checkAllSslCertificates(): Promise<{
        checked: number;
        renewed: number;
        errors: string[];
    }>;
    private checkDomainHealth;
    private sendInvalidDnsNotification;
}
//# sourceMappingURL=domain-monitor.service.d.ts.map