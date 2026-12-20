import { designServer } from './src/dev/design-editor/server.mjs';
import { defineConfig } from 'astro/config';
import { legacySync } from './scripts/legacy.mjs';

export default defineConfig({
  output: 'static',
  vite: { plugins: [legacySync(), designServer()] },
  base: process.env.SITE_BASE || '/',
  trailingSlash: 'never',
  build: { format: 'file', assets: 'astro-static' },
  devToolbar: { enabled: false },
});
