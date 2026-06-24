import { setWorldConstructor, World, IWorldOptions } from '@cucumber/cucumber';
import {
  Browser,
  BrowserContext,
  Page,
  APIRequestContext,
  request,
} from 'playwright';
import { config } from './config';

/**
 * PasajWorld — per-scenario context shared across step definitions.
 * Holds the Playwright browser context, the active page, an API request
 * context for backend assertions, and a scratch bag for cross-step data.
 */
export class PasajWorld extends World {
  browser?: Browser;
  context?: BrowserContext;
  page!: Page;
  api!: APIRequestContext;
  /** Scratch storage to pass values between steps (ids, responses, etc). */
  data: Record<string, any> = {};

  constructor(options: IWorldOptions) {
    super(options);
  }

  async initApi(): Promise<void> {
    // Note: don't rely on Playwright baseURL join (a leading "/" path would
    // drop the "/api" segment). We build full URLs in the api step helper.
    this.api = await request.newContext();
  }

  /** Build a full API URL from a path like "/health". */
  apiUrl(path: string): string {
    const base = config.apiUrl.replace(/\/$/, '');
    return path.startsWith('http') ? path : `${base}${path.startsWith('/') ? path : '/' + path}`;
  }

  /** Navigate to a path relative to the frontend base URL. */
  async goto(path: string): Promise<void> {
    const url = path.startsWith('http') ? path : `${config.baseUrl}${path}`;
    await this.page.goto(url, { waitUntil: 'domcontentloaded' });
  }

  /** Seed sessionStorage to simulate a logged-in user without real auth. */
  async fakeLogin(opts: { username?: string; userId?: string; isAdmin?: boolean } = {}): Promise<void> {
    const user = {
      id: opts.userId || 'e2e-user-id',
      username: opts.username || 'e2e_user',
      isAdmin: !!opts.isAdmin,
      profile: { displayName: opts.username || 'e2e_user' },
    };
    // Must navigate to an origin page before touching sessionStorage.
    await this.page.addInitScript((u) => {
      sessionStorage.setItem('user', JSON.stringify(u));
      sessionStorage.setItem('loggedIn', '1');
      sessionStorage.setItem('username', u.username);
      sessionStorage.setItem('userId', u.id);
      if (u.isAdmin) sessionStorage.setItem('isAdmin', '1');
    }, user);
  }
}

setWorldConstructor(PasajWorld);
