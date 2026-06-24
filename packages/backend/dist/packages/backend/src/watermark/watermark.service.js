"use strict";
var WatermarkService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WatermarkService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const child_process_1 = require("child_process");
const util_1 = require("util");
const fs = tslib_1.__importStar(require("fs/promises"));
const path = tslib_1.__importStar(require("path"));
const user_schema_1 = require("../schemas/user.schema");
const execAsync = (0, util_1.promisify)(child_process_1.exec);
let WatermarkService = WatermarkService_1 = class WatermarkService {
    userModel;
    logger = new common_1.Logger(WatermarkService_1.name);
    watermarkPath;
    constructor(userModel) {
        this.userModel = userModel;
        this.watermarkPath = path.join(__dirname, '../../assets/watermark.png');
    }
    async shouldApplyWatermark(userId) {
        try {
            const user = await this.userModel.findById(userId).exec();
            if (!user) {
                this.logger.warn(`User ${userId} not found, defaulting to watermark application`);
                return true;
            }
            const isFree = user.subscription.plan === 'free';
            this.logger.log(`User ${userId} subscription tier: ${user.subscription.plan}, apply watermark: ${isFree}`);
            return isFree;
        }
        catch (error) {
            this.logger.error(`Error checking subscription tier for user ${userId}: ${error.message}`);
            return true;
        }
    }
    async applyWatermarkToVideo(inputPath, outputPath, options = {}) {
        const { position = 'bottom-right', padding = 20, opacity = 0.7, } = options;
        try {
            this.logger.log(`Applying watermark to video: ${inputPath}`);
            await this.ensureWatermarkExists();
            const overlayPosition = this.getOverlayPosition(position, padding);
            const ffmpegCmd = [
                'ffmpeg',
                '-i', inputPath,
                '-i', this.watermarkPath,
                '-filter_complex',
                `"[1:v]format=rgba,colorchannelmixer=aa=${opacity}[watermark];[0:v][watermark]overlay=${overlayPosition}"`,
                '-codec:a copy',
                '-y',
                outputPath,
            ].join(' ');
            this.logger.debug(`FFmpeg watermark command: ${ffmpegCmd}`);
            const { stdout, stderr } = await execAsync(ffmpegCmd);
            this.logger.debug(`FFmpeg stdout: ${stdout}`);
            if (stderr) {
                this.logger.debug(`FFmpeg stderr: ${stderr}`);
            }
            const stats = await fs.stat(outputPath);
            if (stats.size === 0) {
                throw new Error('Watermarked video file is empty');
            }
            this.logger.log(`Watermark applied successfully: ${outputPath} (${stats.size} bytes)`);
        }
        catch (error) {
            this.logger.error(`Failed to apply watermark to video: ${error.message}`, error.stack);
            throw error;
        }
    }
    async applyWatermarkToImage(inputPath, outputPath, options = {}) {
        const { position = 'bottom-right', padding = 20, opacity = 0.7, } = options;
        try {
            this.logger.log(`Applying watermark to image: ${inputPath}`);
            await this.ensureWatermarkExists();
            const overlayPosition = this.getOverlayPosition(position, padding);
            const ffmpegCmd = [
                'ffmpeg',
                '-i', inputPath,
                '-i', this.watermarkPath,
                '-filter_complex',
                `"[1:v]format=rgba,colorchannelmixer=aa=${opacity}[watermark];[0:v][watermark]overlay=${overlayPosition}"`,
                '-frames:v 1',
                '-y',
                outputPath,
            ].join(' ');
            this.logger.debug(`FFmpeg watermark command: ${ffmpegCmd}`);
            const { stdout, stderr } = await execAsync(ffmpegCmd);
            this.logger.debug(`FFmpeg stdout: ${stdout}`);
            if (stderr) {
                this.logger.debug(`FFmpeg stderr: ${stderr}`);
            }
            const stats = await fs.stat(outputPath);
            if (stats.size === 0) {
                throw new Error('Watermarked image file is empty');
            }
            this.logger.log(`Watermark applied successfully: ${outputPath} (${stats.size} bytes)`);
        }
        catch (error) {
            this.logger.error(`Failed to apply watermark to image: ${error.message}`, error.stack);
            throw error;
        }
    }
    async applyWatermarkToVariants(variants, userId) {
        const shouldWatermark = await this.shouldApplyWatermark(userId);
        if (!shouldWatermark) {
            this.logger.log(`User ${userId} is not on Free tier, skipping watermark`);
            return variants;
        }
        this.logger.log(`Applying watermark to ${variants.length} video variants for user ${userId}`);
        const watermarkedVariants = [];
        for (const variant of variants) {
            const tempDir = path.dirname(variant.path);
            const watermarkedPath = path.join(tempDir, `watermarked_${path.basename(variant.path)}`);
            try {
                await this.applyWatermarkToVideo(variant.path, watermarkedPath);
                await fs.unlink(variant.path);
                await fs.rename(watermarkedPath, variant.path);
                watermarkedVariants.push(variant);
                this.logger.log(`Watermarked ${variant.resolution} variant: ${variant.path}`);
            }
            catch (error) {
                this.logger.error(`Failed to watermark ${variant.resolution} variant: ${error.message}`, error.stack);
                watermarkedVariants.push(variant);
            }
        }
        return watermarkedVariants;
    }
    getOverlayPosition(position, padding) {
        switch (position) {
            case 'bottom-right':
                return `W-w-${padding}:H-h-${padding}`;
            case 'bottom-left':
                return `${padding}:H-h-${padding}`;
            case 'top-right':
                return `W-w-${padding}:${padding}`;
            case 'top-left':
                return `${padding}:${padding}`;
            default:
                return `W-w-${padding}:H-h-${padding}`;
        }
    }
    async ensureWatermarkExists() {
        try {
            await fs.access(this.watermarkPath);
            this.logger.debug(`Watermark file exists: ${this.watermarkPath}`);
        }
        catch (error) {
            this.logger.warn(`Watermark file not found, creating default watermark: ${this.watermarkPath}`);
            await this.createDefaultWatermark();
        }
    }
    async createDefaultWatermark() {
        try {
            const assetsDir = path.dirname(this.watermarkPath);
            await fs.mkdir(assetsDir, { recursive: true });
            const ffmpegCmd = [
                'ffmpeg',
                '-f lavfi',
                '-i color=c=black@0.5:s=200x60:d=1',
                '-vf',
                '"drawtext=text=\'Pasaj Free\':fontcolor=white:fontsize=24:x=(w-text_w)/2:y=(h-text_h)/2"',
                '-frames:v 1',
                '-y',
                this.watermarkPath,
            ].join(' ');
            this.logger.debug(`Creating watermark with command: ${ffmpegCmd}`);
            await execAsync(ffmpegCmd);
            this.logger.log(`Default watermark created: ${this.watermarkPath}`);
        }
        catch (error) {
            this.logger.error(`Failed to create default watermark: ${error.message}`, error.stack);
            throw new Error(`Could not create watermark image: ${error.message}`);
        }
    }
    getWatermarkPath() {
        return this.watermarkPath;
    }
};
exports.WatermarkService = WatermarkService;
exports.WatermarkService = WatermarkService = WatermarkService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model])
], WatermarkService);
//# sourceMappingURL=watermark.service.js.map