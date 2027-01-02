import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import { preview, dev } from "astro";

const devMode = process.argv.includes("--dev");
const base = devMode ? "/" : "/Zoey-site/";
const port = devMode ? 4853 : 4852;
const perf = process.argv.includes("--perf");
const output = resolve("test-results", devMode ? "dev" : perf ? "perf" : "preview");
mkdirSync(output, { recursive: true });
const pages = ["", "notes.html", "writing.html", "post.html?slug=story", "music.html",
  "music.html?review=review", "gallery.html", "tools.html", "articles/amy-1st-solo-album.html",
  "articles/northwest-sand-part-1.html", "admin/login.html", "admin/index.html",
  "admin/posts.html", "admin/notes.html", "admin/gallery.html", "admin/music.html"];
const admin = route => route.startsWith("admin/") && route !== "admin/login.html";
const errors = [], records = [];

// This function runs inside Chromium. Only synthetic public rows or empty Studio lists.
function installSDK() {
  const date = new Date().toISOString();
  const row = { id: "sample", title: "本地测试", tags: ["测试"], is_published: true,
    publish_date: date, created_at: date, published_at: date };
  const tables = {
    notes: [{...row, content:"本地测试"}],
    posts: [{...row, slug:"story", cover_image_url:"images/articles/northwest-sand/media/image19.jpeg", category:"essay", summary:"摘要", content_html:"<p>正文样本</p>"}],
    music_items: [{...row, artist:"Test"}],
    music_reviews: [{...row, slug:"review", review_body:"乐评样本"}],
    background_music_tracks: [1,2].map(i => ({...row, title:"Silent"+i, audio_url:"test"+i+".wav"})),
    gallery_albums: [{...row, id:"book", category:"photo", cover_item_id:"one"}],
    gallery_items: ["one","two"].map((id,i) => ({...row, id, album_id:"book", category:"photo",
      image_url:"assets/brand/zoey-v2.2-"+(i ? 512 : 192)+".png"}))
  };
  if (window.mediaTest) {
    tables.music_items[0].audio_url = "work.wav";
    Object.assign(tables.music_reviews[0], {is_playable:true, player_type:"preview", preview_url:"review.wav"});
  }
  const user = window.studio ? {id:"fixture",email:"editor@example.invalid"} : null;
  window.queries = [];
  window.supabase = { createClient() {
    window.clientCount = (window.clientCount || 0) + 1;
    return {
      auth: {getSession:async () => ({data:{session:user ? {user} : null}})},
      from(table) {
        let rows = user ? [] : tables[table] || [];
        const query = {
          select() { return this; }, order() { return this; }, is() { return this; },
          abortSignal() { return this; },
          eq(key, value) { rows = rows.filter(r => r[key] === value); return this; },
          range(first, last) { rows = rows.slice(first,last+1); return this; },
          single() { return this.maybeSingle(); },
          maybeSingle() { rows = table === "admin_users" && user ? {user_id:user.id} : rows[0] ?? null; return this; },
          then(done) { window.queries.push(table); done({data:rows,error:null}); }
        };
        return query;
      }
    };
  }};
}

function silence() {
  const wav = Buffer.alloc(44 + 16000 * 60);
  wav.write("RIFF"); wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ",8); wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20);
  wav.writeUInt16LE(1,22); wav.writeUInt32LE(8000,24); wav.writeUInt32LE(16000,28);
  wav.writeUInt16LE(2,32); wav.writeUInt16LE(16,34);
  wav.write("data",36); wav.writeUInt32LE(wav.length - 44,40);
  return wav;
}

async function open(browser, width, route, options = {}) {
  const context = await browser.newContext({
    viewport:{width,height:width === 390 ? 844 : 900}, javaScriptEnabled:!options.noJS,
    hasTouch:!!options.touch, serviceWorkers:"block"
  });
  const page = await context.newPage();
  const mediaRequests = [];
  page.on("request", req => { if (req.resourceType() === "media") mediaRequests.push(new URL(req.url()).pathname); });
  page.mediaRequests = mediaRequests;
  page.setDefaultTimeout(6500);
  await page.addInitScript(({studio, media}) => {
    window.mediaTest = media;
    // Fix the calendar without replacing Performance or animation clocks.
    const RealDate = Date;
    const timestamp = RealDate.parse("2026-12-27T04:00:00Z");
    window.Date = class extends RealDate {
      constructor(...args) { super(...(args.length ? args : [timestamp])); }
      static now() { return timestamp; }
    };
    window.studio = studio;
    window.players = [];
    window.Audio = class extends Audio { constructor() { super(); window.players.push(this); } };
    window.metrics = {cls:0,long:[]};
    for (const type of ["largest-contentful-paint","layout-shift","longtask"]) {
      new PerformanceObserver(list => {
        for (const e of list.getEntries()) {
          if (type === "largest-contentful-paint") window.metrics.lcp = e.startTime;
          if (type === "layout-shift" && !e.hadRecentInput) window.metrics.cls += e.value;
          if (type === "longtask") window.metrics.long.push(e.duration);
        }
      }).observe({type,buffered:true});
    }
  }, {studio:options.studio ?? admin(route), media:options.media});
  await context.route("**/*", request => {
    const req = request.request(), u = new URL(req.url());
    if (req.method() === "GET" && u.origin === origin) {
      if (u.pathname.endsWith(".wav")) return request.fulfill({body:silence(),contentType:"audio/wav"});
      return request.continue();
    }
    if (u.hostname === "cdn.jsdelivr.net" && u.pathname.includes("/supabase-js@"))
      return request.fulfill({body:"("+installSDK.toString()+")()",contentType:"text/javascript"});
    if (u.hostname === "fonts.googleapis.com") return request.fulfill({body:"",contentType:"text/css"});
    errors.push([route,"blocked",u.hostname]);
    return request.abort();
  });
  page.on("pageerror", e => errors.push([route,e.message]));
  page.on("console", m => { if (["error","warning"].includes(m.type())) errors.push([route,m.type(),m.text().replace(/https?:\S+/g,"[url]")]); });
  page.on("response", res => { if (res.status() >= 400) errors.push([route,res.status(),new URL(res.url()).pathname]); });
  page.on("requestfailed", req => errors.push([route,req.failure()?.errorText,new URL(req.url()).pathname]));
  const response = await page.goto(url+route);
  assert.equal(response.status(),200,route);
  await page.waitForTimeout(900);
  return page;
}

async function capture(browser, width, route, suffix = "", noJS = false) {
  const page = await open(browser,width,route,{noJS});
  try {
    const name = width + "-" + (route.replace(/\W/g,"_") || "home") + suffix;
    const info = await page.evaluate(() => {
      const styles = [...document.querySelectorAll("header,main,.nav-sound,.global-header-menu,#homeHeroImage,.hero-copy__title,.hero-copy__actions,.home-recent-grid,.subpage-sidebar-left,footer")].map(node => {
        const s = getComputedStyle(node), b = node.getBoundingClientRect();
        return [node.className,s.display,s.position,s.fontFamily,s.fontSize,s.fontWeight,s.color,s.margin,s.padding,b.x,b.y,b.width,b.height];
      });
      const resources = performance.getEntriesByType("resource").filter(r => r.name.startsWith(location.origin))
        .map(r => [new URL(r.name).pathname,r.transferSize,r.encodedBodySize]);
      return {styles, resources, metrics:window.metrics, calls:window.queries, clients:window.clientCount,
        overflow:document.documentElement.scrollWidth - innerWidth, path:location.pathname};
    });
    records.push({name,...info});
    assert.ok(info.resources.length, name + " missing resource timing");
    if (!noJS && !route.startsWith("admin/") && !route.startsWith("articles/")) {
      if (await page.locator(".sound-invite").count()) await page.waitForSelector(".sound-invite.is-visible");
      await page.waitForTimeout(400);
    }
    await page.evaluate(() => document.fonts.ready);
    if (!noJS && /^(writing|post)\.html|^music\.html\?review=/.test(route)) {
      assert.ok(await page.evaluate(() => Array.from(document.fonts).some(font =>
        font.family.includes("FZPingXianYaSong") && font.status === "loaded")), name + " missing original typeface");
    }
    assert.ok(info.overflow <= 0,name+" overflow");
    assert.ok(!info.clients || info.clients === 1,name+" duplicate client");
    if (admin(route)) assert.equal(info.path,base+route);
    if (!noJS && route.startsWith("articles/")) {
      const toc = page.locator(".subpage-sidebar-right .reader-index");
      assert.equal(await toc.count(), 1);
      assert.equal(await toc.evaluate(node => node.open), width >= 981);
    }
    if (!noJS && route.startsWith("post.html")) assert.match(await page.locator("#postBody").innerText(),/正文样本/);
    if (!noJS && route.includes("?review=")) assert.match(await page.locator("#musicList").innerText(),/乐评样本/);
    if (noJS && !route) assert.ok(await page.locator(".hero-copy__title").isVisible());
    if (!noJS && !route) {
      assert.equal(await page.locator(".home-mini-player").count(),1);
      assert.ok(!info.resources.some(([p]) => /\.(wav|mp3)$/.test(p)));
    }
    if (!noJS && width === 390 && route === "writing.html") {
      const cover = await page.locator(".writing-card-cover").first().boundingBox();
      assert.ok(cover.height >= 60 && cover.height <= 90 && Math.abs(cover.width / cover.height - 1.5) < .02, "mobile preview size");
    }
    await page.screenshot({path:resolve(output,name+".png")});
    if (!route && !noJS) {
      await page.evaluate(() => scrollTo({top:document.body.scrollHeight,behavior:"instant"}));
      await page.waitForTimeout(400);
      await page.screenshot({path:resolve(output,name+"-below.png")});
    }
  } finally { await page.context().close(); }
}

async function interactions(browser) {
  const page = await open(browser,1440,"");
  const waitFor = fn => page.waitForFunction(fn);
  const button = page.locator(".nav-sound button");
  await page.locator("[data-icon-key=notes]").hover();
  await page.waitForSelector("[data-icon-key=notes].is-preview");
  await page.locator("[data-day]:enabled").first().click();
  assert.equal(await page.locator("[data-day]:enabled").first().getAttribute("aria-expanded"),"true");
  await page.screenshot({path:resolve(output,"state-calendar.png")});
  await page.keyboard.press("Escape");
  await page.locator("zoey-cat svg").hover();
  await waitFor(() => document.querySelector("#pupil-0")?.hasAttribute("transform"));
  await page.click('[data-command="play"]');
  await waitFor(() => window.players[0].currentTime > 0);
  await button.hover();
  await page.mouse.wheel(0,130);
  await waitFor(() => window.players[0].src.endsWith("test2.wav"));
  await button.press("ArrowLeft");
  await waitFor(() => window.players[0].src.endsWith("test1.wav") && window.players[0].currentTime > 0);
  const stats = async () => page.evaluate(() => ({players:window.players.length, time:window.players[0].currentTime,
    paused:window.players[0].paused, queueReads:window.queries.filter(q=>q==="background_music_tracks").length,
    nodes:document.querySelectorAll("*").length,clients:window.clientCount}));
  const start = await stats();
  const go = async section => {
    await page.locator("header [data-nav-id="+section+"]").click();
    await page.waitForSelector("body[data-page="+section+"]");
  };
  for (let i=0;i<3;i++) {
    await go("notes");
    await page.locator('[data-detail-tag="测试"]').click();
    await page.fill("[data-notes-search]","本地");
    for (const view of ["cards","graph","timeline"]) {
      await page.click("[data-view-target="+view+"]");
      await page.waitForSelector("[data-view-panel="+view+"].is-active-panel");
    }
    await go("writing");
    await page.click("#writingCategoryNav [data-writing-category=essay]");
    await page.fill("#writingSearchInput","无匹配");
    await page.waitForSelector(".writing-card-link",{state:"detached"});
    await page.fill("#writingSearchInput","摘要");
    await page.waitForSelector(".writing-card-link");
    if (!i) {
      await page.click("#writingYears [data-writing-year='2026']");
      await page.locator(".writing-card-link").hover();
      await page.waitForSelector("#writingInfo .preview-stats");
      await page.locator("#writingSearchInput").hover();
      assert.ok(await page.locator("#writingInfo .preview-stats").isVisible());
      const beforeArticle = await stats();
      await page.click(".writing-card-link");
      await page.waitForSelector(".journal-flight", { state:"attached" });
      await page.click("#postCover img");
      await page.waitForSelector(".reader-zoom[open]");
      await page.keyboard.press("Escape");
      await page.waitForSelector(".reader-zoom[open]", {state:"detached"});
      assert.equal(await page.locator(".reader-index").count(), 0);
      await page.waitForSelector("#writingInfo .preview-stats");
      await page.click(".reader-back");
      await page.waitForSelector(".writing-card-link");
      assert.equal(await page.inputValue("#writingSearchInput"), "摘要");
      assert.equal(await page.getAttribute("#writingYears [aria-pressed=true]", "value"), "2026");
      await page.waitForSelector(".writing-card[data-selected]");
      const afterArticle = await stats();
      assert.equal(afterArticle.players, beforeArticle.players);
      assert.ok(!afterArticle.paused && afterArticle.time > beforeArticle.time);
    }
    await go("gallery");
    await page.click(".album-hit");
    await page.click("[data-viewer-next]");
    await waitFor(() => document.querySelector("[data-viewer-counter]").textContent === "02 / 02");
    if (!i) await page.screenshot({path:resolve(output,"state-viewer.png")});
    await page.locator("[data-viewer-filmstrip] button").first().click();
    await waitFor(() => document.querySelector("[data-viewer-counter]").textContent === "01 / 02");
    await page.click("[data-viewer-back]");
    await page.waitForSelector("[data-album-viewer]",{state:"hidden"});
    await go("music");
    await page.waitForSelector("#track-sample");
    await go("tools");
    await page.goBack();
    await page.waitForSelector("#track-sample");
    await page.goForward();
    await page.waitForSelector('body[data-page="tools"]');
    await page.locator("header .global-header-brand").click();
    await page.waitForSelector(".home-mini-player");
    await page.waitForTimeout(350);
    const current = await stats();
    records.push({cycle:i+1,...current});
    assert.equal(current.players,1);
    assert.equal(current.queueReads,1);
    assert.equal(current.clients,1);
    assert.ok(!current.paused && current.time > start.time);
  }
  await button.click();
  await waitFor(() => window.players[0].paused);
  await page.reload();
  await page.waitForSelector(".mini-controls button:enabled");
  assert.equal((await stats()).players,1);
  assert.equal(new Set(records.filter(r => r.cycle).map(r => r.nodes)).size,1);
  await page.context().close();

  const mobile = await open(browser,390,"",{touch:true});
  await mobile.tap(".menu-toggle");
  await mobile.screenshot({path:resolve(output,"state-menu.png")});
  await mobile.tap("header [data-nav-id=gallery]");
  await mobile.tap(".album-hit");
  await mobile.tap("[data-viewer-next]");
  await mobile.waitForFunction(() => document.querySelector("[data-viewer-counter]").textContent === "02 / 02");
  await mobile.tap("[data-viewer-back]");
  await mobile.context().close();

  for (const [route, clip] of [["music.html","work.wav"],["music.html?review=review","review.wav"]]) {
    const music = await open(browser,1440,route,{media:true});
    const audio = music.locator('audio[src="'+clip+'"]').first();
    assert.equal(await audio.getAttribute("preload"),"none");
    assert.deepEqual(music.mediaRequests, []);
    assert.equal(await audio.evaluate(el => el.readyState),0);
    await audio.evaluate(el => el.play());
    await music.waitForFunction(src => document.querySelector('audio[src="'+src+'"]').currentTime > 0,clip);
    assert.deepEqual(music.mediaRequests,[base+clip]);
    await audio.evaluate(el => el.pause());
    await music.context().close();
  }

  const guest = await open(browser,1440,"admin/index.html",{studio:false});
  await guest.waitForURL("**/admin/login.html*");
  await guest.context().close();
}

process.env.SITE_BASE = base;
const server = await (devMode ? dev : preview)({server:{host:"127.0.0.1",port}, logLevel:"error"});
const origin = "http://127.0.0.1:" + (devMode ? server.address.port : server.port);
const url = origin + base;
let browser;
try {
  browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || "chrome"});
  if (perf) {
    for (let run = 0; run < 7; run++) {
      const page = await open(browser,1440,"");
      records.push(await page.evaluate(() => ({
        ...window.metrics, documentBytes: performance.getEntriesByType("navigation")[0].transferSize,
        requests: performance.getEntriesByType("resource").filter(e => e.name.startsWith(location.origin)).length
      })));
      await page.context().close();
    }
  } else if (!process.argv.includes("--interactions")) {
    for (const width of devMode ? [1440] : [1440,390,768,1024]) {
      for (const route of devMode ? ["","gallery.html?albums=demo","notes.html","admin/login.html"] : pages)
        await capture(browser,width,route);
      console.log("Captured",width);
    }
    if (!devMode) {
      for (const route of pages.slice(0,8)) await capture(browser,1440,route,"-off",true);
      for (let i=0;i<2;i++) await capture(browser,1440,"","-sample"+i);
    }
  }
  if (!devMode && !perf) await interactions(browser);
  assert.deepEqual(errors,[]);
  console.log("Browser checks passed");
} finally {
  writeFileSync(resolve(output,"results.json"),JSON.stringify({records,errors},null,2));
  await browser?.close();
  await server.stop();
}
