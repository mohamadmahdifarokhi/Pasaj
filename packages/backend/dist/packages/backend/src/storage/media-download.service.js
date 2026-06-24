"use strict";
var MediaDownloadService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.MediaDownloadService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const config_1 = require("@nestjs/config");
const fs = tslib_1.__importStar(require("fs"));
const path = tslib_1.__importStar(require("path"));
const crypto = tslib_1.__importStar(require("crypto"));
const axios_1 = tslib_1.__importDefault(require("axios"));
const content_schema_1 = require("../schemas/content.schema");
let MediaDownloadService = MediaDownloadService_1 = class MediaDownloadService {
    contentModel;
    config;
    logger = new common_1.Logger(MediaDownloadService_1.name);
    uploadDir;
    constructor(contentModel, config) {
        this.contentModel = contentModel;
        this.config = config;
        this.uploadDir = this.config.get('UPLOAD_DIR') || '/app/uploads';
        if (!fs.existsSync(this.uploadDir)) {
            fs.mkdirSync(this.uploadDir, { recursive: true });
        }
    }
    async downloadAllForUser(userId) {
        this.logger.log(`Starting media download for user ${userId}`);
        const col = this.contentModel.collection;
        const docs = await col.find({
            userId: new mongoose_2.Types.ObjectId(userId),
            status: 'ready',
        }).toArray();
        let processed = 0, downloaded = 0, failed = 0, skipped = 0;
        for (const doc of docs) {
            processed++;
            const thumbnail = doc.media?.thumbnail || '';
            const original = doc.media?.original?.url || doc.media?.original?.cdnUrl || '';
            if (thumbnail.startsWith('/api/uploads/') || thumbnail.startsWith('http://localhost')) {
                if (!thumbnail.includes('media-proxy')) {
                    skipped++;
                    continue;
                }
            }
            try {
                const realThumbUrl = this.extractRealUrl(thumbnail);
                const realOrigUrl = this.extractRealUrl(original);
                const realVideoUrl = this.extractRealUrl(doc.sourceMetadata?.videoUrl || '');
                let localThumb = '';
                if (realThumbUrl) {
                    localThumb = await this.downloadFile(realThumbUrl, userId, doc._id.toString(), 'thumb');
                }
                let localOrig = localThumb;
                if (realOrigUrl && realOrigUrl !== realThumbUrl) {
                    localOrig = await this.downloadFile(realOrigUrl, userId, doc._id.toString(), 'orig', doc.type === 'video' ? 'mp4' : undefined);
                }
                let localVideo = '';
                if (realVideoUrl && realVideoUrl !== realOrigUrl && realVideoUrl !== realThumbUrl) {
                    localVideo = await this.downloadFile(realVideoUrl, userId, doc._id.toString(), 'video', 'mp4');
                }
                else if (realVideoUrl && realVideoUrl === realOrigUrl) {
                    localVideo = localOrig;
                }
                if (localThumb || localOrig || localVideo) {
                    const update = { updatedAt: new Date() };
                    if (localThumb)
                        update['media.thumbnail'] = localThumb;
                    if (localOrig) {
                        update['media.original.url'] = localOrig;
                        update['media.original.cdnUrl'] = localOrig;
                    }
                    if (localVideo) {
                        update['sourceMetadata.videoUrl'] = localVideo;
                        if (doc.type === 'video') {
                            update['media.original.url'] = localVideo;
                            update['media.original.cdnUrl'] = localVideo;
                        }
                    }
                    await col.updateOne({ _id: doc._id }, { $set: update });
                    downloaded++;
                    this.logger.debug(`Downloaded media for content ${doc._id}`);
                }
                else {
                    failed++;
                }
            }
            catch (err) {
                this.logger.warn(`Failed to download media for ${doc._id}: ${err.message}`);
                failed++;
            }
        }
        this.logger.log(`Media download complete for user ${userId}: ${downloaded} downloaded, ${skipped} skipped, ${failed} failed`);
        return { processed, downloaded, failed, skipped };
    }
    async downloadFile(url, userId, contentId, suffix, forceExt) {
        if (!url || url === 'undefined')
            return '';
        const userDir = path.join(this.uploadDir, userId);
        if (!fs.existsSync(userDir)) {
            fs.mkdirSync(userDir, { recursive: true });
        }
        const hash = crypto.createHash('md5').update(url).digest('hex').slice(0, 12);
        const ext = forceExt || this.getExtension(url);
        const filename = `${contentId.slice(-8)}_${suffix}_${hash}.${ext}`;
        const filepath = path.join(userDir, filename);
        if (fs.existsSync(filepath) && fs.statSync(filepath).size > 0) {
            return `/api/uploads/${userId}/${filename}`;
        }
        const response = await axios_1.default.get(url, {
            responseType: 'arraybuffer',
            timeout: 30000,
            headers: {
                'Referer': 'https://www.instagram.com/',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            },
        });
        if (response.status !== 200 || !response.data) {
            throw new Error(`HTTP ${response.status}`);
        }
        fs.writeFileSync(filepath, Buffer.from(response.data));
        const size = fs.statSync(filepath).size;
        this.logger.debug(`Saved ${filename} (${(size / 1024).toFixed(0)} KB)`);
        return `/api/uploads/${userId}/${filename}`;
    }
    extractRealUrl(proxyUrl) {
        if (!proxyUrl)
            return '';
        if (proxyUrl.includes('media-proxy')) {
            const match = proxyUrl.match(/[?&]url=([^&]+)/);
            if (match)
                return decodeURIComponent(match[1]);
        }
        if (proxyUrl.startsWith('https://') || proxyUrl.startsWith('http://')) {
            return proxyUrl;
        }
        return '';
    }
    getExtension(url) {
        const urlPath = url.split('?')[0];
        if (urlPath.includes('.mp4'))
            return 'mp4';
        if (urlPath.includes('.webm'))
            return 'webm';
        if (urlPath.includes('.png'))
            return 'png';
        if (urlPath.includes('.webp'))
            return 'webp';
        return 'jpg';
    }
    async getStorageStats(userId) {
        const userDir = path.join(this.uploadDir, userId);
        if (!fs.existsSync(userDir)) {
            return { totalFiles: 0, totalSizeBytes: 0, totalSizeMB: 0 };
        }
        const files = fs.readdirSync(userDir);
        let totalSize = 0;
        for (const file of files) {
            const stat = fs.statSync(path.join(userDir, file));
            totalSize += stat.size;
        }
        return {
            totalFiles: files.length,
            totalSizeBytes: totalSize,
            totalSizeMB: Math.round((totalSize / 1024 / 1024) * 100) / 100,
        };
    }
};
exports.MediaDownloadService = MediaDownloadService;
exports.MediaDownloadService = MediaDownloadService = MediaDownloadService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(content_schema_1.Content.name)),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model,
        config_1.ConfigService])
], MediaDownloadService);
//# sourceMappingURL=media-download.service.js.map