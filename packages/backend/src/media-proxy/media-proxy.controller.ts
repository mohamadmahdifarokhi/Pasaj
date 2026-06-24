import { Controller, Get, Query, Req, Res, Delete, Logger } from '@nestjs/common';
import { Request, Response } from 'express';
import axios from 'axios';

/**
 * MediaProxyController
 *
 * Proxies Instagram CDN media (images AND video) through our backend.
 * Instagram CDN URLs require a Referer header and expire quickly.
 *
 * - GET /api/media-proxy?url=...        → images (buffered + cached)
 * - GET /api/media-proxy/video?url=...  → video, with full HTTP Range support
 *                                          (streaming + seeking). This is what
 *                                          makes <video> playback work in
 *                                          Chrome/Safari/iOS.
 */
@Controller('media-proxy')
export class MediaProxyController {
  private readonly logger = new Logger(MediaProxyController.name);
  private readonly cache = new Map<string, { data: Buffer; contentType: string; expires: number }>();
  private readonly CACHE_TTL = 30 * 60 * 1000; // 30 minutes

  private readonly IG_HEADERS = {
    Referer: 'https://www.instagram.com/',
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  };

  /** DELETE /api/media-proxy/cache — clear all cached entries */
  @Delete('cache')
  clearCache() {
    const size = this.cache.size;
    this.cache.clear();
    this.logger.log(`Proxy cache cleared: ${size} entries removed`);
    return { cleared: size };
  }

  /**
   * Reverse the HTML-entity escaping applied by the global SanitizationPipe.
   * e.g. "a&amp;b" → "a&b". Without this, signed Instagram CDN URLs break.
   */
  private decodeHtmlEntities(input: string): string {
    if (!input || input.indexOf('&') === -1) return input;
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

  private isAllowed(url: string): boolean {
    const allowed = ['cdninstagram.com', 'fbcdn.net', 'instagram.com', 'scontent'];
    return allowed.some((domain) => url.includes(domain));
  }

  /**
   * GET /api/media-proxy/video?url=...
   *
   * Streams a video through the backend while honouring HTTP Range requests.
   * Range support is mandatory for reliable <video> playback and seeking,
   * especially on Safari/iOS which refuse to start without a 206 response.
   */
  @Get('video')
  async proxyVideo(
    @Query('url') url: string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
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
      const upstream = await axios.get(url, {
        responseType: 'stream',
        timeout: 30000,
        // Forward the browser's Range header so the CDN returns a 206 slice.
        headers: {
          ...this.IG_HEADERS,
          ...(range ? { Range: range } : {}),
        },
        // Accept 200 and 206 (partial content) as success.
        validateStatus: (s) => s >= 200 && s < 400,
        maxRedirects: 5,
      });

      const h = upstream.headers;
      const status = upstream.status === 206 || range ? 206 : 200;

      res.status(status);
      res.setHeader('Content-Type', String(h['content-type'] || 'video/mp4'));
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      if (h['content-length']) res.setHeader('Content-Length', String(h['content-length']));
      if (h['content-range']) res.setHeader('Content-Range', String(h['content-range']));

      // Pipe the upstream stream straight to the client (low memory, seekable).
      upstream.data.pipe(res);

      upstream.data.on('error', (err: any) => {
        this.logger.warn(`Video stream error for ${url.slice(0, 80)}: ${err.message}`);
        if (!res.headersSent) res.status(502).end();
        else res.end();
      });
    } catch (err: any) {
      const code = err?.response?.status;
      this.logger.warn(
        `Video proxy failed for ${url.slice(0, 80)}: ${err.message}${code ? ` (upstream ${code})` : ''}`,
      );
      if (!res.headersSent) {
        res.status(code === 403 || code === 410 ? 410 : 502).json({
          error: 'video unavailable',
          upstream: code || null,
        });
      } else {
        res.end();
      }
    }
  }

  @Get()
  async proxyMedia(
    @Query('url') url: string,
    @Res() res: Response,
  ) {
    if (!url) {
      return res.status(400).json({ error: 'url parameter required' });
    }

    // The global SanitizationPipe HTML-escapes query params, turning the
    // ampersands in Instagram CDN URLs into "&amp;" (and similar entities).
    // That corrupts the signed URL and Instagram replies 403. Decode the
    // common HTML entities back so the original signed URL is restored.
    url = this.decodeHtmlEntities(url);

    // Only allow Instagram/Facebook CDN URLs for security
    if (!this.isAllowed(url)) {
      return res.status(403).json({ error: 'URL not allowed' });
    }

    // Check cache
    const cached = this.cache.get(url);
    if (cached && cached.expires > Date.now()) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=1800');
      res.setHeader('X-Cache', 'HIT');
      return res.send(cached.data);
    }

    try {
      const response = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 15000,
        // Minimal headers — Instagram CDN returns 403 when extra browser
        // cross-site fetch headers (sec-fetch-*, Accept) are present.
        headers: this.IG_HEADERS,
      });

      const data = Buffer.from(response.data);
      const contentType = String(response.headers['content-type'] || 'image/jpeg');

      // Cache it
      this.cache.set(url, { data, contentType, expires: Date.now() + this.CACHE_TTL });

      // Clean old cache entries periodically
      if (this.cache.size > 500) {
        const now = Date.now();
        for (const [key, val] of this.cache.entries()) {
          if (val.expires < now) this.cache.delete(key);
        }
      }

      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=1800');
      res.setHeader('X-Cache', 'MISS');
      return res.send(data);
    } catch (err: any) {
      this.logger.warn(`Proxy failed for ${url.slice(0, 80)}: ${err.message}`);
      // Return a placeholder SVG instead of error
      const placeholder = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
        <rect width="400" height="400" fill="#1a1a2e"/>
        <text x="200" y="200" text-anchor="middle" fill="#444" font-size="60">📷</text>
      </svg>`;
      res.setHeader('Content-Type', 'image/svg+xml');
      res.setHeader('Cache-Control', 'no-cache');
      return res.send(placeholder);
    }
  }
}
