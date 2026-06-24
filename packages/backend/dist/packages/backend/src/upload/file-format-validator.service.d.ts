export declare class FileFormatValidatorService {
    private readonly logger;
    private readonly ALLOWED_FORMATS;
    validateFileFormat(fileName: string, mimeType: string, fileHeader?: Buffer): {
        valid: boolean;
        error?: string;
    };
    private isAllowedMimeType;
    private validateExtension;
    private validateFileHeader;
    private matchesMagicNumber;
    private getFileExtension;
    getAllowedMimeTypes(): string[];
    getAllowedExtensions(mimeType: string): string[];
    validateOrThrow(fileName: string, mimeType: string, fileHeader?: Buffer): void;
}
//# sourceMappingURL=file-format-validator.service.d.ts.map