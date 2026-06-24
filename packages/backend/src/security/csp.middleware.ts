/**
 * Content Security Policy (CSP) Middleware
 * Adds CSP headers to all HTTP responses to prevent XSS attacks.
 * Configures trusted sources for scripts, styles, images, fonts, and connections.
 * Requirements: 19.1 (Security and Authentication)
 */

import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

export interface CspDirectives {
  defaultSrc: string[];
  scriptSrc: string[];
  styleSrc: string[];
  imgSrc: string[];
  fontSrc: string[];
  connectSrc: string[];
  mediaSrc: string[];
  objectSrc: string[];
  frameSrc: string[];
  baseUri: string[];
  formAction: string[];
  frameAncestors: string[];
  upgradeInsecureRequests: boolean;
}

/**
 * Returns the default CSP directives for the Pasaj platform.
 * Allows trusted CDN sources (ArvanCloud, Bunny.net) and self-hosted assets.
 */
export function getDefaultCspDirectives(): CspDirectives {
  return {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'"],
    styleSrc: ["'self'", "'unsafe-inline'"], // unsafe-inline needed for RTL/Persian font styling
    imgSrc: [
      "'self'",
      'data:',
      'https://*.arvancloud.ir',
      'https://*.bunny.net',
      'https://*.b-cdn.net',
    ],
    fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://cdn.jsdelivr.net'],
    connectSrc: [
      "'self'",
      'https://*.arvancloud.ir',
      'https://*.bunny.net',
      'https://*.b-cdn.net',
    ],
    mediaSrc: [
      "'self'",
      'https://*.arvancloud.ir',
      'https://*.bunny.net',
      'https://*.b-cdn.net',
    ],
    objectSrc: ["'none'"],
    frameSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    frameAncestors: ["'none'"],
    upgradeInsecureRequests: true,
  };
}

/**
 * Builds the CSP header string from directives.
 */
export function buildCspHeaderValue(directives: CspDirectives): string {
  const parts: string[] = [];

  parts.push(`default-src ${directives.defaultSrc.join(' ')}`);
  parts.push(`script-src ${directives.scriptSrc.join(' ')}`);
  parts.push(`style-src ${directives.styleSrc.join(' ')}`);
  parts.push(`img-src ${directives.imgSrc.join(' ')}`);
  parts.push(`font-src ${directives.fontSrc.join(' ')}`);
  parts.push(`connect-src ${directives.connectSrc.join(' ')}`);
  parts.push(`media-src ${directives.mediaSrc.join(' ')}`);
  parts.push(`object-src ${directives.objectSrc.join(' ')}`);
  parts.push(`frame-src ${directives.frameSrc.join(' ')}`);
  parts.push(`base-uri ${directives.baseUri.join(' ')}`);
  parts.push(`form-action ${directives.formAction.join(' ')}`);
  parts.push(`frame-ancestors ${directives.frameAncestors.join(' ')}`);

  if (directives.upgradeInsecureRequests) {
    parts.push('upgrade-insecure-requests');
  }

  return parts.join('; ');
}

@Injectable()
export class CspMiddleware implements NestMiddleware {
  private readonly cspHeaderValue: string;

  constructor() {
    const directives = getDefaultCspDirectives();
    this.cspHeaderValue = buildCspHeaderValue(directives);
  }

  use(_req: Request, res: Response, next: NextFunction): void {
    res.setHeader('Content-Security-Policy', this.cspHeaderValue);
    // Also set X-Content-Type-Options to prevent MIME sniffing
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // Prevent clickjacking
    res.setHeader('X-Frame-Options', 'DENY');
    // Control referrer information
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    // Disable browser features that aren't needed
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=()',
    );
    next();
  }
}
