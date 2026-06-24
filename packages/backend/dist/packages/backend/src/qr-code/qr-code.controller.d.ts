import { Response } from 'express';
import { QrCodeService } from './qr-code.service';
export declare class QrCodeController {
    private readonly qrCodeService;
    constructor(qrCodeService: QrCodeService);
    generateQRCode(url: string, size: string, res: Response): Promise<void>;
    generateSvgQRCode(url: string, res: Response): Promise<void>;
    generateBrandedQRCode(body: {
        url: string;
        logoBase64: string;
        size?: number;
    }, res: Response): Promise<void>;
    generateStorefrontQRCode(username: string, size: string, res: Response): Promise<void>;
    generateProductQRCode(username: string, productId: string, size: string, res: Response): Promise<void>;
}
//# sourceMappingURL=qr-code.controller.d.ts.map