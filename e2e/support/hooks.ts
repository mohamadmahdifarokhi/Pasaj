import {
  Before,
  After,
  BeforeAll,
  AfterAll,
  setDefaultTimeout,
  Status,
  ITestCaseHookParameter,
} from '@cucumber/cucumber';
import { chromium, Browser } from 'playwright';
import { config } from './config';
import { PasajWorld } from './world';

setDefaultTimeout(config.defaultTimeout);

let browser: Browser;

BeforeAll(async function () {
  browser = await chromium.launch({
    headless: !config.headed,
    slowMo: config.slowMo,
  });
});

AfterAll(async function () {
  await browser?.close();
});

Before(async function (this: PasajWorld) {
  this.context = await browser.newContext({
    viewport: { width: 1366, height: 900 },
    locale: 'fa-IR',
    ignoreHTTPSErrors: true,
  });
  this.page = await this.context.newPage();
  await this.initApi();
});

After(async function (this: PasajWorld, scenario: ITestCaseHookParameter) {
  // On failure, attach a screenshot to the report for debugging.
  if (scenario.result?.status === Status.FAILED && this.page) {
    try {
      const shot = await this.page.screenshot({ fullPage: true });
      this.attach(shot, 'image/png');
    } catch {
      /* ignore screenshot errors */
    }
  }
  await this.api?.dispose();
  await this.page?.close();
  await this.context?.close();
});
