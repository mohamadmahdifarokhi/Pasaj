import { Model } from 'mongoose';
import { Storefront, StorefrontDocument } from '../schemas/storefront.schema';
import { UserDocument } from '../schemas/user.schema';
import { SubscriptionService } from '../subscription/subscription.service';
export declare class StorefrontsService {
    private storefrontModel;
    private userModel;
    private readonly subscriptionService;
    private readonly logger;
    constructor(storefrontModel: Model<StorefrontDocument>, userModel: Model<UserDocument>, subscriptionService: SubscriptionService);
    createDefaultStorefront(userId: string, username: string, displayName: string): Promise<StorefrontDocument>;
    ensureStorefront(userId: string): Promise<StorefrontDocument>;
    getStorefrontByUserId(userId: string): Promise<StorefrontDocument>;
    getStorefrontBySlug(slug: string): Promise<StorefrontDocument>;
    updateTheme(userId: string, themeUpdate: Partial<Storefront['theme']>): Promise<StorefrontDocument>;
    updateBranding(userId: string, brandingUpdate: Partial<Storefront['branding']>): Promise<StorefrontDocument>;
    updateSEO(userId: string, seoUpdate: Partial<Storefront['seo']>): Promise<StorefrontDocument>;
    updateSettings(userId: string, settingsUpdate: Partial<Storefront['settings']>): Promise<StorefrontDocument>;
    updateSocialLinks(userId: string, socialLinksUpdate: Partial<Storefront['socialLinks']>): Promise<StorefrontDocument>;
    incrementViews(slug: string): Promise<void>;
    setCustomDomain(userId: string, domain: string): Promise<StorefrontDocument>;
    getDnsInstructions(userId: string): Promise<{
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
    resolveCustomDomain(domain: string): Promise<{
        slug: string;
    } | null>;
    removeCustomDomain(userId: string): Promise<StorefrontDocument>;
}
//# sourceMappingURL=storefronts.service.d.ts.map