"use strict";
var MediaProxyController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.MediaProxyController = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const axios_1 = tslib_1.__importDefault(require("axios"));
let MediaProxyController = MediaProxyController_1 = class MediaProxyController {
    logger = new common_1.Logger(MediaProxyController_1.name);
    cache = new Map();
    CACHE_TTL = 30 * 60 * 1000;
    IG_HEADERS = {
        Referer: 'https://www.instagram.com/',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    };
    clearCache() {
        const size = this.cache.size;
        this.cache.clear();
        this.logger.log(`Proxy cache cleared: ${size} entries removed`);
        return { cleared: size };
    }
    decodeHtmlEntities(input) {
        if (!input || input.indexOf('&') === -1)
            return input;
        return input
            .replace(/&amp;/g, '&')
            .replace(/&#38;/g, '&')
            .replace(/&#x26;/gi, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&#x27;/gi, "'");
    }
    isAllowed(url) {
        const allowed = ['cdninstagram.com', 'fbcdn.net', 'instagram.com', 'scontent'];
        return allowed.some((domain) => url.includes(domain));
    }
    async proxyVideo(url, req, res) {
        if (!url) {
            res.status(400).json({ error: 'url parameter required' });
            return;
        }
        url = this.decodeHtmlEntities(url);
        if (!this.isAllowed(url)) {
            res.status(403).json({ error: 'URL not allowed' });
            return;
        }
        const range = req.headers.range;
        try {
            const upstream = await axios_1.default.get(url, {
                responseType: 'stream',
                timeout: 30000,
                headers: {
                    ...this.IG_HEADERS,
                    ...(range ? { Range: range } : {}),
                },
                validateStatus: (s) => s >= 200 && s < 400,
                maxRedirects: 5,
            });
            const h = upstream.headers;
            const status = upstream.status === 206 || range ? 206 : 200;
            res.status(status);
            res.setHeader('Content-Type', String(h['content-type'] || 'video/mp4'));
            res.setHeader('Accept-Ranges', 'bytes');
            res.setHeader('Cache-Control', 'public, max-age=86400');
            if (h['content-length'])
                res.setHeader('Content-Length', String(h['content-length']));
            if (h['content-range'])
                res.setHeader('Content-Range', String(h['content-range']));
            upstream.data.pipe(res);
            upstream.data.on('error', (err) => {
                this.logger.warn(`Video stream error for ${url.slice(0, 80)}: ${err.message}`);
                if (!res.headersSent)
                    res.status(502).end();
                else
                    res.end();
            });
        }
        catch (err) {
            const code = err?.response?.status;
            this.logger.warn(`Video proxy failed for ${url.slice(0, 80)}: ${err.message}${code ? ` (upstream ${code})` : ''}`);
            if (!res.headersSent) {
                res.status(code === 403 || code === 410 ? 410 : 502).json({
                    error: 'video unavailable',
                    upstream: code || null,
                });
            }
            else {
                res.end();
            }
        }
    }
    async proxyMedia(url, res) {
        if (!url) {
            return res.status(400).json({ error: 'url parameter required' });
        }
        url = this.decodeHtmlEntities(url);
        if (!this.isAllowed(url)) {
            return res.status(403).json({ error: 'URL not allowed' });
        }
        const cached = this.cache.get(url);
        if (cached && cached.expires > Date.now()) {
            res.setHeader('Content-Type', cached.contentType);
            res.setHeader('Cache-Control', 'public, max-age=1800');
            res.setHeader('X-Cache', 'HIT');
            return res.send(cached.data);
        }
        try {
            const response = await axios_1.default.get(url, {
                responseType: 'arraybuffer',
                timeout: 15000,
                headers: this.IG_HEADERS,
            });
            const data = Buffer.from(response.data);
            const contentType = String(response.headers['content-type'] || 'image/jpeg');
            this.cache.set(url, { data, contentType, expires: Date.now() + this.CACHE_TTL });
            if (this.cache.size > 500) {
                const now = Date.now();
                for (const [key, val] of this.cache.entries()) {
                    if (val.expires < now)
                        this.cache.delete(key);
                }
            }
            res.setHeader('Content-Type', contentType);
            res.setHeader('Cache-Control', 'public, max-age=1800');
            res.setHeader('X-Cache', 'MISS');
            return res.send(data);
        }
        catch (err) {
            this.logger.warn(`Proxy failed for ${url.slice(0, 80)}: ${err.message}`);
            const placeholder = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
        <rect width="400" height="400" fill="#1a1a2e"/>
        <text x="200" y="200" text-anchor="middle" fill="#444" font-size="60">📷</text>
      </svg>`;
            res.setHeader('Content-Type', 'image/svg+xml');
            res.setHeader('Cache-Control', 'no-cache');
            return res.send(placeholder);
        }
    }
};
exports.MediaProxyController = MediaProxyController;
tslib_1.__decorate([
    (0, common_1.Delete)('cache'),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", []),
    tslib_1.__metadata("design:returntype", void 0)
], MediaProxyController.prototype, "clearCache", null);
tslib_1.__decorate([
    (0, common_1.Get)('video'),
    tslib_1.__param(0, (0, common_1.Query)('url')),
    tslib_1.__param(1, (0, common_1.Req)()),
    tslib_1.__param(2, (0, common_1.Res)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], MediaProxyController.prototype, "proxyVideo", null);
tslib_1.__decorate([
    (0, common_1.Get)(),
    tslib_1.__param(0, (0, common_1.Query)('url')),
    tslib_1.__param(1, (0, common_1.Res)()),
    tslib_1.__metadata("design:type", Function),
    tslib_1.__metadata("design:paramtypes", [String, Object]),
    tslib_1.__metadata("design:returntype", Promise)
], MediaProxyController.prototype, "proxyMedia", null);
exports.MediaProxyController = MediaProxyController = MediaProxyController_1 = tslib_1.__decorate([
    (0, common_1.Controller)('media-proxy')
], MediaProxyController);
//# sourceMappingURL=media-proxy.controller.js.map