"use strict";
var ImageOptimizationService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImageOptimizationService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const child_process_1 = require("child_process");
const util_1 = require("util");
const fs = tslib_1.__importStar(require("fs/promises"));
const path = tslib_1.__importStar(require("path"));
const os = tslib_1.__importStar(require("os"));
const execAsync = (0, util_1.promisify)(child_process_1.exec);
let ImageOptimizationService = ImageOptimizationService_1 = class ImageOptimizationService {
    logger = new common_1.Logger(ImageOptimizationService_1.name);
    async optimizeImage(inputPath, options = {}) {
        const { convertToWebP = true, generateResponsiveSizes = true, optimizeJpegPng = true, quality = 85, } = options;
        const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'image-optimization-'));
        try {
            this.logger.log(`Optimizing image: ${inputPath}`);
            const originalMetadata = await this.extractImageMetadata(inputPath);
            const originalStats = await fs.stat(inputPath);
            const originalSize = originalStats.size;
            this.logger.log(`Original image: ${originalMetadata.resolution.width}x${originalMetadata.resolution.height}, ` +
                `${originalMetadata.format}, ${originalSize} bytes`);
            const result = {
                success: true,
                originalPath: inputPath,
                metadata: {
                    originalSize,
                    optimizedSize: 0,
                    reductionPercent: 0,
                    resolution: originalMetadata.resolution,
                    format: originalMetadata.format,
                },
            };
            if (convertToWebP) {
                const webpPath = path.join(tempDir, 'optimized.webp');
                await this.convertToWebP(inputPath, webpPath, quality);
                const webpStats = await fs.stat(webpPath);
                result.webpPath = webpPath;
                this.logger.log(`WebP conversion complete: ${webpStats.size} bytes`);
            }
            if (generateResponsiveSizes) {
                result.responsiveSizes = await this.generateResponsiveSizes(inputPath, tempDir, quality, convertToWebP);
                this.logger.log(`Generated ${result.responsiveSizes.length} responsive sizes`);
            }
            if (optimizeJpegPng) {
                const ext = path.extname(inputPath).toLowerCase();
                const optimizedPath = path.join(tempDir, `optimized${ext}`);
                if (ext === '.jpg' || ext === '.jpeg') {
                    await this.optimizeJpeg(inputPath, optimizedPath, quality);
                }
                else if (ext === '.png') {
                    await this.optimizePng(inputPath, optimizedPath);
                }
                const optimizedStats = await fs.stat(optimizedPath);
                result.optimizedPath = optimizedPath;
                if (result.metadata) {
                    result.metadata.optimizedSize = optimizedStats.size;
                    result.metadata.reductionPercent =
                        ((originalSize - optimizedStats.size) / originalSize) * 100;
                }
                this.logger.log(`Optimization complete: ${optimizedStats.size} bytes ` +
                    `(${result.metadata?.reductionPercent.toFixed(1)}% reduction)`);
            }
            return result;
        }
        catch (error) {
            this.logger.error(`Image optimization failed: ${error.message}`, error.stack);
            try {
                await fs.rm(tempDir, { recursive: true, force: true });
            }
            catch (cleanupError) {
                this.logger.warn(`Failed to clean up temp directory: ${cleanupError}`);
            }
            return {
                success: false,
                error: error.message,
            };
        }
    }
    async convertToWebP(inputPath, outputPath, quality = 85) {
        this.logger.log(`Converting to WebP: ${inputPath} (quality: ${quality})`);
        const ffmpegCmd = [
            'ffmpeg',
            '-i', inputPath,
            '-c:v libwebp',
            `-q:v ${quality}`,
            '-y',
            outputPath,
        ].join(' ');
        this.logger.debug(`FFmpeg command: ${ffmpegCmd}`);
        const { stdout, stderr } = await execAsync(ffmpegCmd);
        this.logger.debug(`FFmpeg stdout: ${stdout}`);
        if (stderr) {
            this.logger.debug(`FFmpeg stderr: ${stderr}`);
        }
        const stats = await fs.stat(outputPath);
        if (stats.size === 0) {
            throw new Error('WebP conversion produced empty file');
        }
        this.logger.log(`WebP conversion complete: ${outputPath} (${stats.size} bytes)`);
    }
    async generateResponsiveSizes(inputPath, outputDir, quality = 85, useWebP = true) {
        this.logger.log(`Generating responsive sizes for: ${inputPath}`);
        const metadata = await this.extractImageMetadata(inputPath);
        const originalWidth = metadata.resolution.width;
        const targetSizes = [
            { name: 'thumbnail', width: 150 },
            { name: 'small', width: 480 },
            { name: 'medium', width: 768 },
            { name: 'large', width: 1200 },
        ];
        const sizesToGenerate = targetSizes.filter((size) => size.width <= originalWidth);
        if (sizesToGenerate.length === 0) {
            sizesToGenerate.push({
                name: 'original',
                width: originalWidth,
            });
        }
        this.logger.log(`Generating ${sizesToGenerate.length} sizes: ${sizesToGenerate.map((s) => s.name).join(', ')}`);
        const responsiveSizes = [];
        for (const size of sizesToGenerate) {
            const format = useWebP ? 'webp' : path.extname(inputPath).substring(1);
            const sizePath = path.join(outputDir, `${size.name}.${format}`);
            const ffmpegCmd = [
                'ffmpeg',
                '-i', inputPath,
                '-vf', `scale=${size.width}:-2`,
                useWebP ? '-c:v libwebp' : '',
                useWebP ? `-q:v ${quality}` : `-q:v ${Math.round(quality / 10)}`,
                '-y',
                sizePath,
            ].filter(Boolean).join(' ');
            this.logger.debug(`FFmpeg command for ${size.name}: ${ffmpegCmd}`);
            const { stdout, stderr } = await execAsync(ffmpegCmd);
            this.logger.debug(`FFmpeg stdout: ${stdout}`);
            if (stderr) {
                this.logger.debug(`FFmpeg stderr: ${stderr}`);
            }
            const sizeMetadata = await this.extractImageMetadata(sizePath);
            const sizeStats = await fs.stat(sizePath);
            if (sizeStats.size === 0) {
                throw new Error(`Responsive size ${size.name} file is empty`);
            }
            responsiveSizes.push({
                name: size.name,
                width: sizeMetadata.resolution.width,
                outputPath: sizePath,
                size: sizeStats.size,
                format,
            });
            this.logger.log(`Generated ${size.name} size: ${sizeMetadata.resolution.width}x${sizeMetadata.resolution.height} ` +
                `(${sizeStats.size} bytes)`);
        }
        return responsiveSizes;
    }
    async optimizeJpeg(inputPath, outputPath, quality = 85) {
        this.logger.log(`Optimizing JPEG: ${inputPath} (quality: ${quality})`);
        const ffmpegQuality = Math.round(2 + ((100 - quality) / 100) * 29);
        const ffmpegCmd = [
            'ffmpeg',
            '-i', inputPath,
            '-q:v', ffmpegQuality.toString(),
            '-y',
            outputPath,
        ].join(' ');
        this.logger.debug(`FFmpeg command: ${ffmpegCmd}`);
        const { stdout, stderr } = await execAsync(ffmpegCmd);
        this.logger.debug(`FFmpeg stdout: ${stdout}`);
        if (stderr) {
            this.logger.debug(`FFmpeg stderr: ${stderr}`);
        }
        const stats = await fs.stat(outputPath);
        if (stats.size === 0) {
            throw new Error('JPEG optimization produced empty file');
        }
        this.logger.log(`JPEG optimization complete: ${outputPath} (${stats.size} bytes)`);
    }
    async optimizePng(inputPath, outputPath) {
        this.logger.log(`Optimizing PNG: ${inputPath}`);
        const ffmpegCmd = [
            'ffmpeg',
            '-i', inputPath,
            '-compression_level 9',
            '-y',
            outputPath,
        ].join(' ');
        this.logger.debug(`FFmpeg command: ${ffmpegCmd}`);
        const { stdout, stderr } = await execAsync(ffmpegCmd);
        this.logger.debug(`FFmpeg stdout: ${stdout}`);
        if (stderr) {
            this.logger.debug(`FFmpeg stderr: ${stderr}`);
        }
        const stats = await fs.stat(outputPath);
        if (stats.size === 0) {
            throw new Error('PNG optimization produced empty file');
        }
        this.logger.log(`PNG optimization complete: ${outputPath} (${stats.size} bytes)`);
    }
    async extractImageMetadata(imagePath) {
        this.logger.log(`Extracting metadata from: ${imagePath}`);
        const ffprobeCmd = [
            'ffprobe',
            '-v error',
            '-select_streams v:0',
            '-show_entries stream=width,height,codec_name',
            '-show_entries format=format_name,size',
            '-of json',
            imagePath,
        ].join(' ');
        const { stdout } = await execAsync(ffprobeCmd);
        const probeData = JSON.parse(stdout);
        const stream = probeData.streams?.[0] || {};
        const format = probeData.format || {};
        const stats = await fs.stat(imagePath);
        return {
            resolution: {
                width: parseInt(stream.width || 0),
                height: parseInt(stream.height || 0),
            },
            format: stream.codec_name || format.format_name || 'unknown',
            size: stats.size,
        };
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
exports.ImageOptimizationService = ImageOptimizationService;
exports.ImageOptimizationService = ImageOptimizationService = ImageOptimizationService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)()
], ImageOptimizationService);
//# sourceMappingURL=image-optimization.service.js.map