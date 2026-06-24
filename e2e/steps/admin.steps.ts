import { Given, When, Then, DataTable } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { PasajWorld } from '../support/world';

Given('I am logged in as an admin', async function (this: PasajWorld) {
  await this.fakeLogin({ username: 'e2e_admin', userId: 'e2e-admin-id', isAdmin: true });
});

Then('I should see the admin sidebar', async function (this: PasajWorld) {
  await expect(this.page.locator('aside').first()).toBeVisible({ timeout: 15000 });
  await expect(this.page.locator('aside').getByText('پنل مدیریت').first()).toBeVisible();
});

Then('the admin sidebar should contain the links:', async function (this: PasajWorld, table: DataTable) {
  const aside = this.page.locator('aside').first();
  for (const [label] of table.raw()) {
    await expect(aside.getByRole('link', { name: label.trim() }).first()).toBeVisible();
  }
});

When('I click the admin sidebar link {string}', async function (this: PasajWorld, label: string) {
  await this.page.locator('aside').getByRole('link', { name: label }).first().click();
  await this.page.waitForTimeout(500);
});

Then('the admin sidebar should still be visible', async function (this: PasajWorld) {
  const aside = this.page.locator('aside').first();
  await expect(aside).toBeVisible();
  // Sticky: the sidebar's top should be at (or near) the viewport top.
  const box = await aside.boundingBox();
  expect(box).not.toBeNull();
  if (box) expect(box.y).toBeLessThanOrEqual(5);
});
