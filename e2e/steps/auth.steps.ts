import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { PasajWorld } from '../support/world';

When('I fill the email field with {string}', async function (this: PasajWorld, val: string) {
  await this.page.getByPlaceholder('example@email.com').fill(val);
});

When('I fill the phone field with {string}', async function (this: PasajWorld, val: string) {
  await this.page.getByPlaceholder('09xxxxxxxxx').fill(val);
});

When('I fill the password field with {string}', async function (this: PasajWorld, val: string) {
  // Password input is the only type=password field on these pages.
  await this.page.locator('input[type="password"]').first().fill(val);
});

When('I submit the login form', async function (this: PasajWorld) {
  await this.page.getByRole('button', { name: 'ورود' }).first().click();
});

When('I submit the register form', async function (this: PasajWorld) {
  await this.page.getByRole('button', { name: 'ثبت‌نام' }).first().click();
});

Then('I should eventually see an error message', async function (this: PasajWorld) {
  // The auth pages render errors in a red-tinted box (text-red-400).
  const err = this.page.locator('.text-red-400, [class*="text-red"]');
  await expect(err.first()).toBeVisible({ timeout: 15000 });
});
