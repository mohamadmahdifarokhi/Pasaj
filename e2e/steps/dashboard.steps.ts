import { Given, Then, DataTable } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { PasajWorld } from '../support/world';

Given('I am logged in as a regular user', async function (this: PasajWorld) {
  await this.fakeLogin({ username: 'e2e_user', userId: 'e2e-user-id', isAdmin: false });
});

Then('I should see the dashboard navigation', async function (this: PasajWorld) {
  // Shared DashboardNav renders a header with the brand + nav links.
  await expect(this.page.locator('header').first()).toBeVisible({ timeout: 15000 });
  await expect(this.page.getByRole('link', { name: 'داشبورد' }).first()).toBeVisible();
});

Then('I should see {int} stat cards', async function (this: PasajWorld, n: number) {
  // Stat cards show emoji + value + label; assert the known labels are present.
  const labels = ['محصولات فعال', 'محتوا', 'بازدید این ماه', 'کیف پول'];
  let visible = 0;
  for (const l of labels) {
    if (await this.page.getByText(l, { exact: false }).first().isVisible().catch(() => false)) visible++;
  }
  expect(visible).toBeGreaterThanOrEqual(n);
});

Then('the dashboard nav should contain the links:', async function (this: PasajWorld, table: DataTable) {
  const header = this.page.locator('header').first();
  for (const [label] of table.raw()) {
    await expect(header.getByText(label.trim(), { exact: false }).first()).toBeVisible();
  }
});
