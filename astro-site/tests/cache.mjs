import { preview } from "astro";
import { chromium } from "playwright-core";

// Playwright routing disables HTTP caching. Measure the static shell separately.
process.env.SITE_BASE = "/Zoey-site/";
const port = 4861;
const server = await preview({server:{host:"127.0.0.1",port}, logLevel:"error"});
let browser;
try {
  browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || "chrome"});
  for (let run = 0; run < 3; run++) {
    const context = await browser.newContext({javaScriptEnabled:false,viewport:{width:1440,height:900}});
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setBlockedURLs",{urls:["https://*"]});
    for (const state of ["cold","warm"]) {
      await page.goto("http://127.0.0.1:"+server.port+process.env.SITE_BASE);
      await page.waitForLoadState("networkidle");
      await page.evaluate(() => document.fonts.ready);
      console.log(state, await page.evaluate(() => {
        const entries = performance.getEntriesByType("resource").filter(e => e.name.startsWith(location.origin));
        return { count:entries.length, bytes:entries.reduce((total,e) => total+e.transferSize,0) };
      }));
      await page.goto("about:blank");
    }
    await context.close();
  }
} finally {
  await browser?.close();
  await server.stop();
}
