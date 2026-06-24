import { When, Then } from '@cucumber/cucumber';
import { expect, APIResponse } from '@playwright/test';
import { PasajWorld } from '../support/world';

When('I GET {string}', async function (this: PasajWorld, path: string) {
  const res = await this.api.get(this.apiUrl(path));
  this.data.response = res;
  this.data.body = await safeJson(res);
});

Then('the response status should be {int}', function (this: PasajWorld, status: number) {
  const res: APIResponse = this.data.response;
  expect(res.status()).toBe(status);
});

Then('the JSON response should have an array property {string}', function (this: PasajWorld, prop: string) {
  const body = this.data.body;
  expect(body).toBeTruthy();
  expect(Array.isArray(body[prop])).toBe(true);
});

Then('no media url in the response should contain {string}', function (this: PasajWorld, bad: string) {
  const items = this.data.body?.items || [];
  for (const it of items) {
    const urls = [
      it?.media?.thumbnail,
      it?.media?.original?.url,
      it?.media?.original?.cdnUrl,
    ].filter(Boolean);
    for (const u of urls) expect(String(u)).not.toContain(bad);
  }
});

Then('every item thumbnail should return status 200', async function (this: PasajWorld) {
  const items = this.data.body?.items || [];
  expect(items.length).toBeGreaterThan(0);
  for (const it of items) {
    const thumb: string = it?.media?.thumbnail;
    if (!thumb) continue;
    const r = await this.api.get(thumb);
    expect(r.status(), `thumbnail ${thumb}`).toBe(200);
  }
});

async function safeJson(res: APIResponse): Promise<any> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}
