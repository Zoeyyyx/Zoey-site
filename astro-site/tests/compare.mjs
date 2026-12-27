import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const [before, after = "test-results/preview"] = process.argv.slice(2);
assert.ok(before, "Usage: node tests/compare.mjs <baseline folder> [current folder]");
const pngs = dir => readdirSync(dir).filter(file => file.endsWith(".png"));
const baseline = pngs(before);
assert.ok(baseline.length, "No reference screenshots");
const additions = pngs(after).filter(file => !baseline.includes(file));
const changes = [];
const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || "chrome"});
try {
  const page = await browser.newPage();
  for (const file of baseline) {
    const images = [before, after].map(dir => readFileSync(join(dir,file)));
    if (images[0].equals(images[1])) continue;
    const difference = await page.evaluate(async data => {
      const [a,b] = await Promise.all(data.map(async encoded => {
        const img = new Image();
        img.src = "data:image/png;base64," + encoded;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const context = canvas.getContext("2d");
        context.drawImage(img,0,0);
        return context.getImageData(0,0,img.width,img.height);
      }));
      if (a.width !== b.width || a.height !== b.height) return {resized:true};
      let pixels = 0, maxDelta = 0;
      for (let i=0; i<a.data.length; i+=4) {
        let delta = 0;
        for (let c=0;c<4;c++) delta = Math.max(delta, Math.abs(a.data[i+c]-b.data[i+c]));
        if (delta) pixels++;
        maxDelta = Math.max(maxDelta,delta);
      }
      return {pixels,maxDelta};
    },images.map(img => img.toString("base64")));
    if (difference.resized || difference.pixels) changes.push({file,...difference});
  }
} finally {
  await browser.close();
}
const visible = item => item.styles.filter(style => style.at(-1) && style.at(-2));
const [oldRows, newRows] = [before, after].map(dir => JSON.parse(readFileSync(join(dir,"results.json"),"utf8")).records);
const styles = [];
for (const row of oldRows.filter(item => item.styles)) {
  const current = newRows.find(item => item.name === row.name);
  assert.ok(current, "Missing page " + row.name);
  if (JSON.stringify(visible(row)) !== JSON.stringify(visible(current))) styles.push(row.name);
}
console.log(JSON.stringify({compared:baseline.length,additions,changes,styles},null,2));
if (changes.length || styles.length) process.exitCode = 1;
