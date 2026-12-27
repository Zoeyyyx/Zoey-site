import { readdirSync, readFileSync, statSync } from "node:fs";
import assert from "node:assert/strict";
import { parse } from "ultrahtml";
import { querySelectorAll } from "ultrahtml/selector";

const base = new URL((process.env.SITE_BASE || "/Zoey-site/").replace(/\/?$/, "/"), "http://localhost");
const files = readdirSync("dist", {recursive:true}).map(f => f.replaceAll("\\","/"))
  .filter(f => statSync("dist/"+f).isFile());
assert.ok(readFileSync("dist/css/site-common.css","utf8").includes("@font-face"));
assert.doesNotMatch(readFileSync("dist/css/site-common.css","utf8"), /\uFEFF/);
const known = new Set(files);
const errors = [];
let checked = 0;
function check(file, path) {
  if (!path || path.startsWith("#")) return;
  const url = new URL(path, new URL(file, base));
  if (url.origin !== base.origin) return;
  const target = decodeURIComponent(url.pathname.slice(base.pathname.length));
  if (!url.pathname.startsWith(base.pathname) || !known.has(target.endsWith("/") || !target ? target+"index.html" : target))
    errors.push([file,url.pathname]);
  checked++;
}
for (const file of files) {
  assert.doesNotMatch(file, /(^|\/)(\.env\b|runtime-config\.local\.js$)|\.sql$/i);
  if (file.endsWith(".html")) {
    const doc = parse(readFileSync("dist/"+file,"utf8"));
    for (const el of querySelectorAll(doc,"[href], [src]")) {
      check(file, el.attributes.href);
      check(file, el.attributes.src);
    }
  } else if (/^(app|js)\/.*\.js$/.test(file)) {
    const source = readFileSync("dist/"+file,"utf8");
    for (const [,path] of source.matchAll(/(?:from\s+|import\s*\(?\s*)["'](\.[^"']+\.js(?:\?[^"']*)?)["']/g)) check(file,path);
  } else if (file.endsWith(".css")) {
    for (const [,path] of readFileSync("dist/"+file,"utf8").matchAll(/url\(\s*["']?([^"')\s]+)["']?\s*\)/g)) check(file,path);
  }
}
console.log(checked,"local references checked");
assert.ok(checked > 0);
assert.deepEqual(errors,[]);
