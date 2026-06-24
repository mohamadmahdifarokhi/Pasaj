import { ConfigService } from '@nestjs/config';
export declare class ZarinpalService {
    private readonly config;
    private readonly logger;
    constructor(config: ConfigService);
    get merchantId(): string;
    get isSandbox(): boolean;
    private get baseUrl();
    private get gatewayBase();
    requestPayment(amount: number, description: string, callbackUrl: string, email?: string, mobile?: string): Promise<{
        authority: string;
        gatewayUrl: string;
    }>;
    verifyPayment(authority: string, amount: number): Promise<{
        refId: number;
        cardPan: string;
    }>;
}
//# sourceMappingURL=zarinpal.service.d.ts.map