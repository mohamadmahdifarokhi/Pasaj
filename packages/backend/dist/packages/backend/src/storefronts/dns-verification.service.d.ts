import { Model } from 'mongoose';
import { StorefrontDocument } from '../schemas/storefront.schema';
export interface DnsVerificationResult {
    domain: string;
    verified: boolean;
    apexVerified: boolean;
    wwwVerified: boolean;
    details: string;
}
export declare class DnsVerificationService {
    private storefrontModel;
    private readonly logger;
    constructor(storefrontModel: Model<StorefrontDocument>);
    verifyDomain(userId: string): Promise<DnsVerificationResult>;
    verifyCnameRecord(hostname: string): Promise<boolean>;
    verifyARecord(hostname: string): Promise<boolean>;
    isApexDomain(domain: string): boolean;
    private buildVerificationDetails;
}
//# sourceMappingURL=dns-verification.service.d.ts.map