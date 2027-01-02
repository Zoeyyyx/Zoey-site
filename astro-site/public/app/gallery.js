import { createImages } from '../js/services/gallery-images.js';
import { getCurrentUser, onAuthStateChange } from '../js/lib/auth.js';
import { escapeHtml } from '../js/lib/utils.js';
import { createAlbumViewer } from './album-viewer.js';
import { loadAlbums } from '../js/services/gallery-data.js';

const controls = [
  ['model', '相机'], ['lens', '镜头'], ['focalLength', '焦距'], ['aperture', '光圈'],
  ['shutter', '快门'], ['iso', 'ISO'],
];
const dateIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5m10-5v5M3 10h18m-13 4h1m3 0h1m3 0h1m-9 3h1m3 0h1"/></svg>';
const pinIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>';
const number = (index) => String(index).padStart(2, '0');

function renderDetail(album) {
  if (!album) return '';

  const { title, series, date, location, essay, description, camera } = album;
  const rows = controls
    .filter(([key]) => camera?.[key] != null && camera[key] !== '')
    .map(([key, label]) => `<div><dt>${label}</dt><dd>${escapeHtml(String(camera[key]))}</dd></div>`);

  return `
    ${series ? `<p class="album-series">${escapeHtml(series)}</p>` : ''}
    <h2>${escapeHtml(title)}</h2>
    ${date || location ? `<div class="album-meta">
      ${date ? `<p>${dateIcon}<time datetime="${escapeHtml(date)}">${escapeHtml(date.replaceAll('-', '.'))}</time></p>` : ''}
      ${location ? `<p>${pinIcon}<span>${escapeHtml(location)}</span></p>` : ''}
    </div>` : ''}
    ${rows.length ? `<section><h3>拍摄参数</h3><dl>${rows.join('')}</dl></section>` : ''}
    ${description ? `<details><summary>作品说明</summary><p class="album-essay">${escapeHtml(description)}</p></details>` : ''}
    ${essay ? `<details><summary>随笔</summary><p class="album-essay">${escapeHtml(essay)}</p></details>` : ''}
  `;
}

const coverColors = new Map();

function coverColor(image, path) {
  if (coverColors.has(path)) return coverColors.get(path);

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 24;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  let pixels;
  try {
    context.drawImage(image, 0, 0, 24, 24);
    pixels = context.getImageData(0, 0, 24, 24).data;
  } catch {
    return null;
  }

  const bins = Array(12).fill(0);
  let chromaTotal = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const [red, green, blue] = pixels.subarray(i, i + 3);
    const max = Math.max(red, green, blue);
    const min = Math.min(red, green, blue);
    const chroma = max - min;
    if (chroma < 15 || max < 40) continue;

    let hue = (green - blue) / chroma;
    if (max === green) hue = 2 + (blue - red) / chroma;
    if (max === blue) hue = 4 + (red - green) / chroma;
    const index = Math.round((hue + 6) * 2) % bins.length;
    const weight = Math.min(chroma, 80) / 80;
    bins[index] += weight;
    chromaTotal += weight;
  }

  let x = 0;
  let y = 0;
  if (chromaTotal >= 12) {
    const peak = bins.indexOf(Math.max(...bins));
    for (const offset of [-1, 0, 1]) {
      const i = (peak + offset + bins.length) % bins.length;
      const angle = i * Math.PI / 6;
      x += Math.cos(angle) * bins[i];
      y += Math.sin(angle) * bins[i];
    }
  }
  const hue = Math.round(Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  const color = x || y ? `hsl(${hue} 50% 85%)` : 'var(--surface-light)';
  if (coverColors.size >= 128) coverColors.delete(coverColors.keys().next().value);
  coverColors.set(path, color);
  return color;
}

function createCover(album, observer) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'album-hit';
  button.dataset.albumCover = album.id;
  button.innerHTML = `
    <span class="album-mat">
      <span class="album-cover-heading">
        <span class="album-cover-title">${escapeHtml(album.title)}</span>
        <span class="album-cover-number">No.${escapeHtml(album.series_number || number(album.position))}</span>
      </span>
      <span class="album-art" aria-hidden="true"></span>
    </span>`;
  const mat = button.querySelector('.album-mat');
  if (album.binding_color && CSS.supports('color', album.binding_color)) {
    mat.style.setProperty('--album-mat-color', `color-mix(in oklab, ${album.binding_color} 24%, var(--surface-subtle))`);
  }

  const art = button.querySelector('.album-art');
  if (album.crop) {
    art.style.backgroundImage = `url("${album.coverUrl}")`;
    art.style.backgroundSize = album.crop.size;
    art.style.backgroundPosition = album.crop.position;
  } else if (album.coverUrl) {
    const image = new Image();
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    image.draggable = false;
    image.style.objectPosition = (album.cover_position_x ?? 50) + '% ' + (album.cover_position_y ?? 50) + '%';
    image.dataset.coverPath = album.coverUrl;
    image.dataset.fallback = album.coverFallback || '';
    art.append(image);
    observer.observe(image);
  }
  return button;
}

export async function mountGallery(signal) {
  const page = document.querySelector('[data-album-page]');
  const stage = page.querySelector('[data-album-stage]');
  const grid = page.querySelector('[data-album-grid]');
  const catalog = page.querySelector('[data-album-catalog]');
  const detail = page.querySelector('[data-album-detail]');
  const count = page.querySelector('[data-album-count]');
  const status = page.querySelector('[data-album-status]');
  const filters = page.querySelectorAll('[data-album-filter]');
  const state = { albumId: null, photoIndex: 0, category: 'all', gridScrollTop: 0 };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const covers = new Map();
  const entries = new Map();
  let albums = [];
  let previewTimer;
  let ignoreHoverUntil = 0;
  const images = createImages(signal);
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const img = entry.target;
      observer.unobserve(img);
      loadCover(img);
    }
  }, { rootMargin: '100px' });

  async function loadCover(img) {
    for (const path of new Set([img.dataset.coverPath, img.dataset.fallback])) {
      if (!path || !img.isConnected) continue;
      try {
        const source = await images.resolve(path);
        if (!img.isConnected) return;
        const external = /^https?:/.test(source) && new URL(source).origin !== location.origin;
        if (external && path === img.dataset.coverPath) {
          img.crossOrigin = 'anonymous';
        }
        img.src = source;
        try {
          await img.decode();
        } catch (error) {
          if (!img.hasAttribute('crossorigin')) throw error;
          img.removeAttribute('src');
          img.removeAttribute('crossorigin');
          img.src = source;
          await img.decode();
        }
        if (!img.isConnected) return;
        const mat = img.closest('.album-mat');
        if (path === img.dataset.coverPath) {
          const color = coverColor(img, path);
          if (color) mat.style.setProperty('--album-mat-color', color);
        }
        mat.dataset.ready = '';
        return;
      } catch {
        img.removeAttribute('crossorigin');
        img.removeAttribute('src');
      }
    }
    if (img.isConnected) {
      img.closest('.album-mat').style.removeProperty('--album-mat-color');
      img.remove();
    }
  }

  const routeKey = crypto.randomUUID();
  const fixedColumns = matchMedia('(min-width: 1281px)');
  const gridScrollTop = () => fixedColumns.matches ? stage.scrollTop : window.scrollY;
  function restoreGridScroll(top) {
    (fixedColumns.matches ? stage : window).scrollTo({ top, behavior: 'instant' });
  }
  function route(id) {
    const url = new URL(location.href);
    url.searchParams.delete('photo');
    if (id) url.searchParams.set('album', id);
    else url.searchParams.delete('album');
    const snapshot = { ...history.state, galleryKey: routeKey, category: state.category,
      selectedAlbum: state.albumId, gridTop: state.gridScrollTop };
    history.replaceState(snapshot, '');
    history.pushState(snapshot, '', url);
  }
  const viewer = createAlbumViewer(page.querySelector('[data-album-viewer]'), {
    signal, images,
    onBack: () => { route(null); returnToGrid(); },
    onPhotoChange: (index) => { state.photoIndex = index; },
  });

  function openViewer(album, focusToolbar, navigate = true, photoId) {
    clearTimeout(previewTimer);
    status.hidden = true;
    const inViewer = page.hasAttribute('data-viewer');
    if (inViewer && album.id === state.albumId) return;
    select(album);

    if (!inViewer) {
      state.gridScrollTop = navigate ? gridScrollTop() : history.state?.gridTop ?? 0;
      page.setAttribute('data-viewer', '');
      grid.hidden = true;
      stage.setAttribute('aria-label', '画册作品浏览');
    }
    if (navigate) route(album.id);
    state.photoIndex = Math.max(0, album.works.findIndex(work => work.id === photoId));
    viewer.open(album, focusToolbar, state.photoIndex);
    if (fixedColumns.matches) {
      stage.scrollTop = 0;
    } else {
      stage.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }

  function returnToGrid() {
    viewer.close();
    page.removeAttribute('data-viewer');
    stage.setAttribute('aria-label', '画册总览');
    ignoreHoverUntil = performance.now() + 250;
    grid.hidden = false;
    covers.get(state.albumId)?.focus({ preventScroll: true });
    restoreGridScroll(state.gridScrollTop);
  }

  function select(album, revealEntry = false) {
    if (state.albumId === album?.id) return;
    for (const button of [covers.get(state.albumId), entries.get(state.albumId)]) {
      button?.removeAttribute('aria-current');
    }
    state.albumId = album?.id ?? null;
    state.photoIndex = 0;
    for (const button of [covers.get(state.albumId), entries.get(state.albumId)]) {
      button?.setAttribute('aria-current', 'true');
    }
    detail.innerHTML = renderDetail(album);
    detail.scrollTop = 0;

    if (revealEntry && matchMedia('(min-width: 981px)').matches) {
      entries.get(state.albumId)?.scrollIntoView({ block: 'nearest' });
    }
  }

  function render() {
    clearTimeout(previewTimer);
    const visible = albums.filter(album => state.category === 'all' || album.category === state.category);
    const selected = visible.find(album => album.id === state.albumId) ?? visible[0];
    observer.disconnect();
    images.retain(new Set(visible.map(album => album.coverUrl)));
    grid.replaceChildren();
    catalog.replaceChildren();
    covers.clear();
    entries.clear();
    count.textContent = number(visible.length);
    status.textContent = visible.length ? '' : '这个分类下还没有已发布的画册。';
    status.hidden = Boolean(visible.length);
    state.albumId = null;
    detail.replaceChildren();

    for (const album of visible) {
      const cover = createCover(album, observer);
      const item = document.createElement('li');
      const entry = document.createElement('button');
      entry.type = 'button';
      entry.innerHTML = `<span>${number(album.position)}</span><span>${escapeHtml(album.title)}</span>`;
      item.append(entry);
      covers.set(album.id, cover);
      entries.set(album.id, entry);
      grid.append(cover);
      catalog.append(item);

      cover.addEventListener('pointerenter', (event) => {
        if (event.pointerType !== 'mouse' || performance.now() < ignoreHoverUntil) return;
        clearTimeout(previewTimer);
        previewTimer = setTimeout(() => select(album, true), 140);
      });
      cover.addEventListener('pointerleave', () => clearTimeout(previewTimer));
      cover.addEventListener('focus', () => {
        if (cover.matches(':focus-visible')) {
          clearTimeout(previewTimer);
          select(album, true);
        }
      });
      cover.addEventListener('click', () => openViewer(album, true));
      entry.addEventListener('click', () => {
        clearTimeout(previewTimer);
        if (page.hasAttribute('data-viewer')) {
          openViewer(album, false);
          return;
        }
        select(album);
        cover.scrollIntoView({ block: 'nearest', behavior: motion.matches ? 'instant' : 'smooth' });
      });
    }
    if (selected) select(selected);
  }

  signal.addEventListener('abort', () => clearTimeout(previewTimer), { once: true });

  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  function restore(event) {
    if (event && event.state?.galleryKey !== routeKey) return;
    event?.stopImmediatePropagation();
    const id = new URLSearchParams(location.search).get('album');
    const album = albums.find((entry) => entry.id === id);
    const category = history.state?.category || 'all';
    if (category !== state.category) {
      state.category = category;
      for (const filter of filters) filter.setAttribute('aria-pressed', String(filter.dataset.albumFilter === category));
      render();
    }
    state.gridScrollTop = history.state?.gridTop ?? 0;
    if (album) {
      openViewer(album, false, false, new URLSearchParams(location.search).get("photo"));
    } else {
      const selected = albums.find(entry => entry.id === history.state?.selectedAlbum);
      if (selected && covers.has(selected.id)) select(selected);
      if (page.hasAttribute('data-viewer')) returnToGrid();
      else if (history.state?.gridTop != null) restoreGridScroll(state.gridScrollTop);
      if (id) {
        status.hidden = false;
        status.textContent = '画册不存在或暂无访问权限。';
      }
    }
  }
  try {
    const fixture = page.dataset.fixture;
    const source = fixture && new URLSearchParams(location.search).get('albums') === 'demo'
      ? (await import(fixture)).albums
      : await loadAlbums(signal);
    if (signal.aborted) return;
    albums = source.map((album, index) => ({ ...album, position: index + 1 }));
    for (const filter of filters) {
      filter.addEventListener('click', () => {
        if (state.category === filter.dataset.albumFilter) return;
        if (page.hasAttribute('data-viewer')) { route(null); returnToGrid(); }
        state.category = filter.dataset.albumFilter;
        for (const option of filters) option.setAttribute('aria-pressed', String(option === filter));
        render();
        filter.focus({ preventScroll: true });
      }, { signal });
    }
    render();
    history.replaceState({ ...history.state, galleryKey: routeKey }, '');
    window.addEventListener('popstate', restore, { capture: true, signal });
    restore();
    if (albums.some(album => album.preview)) {
      const userId = (await getCurrentUser())?.id;
      if (signal.aborted) return;
      const { data } = onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT' || (event === 'SIGNED_IN' && session?.user.id !== userId)) location.reload();
      });
      window.addEventListener('pageshow', event => {
        if (event.persisted) location.reload();
      }, { signal });
      signal.addEventListener('abort', () => data.subscription.unsubscribe(), { once: true });
    }
  } catch (error) {
    if (signal.aborted) return;
    status.textContent = '画册暂时无法加载。';
    console.error('Unable to load gallery albums', error);
  }
}
