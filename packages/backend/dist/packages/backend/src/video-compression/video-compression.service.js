"use strict";
var VideoCompressionService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.VideoCompressionService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const bull_1 = require("@nestjs/bull");
const child_process_1 = require("child_process");
const util_1 = require("util");
const fs = tslib_1.__importStar(require("fs/promises"));
const path = tslib_1.__importStar(require("path"));
const os = tslib_1.__importStar(require("os"));
const execAsync = (0, util_1.promisify)(child_process_1.exec);
let VideoCompressionService = VideoCompressionService_1 = class VideoCompressionService {
    compressionQueue;
    logger = new common_1.Logger(VideoCompressionService_1.name);
    constructor(compressionQueue) {
        this.compressionQueue = compressionQueue;
    }
    async queueCompression(job) {
        this.logger.log(`Queueing video compression for content ${job.contentId}`);
        const bullJob = await this.compressionQueue.add(job, {
            attempts: 3,
            backoff: {
                type: 'exponential',
                delay: 2000,
            },
        });
        return bullJob.id.toString();
    }
    async compressVideo(inputPath, quality) {
        const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-compression-'));
        const outputPath = path.join(tempDir, 'compressed.mp4');
        const thumbnailPath = path.join(tempDir, 'thumbnail.jpg');
        try {
            this.logger.log(`Compressing video: ${inputPath} with quality: ${quality}`);
            const settings = this.getQualitySettings(quality);
            const ffmpegCmd = [
                'ffmpeg',
                '-i', inputPath,
                '-c:v libx264',
                `-preset ${settings.preset}`,
                `-crf ${settings.crf}`,
                settings.scale ? `-vf scale=-2:${settings.scale}` : '',
                '-c:a aac',
                `-b:a ${settings.audioBitrate}`,
                '-movflags +faststart',
                '-y',
                outputPath,
            ].filter(Boolean).join(' ');
            this.logger.debug(`FFmpeg command: ${ffmpegCmd}`);
            const { stdout, stderr } = await execAsync(ffmpegCmd);
            this.logger.debug(`FFmpeg stdout: ${stdout}`);
            if (stderr) {
                this.logger.debug(`FFmpeg stderr: ${stderr}`);
            }
            await this.generateThumbnail(inputPath, thumbnailPath);
            const metadata = await this.extractMetadata(outputPath);
            const stats = await fs.stat(outputPath);
            if (stats.size === 0) {
                throw new Error('Compressed file is empty');
            }
            this.logger.log(`Video compressed successfully: ${outputPath} (${stats.size} bytes)`);
            return {
                success: true,
                outputPath,
                thumbnailPath,
                metadata,
            };
        }
        catch (error) {
            this.logger.error(`Video compression failed: ${error.message}`, error.stack);
            let detailedError = error.message;
            if (error.stderr) {
                const ffmpegError = this.parseFFmpegError(error.stderr);
                if (ffmpegError) {
                    detailedError = `${error.message} - FFmpeg: ${ffmpegError}`;
                }
            }
            try {
                await fs.rm(tempDir, { recursive: true, force: true });
            }
            catch (cleanupError) {
                this.logger.warn(`Failed to clean up temp directory: ${cleanupError}`);
            }
            return {
                success: false,
                error: detailedError,
            };
        }
    }
    async generateMultiResolutionVariants(inputPath, quality) {
        const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-compression-'));
        const thumbnailPath = path.join(tempDir, 'thumbnail.jpg');
        try {
            this.logger.log(`Generating multi-resolution variants for: ${inputPath} with quality: ${quality}`);
            const originalMetadata = await this.extractMetadata(inputPath);
            const originalHeight = originalMetadata.resolution.height;
            const originalWidth = originalMetadata.resolution.width;
            this.logger.log(`Original resolution: ${originalWidth}x${originalHeight}`);
            const targetResolutions = [
                { name: '1080p', height: 1080 },
                { name: '720p', height: 720 },
                { name: '480p', height: 480 },
            ];
            const resolutionsToGenerate = targetResolutions.filter((res) => res.height <= originalHeight);
            if (resolutionsToGenerate.length === 0) {
                resolutionsToGenerate.push({
                    name: `${originalHeight}p`,
                    height: originalHeight,
                });
            }
            this.logger.log(`Generating ${resolutionsToGenerate.length} variants: ${resolutionsToGenerate.map((r) => r.name).join(', ')}`);
            const settings = this.getQualitySettings(quality);
            const variants = [];
            for (const resolution of resolutionsToGenerate) {
                const variantPath = path.join(tempDir, `${resolution.name}.mp4`);
                const ffmpegCmd = [
                    'ffmpeg',
                    '-i', inputPath,
                    '-c:v libx264',
                    `-preset ${settings.preset}`,
                    `-crf ${settings.crf}`,
                    `-vf scale=-2:${resolution.height}`,
                    '-c:a aac',
                    `-b:a ${settings.audioBitrate}`,
                    '-movflags +faststart',
                    '-y',
                    variantPath,
                ].join(' ');
                this.logger.debug(`FFmpeg command for ${resolution.name}: ${ffmpegCmd}`);
                const { stdout, stderr } = await execAsync(ffmpegCmd);
                this.logger.debug(`FFmpeg stdout: ${stdout}`);
                if (stderr) {
                    this.logger.debug(`FFmpeg stderr: ${stderr}`);
                }
                const variantMetadata = await this.extractMetadata(variantPath);
                const variantStats = await fs.stat(variantPath);
                if (variantStats.size === 0) {
                    throw new Error(`Variant ${resolution.name} file is empty`);
                }
                variants.push({
                    outputPath: variantPath,
                    resolution: resolution.name,
                    width: variantMetadata.resolution.width,
                    height: variantMetadata.resolution.height,
                    size: variantStats.size,
                });
                this.logger.log(`Generated ${resolution.name} variant: ${variantMetadata.resolution.width}x${variantMetadata.resolution.height} (${variantStats.size} bytes)`);
            }
            await this.generateThumbnail(inputPath, thumbnailPath);
            this.logger.log(`Successfully generated ${variants.length} video variants`);
            return {
                success: true,
                variants,
                thumbnailPath,
                metadata: originalMetadata,
            };
        }
        catch (error) {
            this.logger.error(`Multi-resolution variant generation failed: ${error.message}`, error.stack);
            let detailedError = error.message;
            if (error.stderr) {
                const ffmpegError = this.parseFFmpegError(error.stderr);
                if (ffmpegError) {
                    detailedError = `${error.message} - FFmpeg: ${ffmpegError}`;
                }
            }
            try {
                await fs.rm(tempDir, { recursive: true, force: true });
            }
            catch (cleanupError) {
                this.logger.warn(`Failed to clean up temp directory: ${cleanupError}`);
            }
            return {
                success: false,
                error: detailedError,
            };
        }
    }
    async generateThumbnail(inputPath, outputPath) {
        this.logger.log(`Generating thumbnail for: ${inputPath}`);
        const metadata = await this.extractMetadata(inputPath);
        const duration = metadata.duration;
        const timestamp = duration < 2 ? '00:00:00.1' : '00:00:01';
        const ffmpegCmd = [
            'ffmpeg',
            '-i', inputPath,
            `-ss ${timestamp}`,
            '-vframes 1',
            '-vf scale=-2:360',
            '-y',
            outputPath,
        ].join(' ');
        await execAsync(ffmpegCmd);
        this.logger.log(`Thumbnail generated: ${outputPath}`);
    }
    async extractMetadata(videoPath) {
        this.logger.log(`Extracting metadata from: ${videoPath}`);
        const ffprobeCmd = [
            'ffprobe',
            '-v error',
            '-select_streams v:0',
            '-show_entries stream=width,height,codec_name,duration',
            '-show_entries format=size',
            '-of json',
            videoPath,
        ].join(' ');
        const { stdout } = await execAsync(ffprobeCmd);
        const probeData = JSON.parse(stdout);
        const stream = probeData.streams?.[0] || {};
        const format = probeData.format || {};
        const stats = await fs.stat(videoPath);
        return {
            duration: parseFloat(stream.duration || format.duration || 0),
            resolution: {
                width: parseInt(stream.width || 0),
                height: parseInt(stream.height || 0),
            },
            size: stats.size,
            codec: stream.codec_name || 'unknown',
        };
    }
    getQualitySettings(quality) {
        switch (quality) {
            case 'low':
                return {
                    crf: 28,
                    preset: 'medium',
                    scale: 720,
                    audioBitrate: '96k',
                };
            case 'medium':
                return {
                    crf: 25,
                    preset: 'medium',
                    audioBitrate: '128k',
                };
            case 'high':
                return {
                    crf: 22,
                    preset: 'slow',
                    audioBitrate: '128k',
                };
            default:
                return {
                    crf: 25,
                    preset: 'medium',
                    audioBitrate: '128k',
                };
        }
    }
    parseFFmpegError(stderr) {
        if (!stderr)
            return null;
        const errorPatterns = [
            /Error while (opening|decoding|encoding) (.*?):/i,
            /Invalid (.*?) found/i,
            /Could not (.*?):/i,
            /Unsupported (.*?)$/i,
            /(.*?) not found/i,
            /Conversion failed!/i,
            /Error initializing (.*?)$/i,
            /Unknown (.*?)$/i,
        ];
        for (const pattern of errorPatterns) {
            const match = stderr.match(pattern);
            if (match) {
                return match[0].trim();
            }
        }
        const lines = stderr.split('\n').filter(line => line.toLowerCase().includes('error') ||
            line.toLowerCase().includes('failed'));
        if (lines.length > 0) {
            return lines[lines.length - 1].trim();
        }
        return null;
    }
    async cleanupTempFiles(dirPath) {
        try {
            await fs.rm(dirPath, { recursive: true, force: true });
            this.logger.log(`Cleaned up temp directory: ${dirPath}`);
        }
        catch (error) {
            this.logger.warn(`Failed to clean up temp directory ${dirPath}: ${error.message}`);
        }
    }
};
exports.VideoCompressionService = VideoCompressionService;
exports.VideoCompressionService = VideoCompressionService = VideoCompressionService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, bull_1.InjectQueue)('video-compression')),
    tslib_1.__metadata("design:paramtypes", [Object])
], VideoCompressionService);
//# sourceMappingURL=video-compression.service.js.map