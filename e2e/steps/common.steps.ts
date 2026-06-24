import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { PasajWorld } from '../support/world';

// ─── Navigation ──────────────────────────────────────────────────────────────

Given('I open the home page', async function (this: PasajWorld) {
  await this.goto('/');
});

// Works for both Given and When phrasing of "open the {string} page".
Given('I open the {string} page', async function (this: PasajWorld, path: string) {
  await this.goto(path);
});

// ─── Generic assertions ──────────────────────────────────────────────────────

Then('the page title should contain {string}', async function (this: PasajWorld, text: string) {
  await expect(this.page).toHaveTitle(new RegExp(text));
});

Then('I should see the text {string}', async function (this: PasajWorld, text: string) {
  await expect(this.page.getByText(text, { exact: false }).first()).toBeVisible({ timeout: 15000 });
});

Then('the URL should contain {string}', async function (this: PasajWorld, fragment: string) {
  await this.page.waitForURL(new RegExp(escapeRegExp(fragment)), { timeout: 15000 });
  expect(this.page.url()).toContain(fragment);
});

Then('I should see a {string} link', async function (this: PasajWorld, text: string) {
  await expect(this.page.getByRole('link', { name: text }).first()).toBeVisible();
});

When('I click the {string} link', async function (this: PasajWorld, text: string) {
  await this.page.getByRole('link', { name: text }).first().click();
});

When('I click the button {string}', async function (this: PasajWorld, text: string) {
  await this.page.getByRole('button', { name: text }).first().click();
});

Then('I should see a submit button with text {string}', async function (this: PasajWorld, text: string) {
  await expect(this.page.getByRole('button', { name: text }).first()).toBeVisible();
});

Then('I should see an input with placeholder {string}', async function (this: PasajWorld, ph: string) {
  await expect(this.page.getByPlaceholder(ph).first()).toBeVisible();
});

Then('the page should not show a runtime error', async function (this: PasajWorld) {
  // Next.js dev error overlay / generic crash text should be absent.
  const body = await this.page.locator('body').innerText();
  expect(body).not.toContain('Application error');
  expect(body).not.toContain('Unhandled Runtime Error');
  expect(body).not.toContain('Module not found');
});

Then('the page background should be dark', async function (this: PasajWorld) {
  const bg = await this.page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  // rgb sum should be low for a dark theme
  const nums = (bg.match(/\d+/g) || ['255', '255', '255']).slice(0, 3).map(Number);
  const sum = nums[0] + nums[1] + nums[2];
  expect(sum).toBeLessThan(150);
});

When('I scroll the page down by {int} pixels', async function (this: PasajWorld, px: number) {
  await this.page.mouse.wheel(0, px);
  await this.page.waitForTimeout(300);
});

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
