import { cpSync, readFileSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Keep the original site read-only. Only copy browser resources, never .env or SQL.
const safeResource = (file) => !/(?:^|[\\/])(?:\.env(?:\.|$)|runtime-config\.local\.js$)/i.test(file);
const root = fileURLToPath(new URL('../../', import.meta.url));
function validateConfig() {
  const config = readFileSync(resolve(root, 'js/lib/runtime-config.js'), 'utf8');
  if (/service_role|sb_secret_/i.test(config)) throw Error('Unexpected private config');
  for (const [, token] of config.matchAll(/eyJ[\w-]+\.([\w-]+)\.[\w-]+/g)) {
    if (JSON.parse(Buffer.from(token, 'base64url')).role !== 'anon') throw Error('Expected anon key');
  }
}

export function legacySync() {
  return {
    name: 'zoey-admin-sync',
    configureServer(server) {
      server.watcher.add(['admin', 'css', 'js'].map(dir => resolve(root, dir)));
      function sync(file) {
        const path = relative(root, file).split(sep).join('/');
        if (!safeResource(path)) return;
        if (!/^(admin|css|js)\/.+\.(html|css|js)$/.test(path)) return;
        if (path === 'js/lib/runtime-config.js') validateConfig();
        cpSync(file, resolve(root, 'astro-site/public', path));
      }
      server.watcher.on('change', sync).on('add', sync);
    }
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  validateConfig();
  for (const path of [
    'admin', 'articles', 'assets', 'audio', 'images', 'css', 'js',
    'post.html', 'doremi.html', 'doremi-app.html'
  ]) {
    cpSync(resolve(root, path), resolve(root, 'astro-site/public', path), { recursive: true, filter: safeResource });
  }
}
