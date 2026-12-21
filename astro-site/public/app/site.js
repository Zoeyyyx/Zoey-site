import { initMusic } from '../js/components/background-music.js';
import { initGlobalHeader } from '../js/components/global-header.js';
import { initSidebarSystem } from '../js/components/sidebar.js';
import { initCreativeContentProtection } from '../js/components/content-protection.js';
import { mountHome } from './home.js';
import { mountNotes } from './notes.js';
import { mountGallery } from './gallery.js';

const pages = { home: mountHome, notes: mountNotes, gallery: mountGallery };

let scope;
function syncHeader() {
  const header = document.querySelector('.global-header');
  for (const link of header.querySelectorAll('[data-nav-id]')) {
    const active = link.dataset.navId === document.body.dataset.navActive;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  header.querySelectorAll('.is-open').forEach(el => el.classList.remove('is-open'));
  header.querySelector('.global-header-menu').setAttribute('aria-expanded', 'false');
}

document.addEventListener('astro:before-swap', () => {
  scope?.abort();
  scope = undefined;
  for (const prop of ['image', 'scroll-progress', 'effect-progress']) {
    document.documentElement.style.removeProperty('--home-hero-' + prop);
  }
});
document.addEventListener('astro:after-swap', syncHeader);
function mount() {
  if (scope) return;
  scope = new AbortController();
  initGlobalHeader();
  syncHeader();
  initSidebarSystem();
  initCreativeContentProtection(scope.signal);
  initMusic();
  mountSection(document.body.dataset.page, scope.signal).catch(console.error);
  pages[document.body.dataset.page]?.(scope.signal);
}
document.addEventListener('astro:page-load', mount);
mount();

async function mountSection(page, signal) {
  const name = {music:'music', writing:'writing', 'writing-article':'post'}[page];
  if (!name) return;
  const section = await import('../js/pages/' + name + '.js');
  if (!signal.aborted) section.mountPage(signal);
}
