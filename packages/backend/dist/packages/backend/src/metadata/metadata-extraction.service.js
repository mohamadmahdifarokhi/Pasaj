"use strict";
var MetadataExtractionService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.MetadataExtractionService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const child_process_1 = require("child_process");
const util_1 = require("util");
const fs = tslib_1.__importStar(require("fs/promises"));
const path = tslib_1.__importStar(require("path"));
const execAsync = (0, util_1.promisify)(child_process_1.exec);
let MetadataExtractionService = MetadataExtractionService_1 = class MetadataExtractionService {
    logger = new common_1.Logger(MetadataExtractionService_1.name);
    async extractVideoMetadata(filePath) {
        this.logger.log(`Extracting video metadata from: ${filePath}`);
        try {
            await fs.access(filePath);
            const videoProbeCmd = [
                'ffprobe',
                '-v error',
                '-select_streams v:0',
                '-show_entries',
                'stream=width,height,codec_name,duration,bit_rate,r_frame_rate',
                '-of json',
                `"${filePath}"`,
            ].join(' ');
            const audioProbeCmd = [
                'ffprobe',
                '-v error',
                '-select_streams a:0',
                '-show_entries',
                'stream=codec_name,bit_rate',
                '-of json',
                `"${filePath}"`,
            ].join(' ');
            const formatProbeCmd = [
                'ffprobe',
                '-v error',
                '-show_entries',
                'format=format_name,size,duration,bit_rate',
                '-of json',
                `"${filePath}"`,
            ].join(' ');
            const [videoResult, audioResult, formatResult] = await Promise.all([
                execAsync(videoProbeCmd),
                execAsync(audioProbeCmd).catch(() => ({ stdout: '{"streams":[]}' })),
                execAsync(formatProbeCmd),
            ]);
            const videoData = JSON.parse(videoResult.stdout);
            const audioData = JSON.parse(audioResult.stdout);
            const formatData = JSON.parse(formatResult.stdout);
            const videoStream = videoData.streams?.[0] || {};
            const audioStream = audioData.streams?.[0] || {};
            const format = formatData.format || {};
            const stats = await fs.stat(filePath);
            let frameRate;
            if (videoStream.r_frame_rate) {
                const [num, den] = videoStream.r_frame_rate.split('/').map(Number);
                if (den && den !== 0) {
                    frameRate = num / den;
                }
            }
            const metadata = {
                duration: parseFloat(videoStream.duration || format.duration || 0),
                resolution: {
                    width: parseInt(videoStream.width || 0),
                    height: parseInt(videoStream.height || 0),
                },
                size: stats.size,
                format: format.format_name || 'unknown',
                codec: videoStream.codec_name || 'unknown',
                bitrate: parseInt(videoStream.bit_rate || format.bit_rate || 0) || undefined,
                frameRate: frameRate,
                audioCodec: audioStream.codec_name || undefined,
                audioBitrate: parseInt(audioStream.bit_rate || 0) || undefined,
            };
            this.logger.log(`Video metadata extracted: ${metadata.resolution.width}x${metadata.resolution.height}, ` +
                `${metadata.duration.toFixed(2)}s, ${metadata.codec}, ${this.formatBytes(metadata.size)}`);
            return metadata;
        }
        catch (error) {
            this.logger.error(`Failed to extract video metadata: ${error.message}`, error.stack);
            throw new Error(`Video metadata extraction failed: ${error.message}`);
        }
    }
    async extractImageMetadata(filePath) {
        this.logger.log(`Extracting image metadata from: ${filePath}`);
        try {
            await fs.access(filePath);
            const ffprobeCmd = [
                'ffprobe',
                '-v error',
                '-select_streams v:0',
                '-show_entries',
                'stream=width,height,codec_name,pix_fmt',
                '-of json',
                `"${filePath}"`,
            ].join(' ');
            const { stdout } = await execAsync(ffprobeCmd);
            const probeData = JSON.parse(stdout);
            const stream = probeData.streams?.[0] || {};
            const stats = await fs.stat(filePath);
            const ext = path.extname(filePath).toLowerCase().replace('.', '');
            const formatMap = {
                jpg: 'jpeg',
                jpeg: 'jpeg',
                png: 'png',
                gif: 'gif',
                webp: 'webp',
                bmp: 'bmp',
                tiff: 'tiff',
                tif: 'tiff',
            };
            const format = formatMap[ext] || stream.codec_name || 'unknown';
            const pixelFormat = stream.pix_fmt || '';
            const hasAlpha = pixelFormat.includes('a') || format === 'png';
            const metadata = {
                resolution: {
                    width: parseInt(stream.width || 0),
                    height: parseInt(stream.height || 0),
                },
                size: stats.size,
                format,
                colorSpace: pixelFormat || undefined,
                hasAlpha,
            };
            this.logger.log(`Image metadata extracted: ${metadata.resolution.width}x${metadata.resolution.height}, ` +
                `${format}, ${this.formatBytes(metadata.size)}`);
            return metadata;
        }
        catch (error) {
            this.logger.error(`Failed to extract image metadata: ${error.message}`, error.stack);
            throw new Error(`Image metadata extraction failed: ${error.message}`);
        }
    }
    async extractMetadata(filePath, type) {
        if (type === 'video') {
            return this.extractVideoMetadata(filePath);
        }
        else if (type === 'image') {
            return this.extractImageMetadata(filePath);
        }
        const ext = path.extname(filePath).toLowerCase();
        const videoExtensions = ['.mp4', '.mov', '.avi', '.mkv', '.webm', '.flv', '.wmv', '.m4v'];
        const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.tiff', '.tif'];
        if (videoExtensions.includes(ext)) {
            return this.extractVideoMetadata(filePath);
        }
        else if (imageExtensions.includes(ext)) {
            return this.extractImageMetadata(filePath);
        }
        else {
            throw new Error(`Unsupported file type: ${ext}`);
        }
    }
    async isFFprobeAvailable() {
        try {
            await execAsync('ffprobe -version');
            return true;
        }
        catch {
            return false;
        }
    }
    formatBytes(bytes) {
        if (bytes === 0)
            return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
    }
};
exports.MetadataExtractionService = MetadataExtractionService;
exports.MetadataExtractionService = MetadataExtractionService = MetadataExtractionService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)()
], MetadataExtractionService);
//# sourceMappingURL=metadata-extraction.service.js.map