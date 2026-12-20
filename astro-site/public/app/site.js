import { resumeBackgroundMusic } from '../js/components/floating-music-player.js?v=20260609-flow';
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
    const active = link.dataset.navId === document.body.dataset.page;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  header.querySelectorAll('.is-open').forEach(el => el.classList.remove('is-open'));
  header.querySelector('button').setAttribute('aria-expanded', 'false');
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
  initCreativeContentProtection();
  if (document.body.dataset.page !== 'home') resumeBackgroundMusic();
  pages[document.body.dataset.page]?.(scope.signal);
}
document.addEventListener('astro:page-load', mount);
mount();
