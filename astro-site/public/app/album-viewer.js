const formatNumber = (value) => String(value).padStart(2, '0');

export function createAlbumViewer(root, { signal, images, onBack, onPhotoChange }) {
  const back = root.querySelector('[data-viewer-back]');
  const counter = root.querySelector('[data-viewer-counter]');
  const fullscreen = root.querySelector('[data-viewer-fullscreen]');
  const fullscreenDialog = root.nextElementSibling;
  const display = root.querySelector('[data-viewer-display]');
  const photos = root.querySelector('[data-viewer-photos]');
  const previous = root.querySelector('[data-viewer-prev]');
  const next = root.querySelector('[data-viewer-next]');
  const filmstrip = root.querySelector('[data-viewer-filmstrip]');
  const notice = root.querySelector('[data-viewer-notice]');
  const message = root.querySelector('[data-viewer-message]');
  const retry = root.querySelector('[data-viewer-retry]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const cache = new Map();
  let works = [];
  let thumbs = [];
  let selected = -1;
  let requested = -1;
  let requestVersion = 0;
  let currentLayer;
  let transition;
  let gesture;
  let touchMoved = false;
  let thumbnailObserver;

  function setNotice(text = '', canRetry = false) {
    notice.hidden = !text;
    notice.toggleAttribute('data-over-photo', Boolean(currentLayer));
    message.textContent = text;
    retry.hidden = !canRetry;
  }

  function refreshControls() {
    counter.value = `${formatNumber(selected + 1)} / ${formatNumber(works.length)}`;
    previous.disabled = requested <= 0;
    next.disabled = requested >= works.length - 1;
  }

  const isFullscreen = () => document.fullscreenElement === root || fullscreenDialog.open;

  function syncFullscreen() {
    const active = isFullscreen();
    const label = active ? '退出全屏' : '进入全屏';
    fullscreen.setAttribute('aria-label', label);
    fullscreen.title = label;
    root.querySelector('[data-fullscreen-enter]').toggleAttribute('data-inactive', active);
    root.querySelector('[data-fullscreen-exit]').toggleAttribute('data-inactive', !active);
  }

  let dockPosition = 0;
  let dockFrame = 0;
  let dockWidth = 0;
  const scales = [1, 0.76, 0.58, 0.46, 0.4];

  function drawDock(position) {
    dockPosition = position;
    const centers = [];
    const sizes = thumbs.map((_, i) => {
      const distance = Math.min(4, Math.abs(i - position));
      const step = Math.floor(distance);
      return scales[step] + ((scales[step + 1] ?? scales[step]) - scales[step]) * (distance - step);
    });
    sizes.forEach((size, i) => {
      centers[i] = i ? centers[i - 1] + dockWidth * (size + sizes[i - 1]) / 2 + 8 : 0;
    });
    const left = Math.floor(position);
    const center = centers[left] + ((centers[left + 1] ?? centers[left]) - centers[left]) * (position - left);
    thumbs.forEach(({ button }, i) => {
      button.style.transform = `translate(-50%, -50%) translateX(${centers[i] - center}px) scale(${sizes[i]})`;
      button.style.opacity = 0.6 + 0.4 * sizes[i];
    });
  }

  function resizeDock() {
    const availableWidth = Math.max(102, (filmstrip.clientWidth - 48) / 4.6);
    filmstrip.style.setProperty('--dock-width', availableWidth + 'px');
    dockWidth = thumbs[0]?.button.offsetWidth ?? 0;
    drawDock(dockPosition);
  }
  const resizeObserver = new ResizeObserver(resizeDock);
  resizeObserver.observe(filmstrip);
  signal.addEventListener('abort', () => resizeObserver.disconnect(), { once: true });

  function centerThumb(index) {
    cancelAnimationFrame(dockFrame);
    const start = dockPosition;
    if (motion.matches || start === index) return drawDock(index);
    const began = performance.now();
    function frame(now) {
      const t = Math.min(1, Math.max(0, (now - began) / 320));
      drawDock(index + (start - index) * (1 - t) ** 3);
      if (t < 1) dockFrame = requestAnimationFrame(frame);
    }
    dockFrame = requestAnimationFrame(frame);
  }

  function setThumbnailSource(thumb, url) {
    const img = new Image();
    img.alt = '';
    img.decoding = 'async';
    img.draggable = false;
    img.setAttribute('fetchpriority', 'low');
    img.addEventListener('error', () => {
      img.replaceWith(thumb.placeholder);
      thumb.hasSource = false;
    }, { once: true });
    images.resolve(url).then((src) => {
      if (thumb.button.isConnected) img.src = src;
    }).catch(() => {
      img.replaceWith(thumb.placeholder);
      thumb.hasSource = false;
    });
    thumb.button.replaceChildren(img);
    thumb.hasSource = true;
  }

  function createFilmstrip() {
    const observer = new IntersectionObserver((entries) => {
      if (thumbnailObserver !== observer) return;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const index = Number(entry.target.dataset.viewerIndex);
        const thumb = thumbs[index];
        if (!thumb.hasSource) setThumbnailSource(thumb, works[index].thumbnail_url);
        observer.unobserve(entry.target);
      }
    }, { root: filmstrip, rootMargin: '0px 60px' });
    thumbnailObserver = observer;

    works.forEach((work, index) => {
      const button = document.createElement('button');
      const placeholder = document.createElement('span');
      button.type = 'button';
      button.dataset.viewerIndex = String(index);
      button.setAttribute('aria-label', work.title ? `第 ${index + 1} 张 · ${work.title}` : `第 ${index + 1} 张`);
      placeholder.className = 'viewer-thumb-placeholder';
      button.append(placeholder);
      filmstrip.append(button);
      thumbs.push({ button, placeholder, hasSource: false });
      if (work.thumbnail_url && work.thumbnail_url !== work.image_url) thumbnailObserver.observe(button);
    });
  }

  function imageFor(index, priority) {
    const work = works[index];
    const thumb = thumbs[index];
    const url = work.image_url || work.thumbnail_url;
    let resource = cache.get(url);
    if (!resource) {
      const image = new Image();
      image.decoding = 'async';
      image.draggable = false;
      image.fetchPriority = priority;
      const ready = images.resolve(url).then((src) => {
        if (cache.get(url) !== resource) throw new Error('已切换画册');
        image.src = src;
        return image.decode();
      });
      resource = { image, ready };
      cache.set(url, resource);
      resource.ready.catch(() => {
        if (cache.get(url) === resource) {
          cache.delete(url);
          images.release(url);
        }
      });
    } else if (priority === 'high') {
      resource.image.fetchPriority = 'high';
    }
    return resource.ready.then(() => {
      if (thumbs[index] === thumb && !thumb.hasSource) {
        setThumbnailSource(thumb, work.thumbnail_url || url);
      }
      return resource.image;
    });
  }

  function pruneCache() {
    const nearby = works.slice(Math.max(0, selected - 2), selected + 3);
    const retained = new Set(nearby.map(work => work.image_url || work.thumbnail_url));
    for (const [url, resource] of cache) {
      if (retained.has(url) || !resource.image.naturalWidth) continue;
      if (!resource.image.complete) resource.image.removeAttribute('src');
      cache.delete(url);
      // Keep compressed Blobs until close so revisiting a photo avoids a download.
    }
  }

  function present(image) {
    if (currentLayer?.firstChild === image) return;
    transition?.finish();
    const outgoing = currentLayer;
    const incoming = document.createElement('div');
    incoming.className = 'viewer-photo';
    incoming.append(image);
    photos.append(incoming);
    currentLayer = incoming;

    if (!outgoing) return;
    outgoing.inert = true;
    if (motion.matches) {
      outgoing.remove();
      return;
    }
    transition = incoming.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
    transition.onfinish = () => outgoing.remove();
  }

  async function showPhoto(index, force = false) {
    if (index < 0 || index >= works.length || (index === requested && !force)) return;

    const version = ++requestVersion;
    requested = index;
    refreshControls();
    photos.setAttribute('aria-busy', 'true');
    setNotice(currentLayer ? '' : '正在载入…');
    try {
      const image = await imageFor(index, 'high');
      if (version !== requestVersion) return;

      image.alt = works[index].title || `第 ${index + 1} 张作品`;
      present(image);
      thumbs[selected]?.button.removeAttribute('aria-current');
      selected = index;
      refreshControls();
      thumbs[selected].button.setAttribute('aria-current', 'true');
      centerThumb(selected);
      setNotice();
      onPhotoChange(index);
      pruneCache();
      for (const adjacent of [index - 1, index + 1]) {
        if (works[adjacent]) imageFor(adjacent, 'low').catch(() => {});
      }
    } catch {
      if (version !== requestVersion) return;
      setNotice('图片暂时无法加载。', true);
    } finally {
      if (version === requestVersion) photos.removeAttribute('aria-busy');
    }
  }

  function reset() {
    requestVersion++;
    cancelAnimationFrame(dockFrame);
    dockPosition = 0;
    wheel = null;
    thumbnailObserver?.disconnect();
    thumbnailObserver = undefined;
    transition?.cancel();
    transition = undefined;
    for (const { image } of cache.values()) {
      if (!image.complete) image.removeAttribute('src');
    }
    cache.clear();
    images.retain(new Set([...document.querySelectorAll('[data-cover-path]')].map(el => el.dataset.coverPath)));
    currentLayer = undefined;
    gesture = undefined;
    selected = requested = -1;
    works = [];
    thumbs = [];
    photos.replaceChildren();
    photos.removeAttribute('aria-busy');
    filmstrip.replaceChildren();
    filmstrip.scrollLeft = 0;
    setNotice();
  }

  function open(album, focusToolbar, photoIndex = 0) {
    reset();
    works = album.works.filter(work => work.image_url || work.thumbnail_url);
    root.hidden = false;
    refreshControls();
    if (works.length) {
      createFilmstrip();
      resizeDock();
      showPhoto(Math.min(photoIndex, works.length - 1));
    } else {
      setNotice('这本画册暂无可浏览的作品。');
    }
    if (focusToolbar) back.focus({ preventScroll: true });
  }

  function exitFullscreen() {
    if (fullscreenDialog.open) {
      fullscreenDialog.before(root);
      fullscreenDialog.close();
      syncFullscreen();
      return;
    }
    if (document.fullscreenElement === root) return document.exitFullscreen().catch(() => {});
  }

  function close() {
    exitFullscreen();
    root.hidden = true;
    reset();
  }

  fullscreen.hidden = !fullscreenDialog.showModal && (!root.requestFullscreen || !document.fullscreenEnabled);
  fullscreen.addEventListener('click', async () => {
    if (isFullscreen()) {
      await exitFullscreen();
      fullscreen.focus({ preventScroll: true });
      return;
    }
    if (document.fullscreenEnabled && root.requestFullscreen) {
      try {
        await root.requestFullscreen();
        return;
      } catch {}
    }
    if (root.hidden || signal.aborted || fullscreenDialog.open || !fullscreenDialog.showModal) return;
    fullscreenDialog.showModal();
    fullscreenDialog.append(root);
    fullscreen.focus({ preventScroll: true });
    syncFullscreen();
    if (selected >= 0) centerThumb(selected);
  }, { signal });
  fullscreenDialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (fullscreenDialog.open) {
      exitFullscreen();
      fullscreen.focus({ preventScroll: true });
    }
  }, { signal });
  document.addEventListener('fullscreenchange', () => {
    syncFullscreen();
    if (!root.hidden && selected >= 0) centerThumb(selected);
  }, { signal });
  back.addEventListener('click', onBack, { signal });
  root.addEventListener('click', (event) => {
    if (event.detail === 0 || touchMoved || event.target.closest('button, .viewer-notice')) return;

    // The image element fills the stage, including the empty space around object-fit: contain.
    const image = currentLayer?.firstElementChild;
    if (image?.naturalWidth && image.naturalHeight) {
      const bounds = image.getBoundingClientRect();
      const scale = Math.min(bounds.width / image.naturalWidth, bounds.height / image.naturalHeight);
      const halfWidth = image.naturalWidth * scale / 2;
      const halfHeight = image.naturalHeight * scale / 2;
      const centerX = bounds.left + bounds.width / 2;
      const centerY = bounds.top + bounds.height / 2;
      if (Math.abs(event.clientX - centerX) <= halfWidth &&
          Math.abs(event.clientY - centerY) <= halfHeight) return;
    }
    onBack();
  }, { signal });
  previous.addEventListener('click', () => showPhoto(requested - 1), { signal });
  next.addEventListener('click', () => showPhoto(requested + 1), { signal });
  retry.addEventListener('click', () => showPhoto(requested, true), { signal });
  filmstrip.addEventListener('click', (event) => {
    const button = event.target.closest('[data-viewer-index]');
    if (button) showPhoto(Number(button.dataset.viewerIndex));
  }, { signal });
  let wheel = null;
  root.addEventListener('wheel', (event) => {
    if (event.ctrlKey || event.metaKey || !works.length) return;
    event.preventDefault();
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const magnitude = Math.abs(delta);
    if (!magnitude) return;
    const direction = Math.sign(delta);
    const now = performance.now();
    const gap = wheel ? now - wheel.time : Infinity;
    if (!wheel || gap > 145 || direction !== wheel.direction) {
      wheel = { direction, sum: 0, fired: false, last: 0, time: now };
    }
    const detent = event.deltaMode !== 0 || (magnitude >= 100 &&
      (magnitude % 100 === 0 || magnitude % 120 === 0) && (!wheel.last || magnitude === wheel.last));
    if (wheel.fired && gap > 35 && magnitude >= 8 && magnitude > wheel.last * 1.8) {
      wheel.sum = 0;
      wheel.fired = false;
    }
    wheel.sum += magnitude;
    wheel.last = magnitude;
    wheel.time = now;
    if (!detent && (wheel.fired || wheel.sum < 24)) return;
    wheel.fired = true;
    root.dataset.wheelUsed = '';
    showPhoto(requested + direction);
  }, { passive: false, signal });
  root.addEventListener('pointerdown', () => { touchMoved = false; }, { capture: true, signal });
  display.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch' || !event.isPrimary || event.target.closest('button')) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
    display.setPointerCapture(event.pointerId);
  }, { signal });
  display.addEventListener('pointerup', (event) => {
    if (event.pointerId !== gesture?.id) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    gesture = undefined;
    touchMoved = Math.hypot(dx, dy) > 10;
    if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.3) showPhoto(requested + (dx > 0 ? -1 : 1));
  }, { signal });
  display.addEventListener('pointercancel', () => { gesture = undefined; }, { signal });
  document.addEventListener('keydown', (event) => {
    if (root.hidden || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (isFullscreen()) {
        exitFullscreen();
        fullscreen.focus({ preventScroll: true });
      } else onBack();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showPhoto(requested + (event.key === 'ArrowRight' ? 1 : -1));
    }
  }, { signal });
  signal.addEventListener('abort', close, { once: true });

  return { open, close };
}
