import { describe, it, expect, beforeEach } from 'vitest';
import { Request, Response } from 'express';
import {
  CspMiddleware,
  buildCspHeaderValue,
  getDefaultCspDirectives,
} from './csp.middleware';

describe('CspMiddleware', () => {
  let middleware: CspMiddleware;
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let headers: Record<string, string>;
  let nextCalled: boolean;

  beforeEach(() => {
    middleware = new CspMiddleware();
    mockReq = {};
    headers = {};
    nextCalled = false;
    mockRes = {
      setHeader: (name: string, value: string) => {
        headers[name] = value;
        return mockRes as Response;
      },
    };
  });

  it('should set Content-Security-Policy header', () => {
    middleware.use(mockReq as Request, mockRes as Response, () => {
      nextCalled = true;
    });

    expect(headers['Content-Security-Policy']).toBeDefined();
    expect(nextCalled).toBe(true);
  });

  it('should include default-src directive', () => {
    middleware.use(mockReq as Request, mockRes as Response, () => {});

    const csp = headers['Content-Security-Policy'];
    expect(csp).toContain("default-src 'self'");
  });

  it('should restrict script-src to self only', () => {
    middleware.use(mockReq as Request, mockRes as Response, () => {});

    const csp = headers['Content-Security-Policy'];
    expect(csp).toContain("script-src 'self'");
    // Should NOT allow unsafe-inline or unsafe-eval for scripts
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-eval'/);
  });

  it('should allow inline styles for RTL/Persian font support', () => {
    middleware.use(mockReq as Request, mockRes as Response, () => {});

    const csp = headers['Content-Security-Policy'];
    expect(csp).toContain("style-src 'self' 'unsafe-inline'");
  });

  it('should allow trusted CDN sources for images', () => {
    middleware.use(mockReq as Request, mockRes as Response, () => {});

    const csp = headers['Content-Security-Policy'];
    expect(csp).toContain('img-src');
    expect(csp).toContain('https://*.arvancloud.ir');
    expect(csp).toContain('https://*.bunny.net');
    expect(csp).toContain('https://*.b-cdn.net');
  });

  it('should allow trusted CDN sources for media', () => {
    middleware.use(mockReq as Request, mockRes as Response, () => {});

    const csp = headers['Content-Security-Policy'];
    expect(csp).toContain('media-src');
    expect(csp).toContain('https://*.arvancloud.ir');
  });

  it('should allow Google Fonts and jsDelivr for font-src', () => {
    middleware.use(mockReq as Request, mockRes as Response, () => {});

    const csp = headers['Content-Security-Policy'];
    expect(csp).toContain('https://fonts.gstatic.com');
    expect(csp).toContain('https://cdn.jsdelivr.net');
  });

  it('should block object and frame sources', () => {
    middleware.use(mockReq as Request, mockRes as Response, () => {});

    const csp = headers['Content-Security-Policy'];
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-src 'none'");
  });

  it('should set frame-ancestors to none to prevent clickjacking', () => {
    middleware.use(mockReq as Request, mockRes as Response, () => {});

    const csp = headers['Content-Security-Policy'];
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it('should include upgrade-insecure-requests directive', () => {
    middleware.use(mockReq as Request, mockRes as Response, () => {});

    const csp = headers['Content-Security-Policy'];
    expect(csp).toContain('upgrade-insecure-requests');
  });

  it('should set X-Content-Type-Options header', () => {
    middleware.use(mockReq as Request, mockRes as Response, () => {});

    expect(headers['X-Content-Type-Options']).toBe('nosniff');
  });

  it('should set X-Frame-Options header', () => {
    middleware.use(mockReq as Request, mockRes as Response, () => {});

    expect(headers['X-Frame-Options']).toBe('DENY');
  });

  it('should set Referrer-Policy header', () => {
    middleware.use(mockReq as Request, mockRes as Response, () => {});

    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
  });

  it('should set Permissions-Policy header', () => {
    middleware.use(mockReq as Request, mockRes as Response, () => {});

    expect(headers['Permissions-Policy']).toBe(
      'camera=(), microphone=(), geolocation=(), payment=()',
    );
  });

  it('should call next() to continue the request pipeline', () => {
    let called = false;
    middleware.use(mockReq as Request, mockRes as Response, () => {
      called = true;
    });

    expect(called).toBe(true);
  });
});

describe('buildCspHeaderValue', () => {
  it('should build a valid CSP header string from directives', () => {
    const directives = getDefaultCspDirectives();
    const result = buildCspHeaderValue(directives);

    // Should be semicolon-separated
    const parts = result.split('; ');
    expect(parts.length).toBeGreaterThan(5);

    // Each directive should have the format "directive-name value1 value2"
    expect(parts[0]).toMatch(/^default-src .+/);
  });

  it('should omit upgrade-insecure-requests when disabled', () => {
    const directives = getDefaultCspDirectives();
    directives.upgradeInsecureRequests = false;
    const result = buildCspHeaderValue(directives);

    expect(result).not.toContain('upgrade-insecure-requests');
  });
});

describe('getDefaultCspDirectives', () => {
  it('should return a complete set of directives', () => {
    const directives = getDefaultCspDirectives();

    expect(directives.defaultSrc).toBeDefined();
    expect(directives.scriptSrc).toBeDefined();
    expect(directives.styleSrc).toBeDefined();
    expect(directives.imgSrc).toBeDefined();
    expect(directives.fontSrc).toBeDefined();
    expect(directives.connectSrc).toBeDefined();
    expect(directives.mediaSrc).toBeDefined();
    expect(directives.objectSrc).toBeDefined();
    expect(directives.frameSrc).toBeDefined();
    expect(directives.baseUri).toBeDefined();
    expect(directives.formAction).toBeDefined();
    expect(directives.frameAncestors).toBeDefined();
    expect(directives.upgradeInsecureRequests).toBe(true);
  });

  it('should restrict default-src to self', () => {
    const directives = getDefaultCspDirectives();
    expect(directives.defaultSrc).toEqual(["'self'"]);
  });

  it('should not allow unsafe-eval in any directive', () => {
    const directives = getDefaultCspDirectives();
    const allValues = [
      ...directives.defaultSrc,
      ...directives.scriptSrc,
      ...directives.styleSrc,
    ];
    expect(allValues).not.toContain("'unsafe-eval'");
  });
});
