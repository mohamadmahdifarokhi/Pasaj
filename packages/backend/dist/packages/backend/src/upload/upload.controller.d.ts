import { UploadService } from './upload.service';
import { InitiateUploadDto, InitiateBatchUploadDto } from './dto';
import { FileUploadSecurityService } from './file-upload-security.service';
export declare class UploadController {
    private readonly uploadService;
    private readonly fileUploadSecurityService;
    constructor(uploadService: UploadService, fileUploadSecurityService: FileUploadSecurityService);
    initiateUpload(req: any, dto: InitiateUploadDto): Promise<{
        sessionId: string;
        chunkSize: number;
        totalChunks: number;
        uploadUrls: string[];
        expiresAt: Date;
    }>;
    getSessionStatus(sessionId: string): Promise<{
        sessionId: string;
        fileName: string;
        fileSize: number;
        mimeType: string;
        contentType: "video" | "image";
        totalChunks: number;
        uploadedChunks: number[];
        status: "failed" | "cancelled" | "pending" | "completed" | "uploading";
        progress: number;
        expiresAt: Date;
        createdAt: Date;
        updatedAt: Date;
    }>;
    resumeUpload(req: any, sessionId: string): Promise<{
        sessionId: string;
        fileName: string;
        fileSize: number;
        mimeType: string;
        contentType: "video" | "image";
        totalChunks: number;
        chunkSize: number;
        uploadedChunks: number[];
        missingChunks: number[];
        status: string;
        progress: number;
        expiresAt: Date;
        canResume: boolean;
        message?: string;
    }>;
    cancelSession(req: any, sessionId: string): Promise<{
        message: string;
        sessionId: string;
    }>;
    uploadChunk(req: any, sessionId: string, chunkIndex: number, file: Express.Multer.File): Promise<{
        sessionId: string;
        chunkIndex: number;
        status: "received" | "stored";
        progress: number;
        uploadedChunks: number;
        totalChunks: number;
    }>;
    completeUpload(req: any, sessionId: string): Promise<{
        contentId: string;
        status: "processing" | "ready" | "failed";
        fileHash: string;
        cdnUrl: string;
        message: string;
    }>;
    initiateBatchUpload(req: any, dto: InitiateBatchUploadDto): Promise<{
        batchId: string;
        totalFiles: number;
        sessions: Array<{
            sessionId: string;
            fileName: string;
            chunkSize: number;
            totalChunks: number;
            uploadUrls: string[];
            expiresAt: Date;
        }>;
        expiresAt: Date;
    }>;
    getBatchUploadStatus(req: any, batchId: string): Promise<{
        batchId: string;
        totalFiles: number;
        status: string;
        progress: {
            total: number;
            completed: number;
            failed: number;
            uploading: number;
            pending: number;
            percentage: number;
        };
        sessions: Array<{
            sessionId: string;
            fileName: string;
            status: string;
            progress: number;
            uploadedChunks: number;
            totalChunks: number;
        }>;
        failedFiles: string[];
        expiresAt: Date;
    }>;
    cancelBatchUpload(req: any, batchId: string): Promise<{
        message: string;
        batchId: string;
    }>;
}
//# sourceMappingURL=upload.controller.d.ts.map