import { Then, When } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { PasajWorld } from '../support/world';

Then('I should see the top navigation bar', async function (this: PasajWorld) {
  await expect(this.page.locator('header').first()).toBeVisible();
});

When('I click the category chip {string}', async function (this: PasajWorld, label: string) {
  await this.page.getByRole('button', { name: label, exact: true }).first().click();
  await this.page.waitForTimeout(500);
});

When('I type {string} into the explore search box', async function (this: PasajWorld, text: string) {
  const box = this.page.getByPlaceholder('جستجو در محصولات، محتوا و فروشگاه‌ها...');
  await box.click();
  await box.fill(text);
});

When('I press Enter in the explore search box', async function (this: PasajWorld) {
  await this.page.getByPlaceholder('جستجو در محصولات، محتوا و فروشگاه‌ها...').press('Enter');
  await this.page.waitForTimeout(500);
});

Then('I should see at least {int} content card', async function (this: PasajWorld, n: number) {
  // Wait for the grid to load real content (images) after the API call.
  await this.page.waitForTimeout(2500);
  const imgs = this.page.locator('#explore img');
  await expect.poll(async () => imgs.count(), { timeout: 15000 }).toBeGreaterThanOrEqual(n);
});
