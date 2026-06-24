import { ConfigService } from '@nestjs/config';
import { ServerCommunicationService } from './server-communication.service';
export declare class ForeignServerHealthController {
    private readonly configService;
    private readonly serverCommunicationService;
    constructor(configService: ConfigService, serverCommunicationService: ServerCommunicationService);
    getHealth(): {
        status: string;
        server: string;
        role: string;
        region: string;
        timestamp: string;
        version: string;
    };
    getDetailedHealth(): Promise<{
        status: string;
        server: string;
        role: string;
        region: string;
        timestamp: string;
        connections: {
            iranServer: {
                healthy: boolean;
                responseTimeMs?: number;
                error?: string;
            };
            bunnyNet: {
                configured: boolean;
            };
        };
        config: {
            iranServerUrl: string;
            bunnyNetRegion: string;
            bunnyNetStorageZone: string;
        };
    }>;
    private maskUrl;
}
//# sourceMappingURL=foreign-server-health.controller.d.ts.map