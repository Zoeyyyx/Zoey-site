import { initMusic } from '../js/components/background-music.js';
import { initGlobalHeader } from '../js/components/global-header.js';
import { initSidebarSystem } from '../js/components/sidebar.js';
import { initCreativeContentProtection } from '../js/components/content-protection.js';

let scope;
// Load the destination in parallel with Astro's document. Other routes keep their normal lifecycle.
const prepared = new WeakMap();
document.addEventListener("astro:before-preparation", event => {
  const opening = document.body.dataset.page === "writing" && event.to.pathname.endsWith("/post.html");
  const returning = document.body.dataset.page === "writing-article" && event.to.pathname.endsWith("/writing.html");
  if (!opening && !returning) return;
  const load = event.loader;
  event.loader = async () => {
    const data = import("../js/pages/morph.js")
      .then(module => module.prepare(event, opening)).catch(() => null);
    await load();
    // If the data endpoint stalls, allow the normal loading/error UI to take over.
    let timer;
    const timeout = new Promise(resolve => { timer = setTimeout(resolve, 1600); });
    const next = await Promise.race([data, timeout]);
    clearTimeout(timer);
    if (next && !event.signal.aborted) prepared.set(event.signal, next);
  };
});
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

document.addEventListener('astro:before-swap', event => {
  const next = prepared.get(event.signal);
  if (next && next.page === event.newDocument.body.dataset.page) {
    // Keep the persistent player and header live. Only the article elements move.
    // A skipped native transition rejects ready even though the swap succeeds.
    event.viewTransition.ready.catch(error => {
      if (error.name !== "AbortError") console.error(error);
    });
    event.viewTransition.skipTransition();
    const play = next.capture();
    document.addEventListener("astro:after-swap", () => {
      mount(next);
      play(scope.signal);
    }, { once: true });
  }
  scope?.abort();
  scope = undefined;
  for (const prop of ['image', 'scroll-progress', 'effect-progress']) {
    document.documentElement.style.removeProperty('--home-hero-' + prop);
  }
});
document.addEventListener('astro:after-swap', syncHeader);
function mount(next) {
  if (scope) return;
  scope = new AbortController();
  initGlobalHeader();
  syncHeader();
  initSidebarSystem();
  initCreativeContentProtection(scope.signal);
  initMusic();
  if (next?.section) next.section.mountPage(scope.signal, next);
  else mountSection(document.body.dataset.page, scope.signal).catch(console.error);

}
document.addEventListener('astro:page-load', mount);
mount();

async function mountSection(page, signal) {
  if (page === 'home') {
    const { mountHome } = await import('./home.js');
    if (!signal.aborted) await mountHome(signal);
    return;
  }
  if (page === 'notes' || page === 'gallery') {
    const module = page === 'notes' ? await import('./notes.js') : await import('./gallery.js');
    if (!signal.aborted) (module.mountNotes || module.mountGallery)(signal);
    return;
  }
  const name = {music:'music', writing:'writing', 'writing-article':'post'}[page];
  if (!name) return;
  const section = name === 'post' ? await import('../js/pages/post.js') : name === 'writing' ? await import('../js/pages/writing.js') : await import('../js/pages/music.js');
  if (!signal.aborted) section.mountPage(signal);
}
