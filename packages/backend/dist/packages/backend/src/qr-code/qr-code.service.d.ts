export interface QRCodeOptions {
    size?: number;
    errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
    margin?: number;
    color?: {
        dark?: string;
        light?: string;
    };
}
export interface QRCodeResult {
    buffer: Buffer;
    width: number;
    height: number;
    url: string;
    generationTimeMs: number;
}
export interface QRCodeSvgResult {
    svg: string;
    url: string;
    generationTimeMs: number;
}
export declare class QrCodeService {
    private readonly logger;
    static readonly MIN_SIZE = 300;
    static readonly DEFAULT_SIZE = 300;
    static readonly MAX_GENERATION_TIME_MS = 3000;
    generateQRCode(url: string, opts?: QRCodeOptions): Promise<QRCodeResult>;
    generateQRCodeSvg(url: string, opts?: QRCodeOptions): Promise<QRCodeSvgResult>;
    generateBrandedQRCode(url: string, logoBuffer: Buffer, opts?: QRCodeOptions): Promise<QRCodeResult>;
    generateStorefrontQRCode(username: string, baseUrl?: string, opts?: QRCodeOptions): Promise<QRCodeResult>;
    generateProductQRCode(username: string, productId: string, baseUrl?: string, opts?: QRCodeOptions): Promise<QRCodeResult>;
}
//# sourceMappingURL=qr-code.service.d.ts.map