// Astro fingerprints bundled assets. Version the public ES modules and CSS imports too.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

import { inlineHomeStyles } from './home-critical.mjs';
import { commonStyles } from './styles.mjs';

// A BOM inside a concatenated sheet invalidates the next selector or at-rule.
const combined = commonStyles.map(name =>
  readFileSync('dist/css/' + name + '.css', 'utf8').replace(/^\uFEFF/, '')
).join('\n');
writeFileSync('dist/css/site-common.css', combined);

const files = ['app', 'js/admin', 'js/components', 'js/pages', 'js/lib', 'js/services', 'css'].flatMap(dir =>
  readdirSync('dist/' + dir, {recursive:true})
    .filter(name => /\.(js|css)$/.test(name))
    .map(name => 'dist/' + dir + '/' + name)
).sort();
files.push('dist/js/main.js');
const hash = createHash('sha256');
for (const file of files) hash.update(readFileSync(file));
const version = '?v=' + hash.digest('hex').slice(0, 12);
function rewrite(file, pattern) {
  const original = readFileSync(file, 'utf8');
  const updated = original.replace(pattern, '$1' + version);
  if (updated !== original) writeFileSync(file, updated);
}
for (const file of files) {
  if (file.endsWith('.css')) {
    rewrite(file, /(@import\s+url\(["'][^"']+?\.css)(?:\?[^"']*)?/g);
  } else {
    rewrite(file, /((?:from\s+|import\()["']\.[^;\n]*?\.js)(?:\?[^"']*)?(?=["'])/g);
  }
}
for (const name of readdirSync('dist').filter(name => name.endsWith('.html'))) {
  rewrite('dist/' + name, /((?:src|href)="[^"]*?\/(?:app\/site\.(?:css|js)|css\/[^"]+?\.css|js\/lib\/runtime-config\.js))(?=")/g);
}

for (const folder of ['admin', 'articles']) {
  for (const name of readdirSync('dist/' + folder).filter(name => name.endsWith('.html'))) {
    rewrite('dist/' + folder + '/' + name, /((?:src|href)="\.\.\/(?:css|js)\/[^"]+?\.(?:css|js))(?:\?[^"]*)?(?=")/g);
  }
}

inlineHomeStyles();
