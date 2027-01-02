// Hold all subresources until the headline is visible, then check its geometry.
import assert from 'node:assert/strict';
import { preview } from 'astro';
import { chromium } from 'playwright-core';

const base = (process.env.SITE_BASE || '/').replace(/\/?$/, '/');
const server = await preview({server: {host: '127.0.0.1', port: 4872}, logLevel: 'error'});
const origin = 'http://127.0.0.1:' + server.port;
let browser;
try {
  browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || 'chrome'});
  for (const width of [390, 768, 1024, 1440]) {
    const page = await browser.newPage({viewport: {width, height: width === 390 ? 844 : 900}});
    const {promise, resolve} = Promise.withResolvers();
    await page.route('**/*', async route => {
      const request = route.request();
      if (request.resourceType() === 'document') return route.continue();
      await promise;
      if (new URL(request.url()).origin !== origin || request.resourceType() === 'script')
        return route.fulfill({status: 204});
      return route.continue();
    });
    const title = page.locator('.hero-copy__title');
    let before;
    try {
      await page.goto(origin + base, {waitUntil: 'commit'});
      await title.waitFor({state: 'visible', timeout: 4000});
      before = await title.boundingBox();
      assert.ok(before.height > 100 && before.y > 0 && before.y + before.height < 844);
      assert.ok(await title.evaluate(el => el.checkVisibility({opacityProperty:true})));
    } finally {
      resolve();
    }
    await page.waitForLoadState('load');
    await page.evaluate(() => document.fonts.ready);
    assert.deepEqual(await title.boundingBox(), before, 'Headline moved at ' + width);
    console.log(width, 'headline visible before subresources and stable after load');
    await page.close();
  }
} finally {
  await browser?.close();
  await server.stop();
}
