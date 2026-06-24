import { StorefrontsService } from './storefronts.service';
import { BrandingAssetService, BrandingAssetType } from './branding-asset.service';
import { DnsVerificationService } from './dns-verification.service';
import { SslProvisioningService } from './ssl-provisioning.service';
import { UpdateThemeDto } from './dto/update-theme.dto';
import { UpdateBrandingDto } from './dto/update-branding.dto';
import { UpdateSEODto } from './dto/update-seo.dto';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { UpdateSocialLinksDto } from './dto/update-social-links.dto';
import { SetCustomDomainDto } from './dto/set-custom-domain.dto';
export declare class StorefrontsController {
    private readonly storefrontsService;
    private readonly brandingAssetService;
    private readonly dnsVerificationService;
    private readonly sslProvisioningService;
    constructor(storefrontsService: StorefrontsService, brandingAssetService: BrandingAssetService, dnsVerificationService: DnsVerificationService, sslProvisioningService: SslProvisioningService);
    getMyStorefront(req: any): Promise<import("../schemas").StorefrontDocument>;
    getStorefrontBySlug(slug: string): Promise<import("../schemas").StorefrontDocument>;
    updateTheme(req: any, updateThemeDto: UpdateThemeDto): Promise<import("../schemas").StorefrontDocument>;
    updateBranding(req: any, updateBrandingDto: UpdateBrandingDto): Promise<import("../schemas").StorefrontDocument>;
    uploadBrandingImage(req: any, file: Express.Multer.File, type: string): Promise<{
        message: string;
        type: BrandingAssetType;
        field: "logo" | "coverImage" | "favicon";
        url: string;
        width: number;
        height: number;
        size: number;
    }>;
    updateSEO(req: any, updateSEODto: UpdateSEODto): Promise<import("../schemas").StorefrontDocument>;
    updateSettings(req: any, updateSettingsDto: UpdateSettingsDto): Promise<import("../schemas").StorefrontDocument>;
    updateSocialLinks(req: any, updateSocialLinksDto: UpdateSocialLinksDto): Promise<import("../schemas").StorefrontDocument>;
    setCustomDomain(req: any, setCustomDomainDto: SetCustomDomainDto): Promise<import("../schemas").StorefrontDocument>;
    getDnsInstructions(req: any): Promise<{
        domain: string;
        verified: boolean;
        sslEnabled: boolean;
        records: {
            type: string;
            name: string;
            value: string;
            purpose: string;
        }[];
        instructions: string;
    }>;
    verifyCustomDomain(req: any): Promise<import("./dns-verification.service").DnsVerificationResult>;
    removeCustomDomain(req: any): Promise<import("../schemas").StorefrontDocument>;
    provisionSsl(req: any): Promise<{
        success: boolean;
        domain: string;
        message: string;
        expiresAt?: Date;
    }>;
    resolveCustomDomain(domain: string): Promise<{
        slug: string;
    }>;
}
//# sourceMappingURL=storefronts.controller.d.ts.map