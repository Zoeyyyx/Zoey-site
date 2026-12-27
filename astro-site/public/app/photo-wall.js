import { loadAlbums } from "../js/services/gallery-data.js";
import { createImages } from "../js/services/gallery-images.js";

import { getSiteSetting } from "../js/services/site-settings-service.js";
import { wallEntries, wallKey } from "../js/lib/home-albums.js";

const wheelMaxSpeed = 240;
const wheelDecay = 420;

export async function mountPhotoWall(wall, signal) {
  const images = createImages(signal);
  const track = wall.firstElementChild;
  const original = track.firstElementChild;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const speed = Number(getComputedStyle(wall).getPropertyValue("--photo-speed")) || 12;
  let width = 0, offset = 0, velocity = 0, last = 0, frame = 0, visible = false;
  let wheelBoost = 0;
  let hovering = false, focused = false, drag, suppressClick = false;

  const settle = () => {
    if (width) offset = ((offset % width) + width) % width;
    track.style.transform = `translate3d(${-offset}px,0,0)`;
  };
  function start() {
    if (!wall.inert && !frame && visible && !document.hidden && !signal.aborted && !reduced.matches && width) {
      frame = requestAnimationFrame(tick);
    }
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = last = 0;
  }
  function tick(now) {
    frame = 0;
    const dt = last ? Math.min(50, now - last) : 0;
    last = now;
    wheelBoost *= Math.exp(-dt / wheelDecay);
    if (wheelBoost < .5) wheelBoost = 0;
    const target = drag || focused ? 0 : wheelBoost ? speed + wheelBoost : hovering ? 0 : speed;
    velocity += (target - velocity) * (1 - Math.exp(-dt / 170));
    if (!drag) {
      offset += velocity * dt / 1000;
      settle();
    }
    if (target || velocity > .025) start(); else last = 0;
  }

  let thumbnails;
  function measure() {
    const links = original.children;
    if (!links.length) return;
    width = original.getBoundingClientRect().width;
    if (!width || !wall.clientWidth) return;
    const copies = Math.ceil(wall.clientWidth / width) + 1;
    while (track.children.length > copies) track.lastElementChild.remove();
    while (track.children.length < copies) {
      const duplicate = original.cloneNode(true);
      duplicate.setAttribute("aria-hidden", "true");
      for (const link of duplicate.children) {
        link.tabIndex = -1;
        thumbnails?.observe(link);
      }
      track.append(duplicate);
    }
    settle();
    start();
  }

  const size = new ResizeObserver(measure);
  size.observe(wall);
  size.observe(original);
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) start(); else stop();
  });
  intersection.observe(wall);
  const on = (target, name, listener, options) =>
    target.addEventListener(name, listener, { signal, ...options });
  on(wall, "previewchange", () => {
    if (wall.inert) {
      wheelBoost = 0;
      velocity = 0;
      stop();
    } else start();
  });
  on(document, "visibilitychange", () => document.hidden ? stop() : start());
  on(reduced, "change", () => reduced.matches ? stop() : start());
  on(wall, "pointerenter", e => { if (e.pointerType === "mouse") hovering = true; });
  on(wall, "pointerleave", () => { hovering = false; start(); });
  on(wall, "focusin", e => {
    focused = e.target.matches(":focus-visible");
    if (e.target.parentElement === original && focused) {
      wall.scrollLeft = 0;
      offset = Math.min(e.target.offsetLeft, Math.max(0, width - wall.clientWidth));
      settle();
    }
  });
  on(wall, "focusout", () => { focused = false; start(); });
  on(wall, "wheel", e => {
    if (wall.inert || reduced.matches || focused || !width || drag || e.ctrlKey || !e.cancelable) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (!delta) return;
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? wall.clientWidth : 1;
    wheelBoost = Math.min(wheelMaxSpeed, wheelBoost + Math.abs(delta) * unit);
    start();
  }, { passive: false });
  on(wall, "pointerdown", e => {
    if (!width || drag || e.button !== 0) return;
    suppressClick = false;
    drag = { id: e.pointerId, x: e.clientX, last: e.clientX, moved: false };
  });
  on(wall, "pointermove", e => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.moved && Math.abs(e.clientX - drag.x) < 5) return;
    if (!drag.moved) {
      drag.moved = true;
      wall.setPointerCapture(e.pointerId);
    }
    offset += drag.last - e.clientX;
    drag.last = e.clientX;
    settle();
  });
  function release(e) {
    if (drag?.id !== e.pointerId) return;
    suppressClick = drag.moved;
    drag = undefined;
    start();
  }
  on(window, "pointerup", release);
  on(window, "pointercancel", release);
  on(wall, "lostpointercapture", e => { if (e.target === wall) release(e); });
  on(wall, "click", e => {
    if (suppressClick && e.detail) {
      e.preventDefault();
      e.stopPropagation();
    }
    suppressClick = false;
  }, { capture: true });
  signal.addEventListener("abort", () => {
    stop();
    size.disconnect();
    intersection.disconnect();
  }, { once: true });

  try {
    const [albums, setting] = await Promise.all([
      loadAlbums(signal, { publishedOnly: true }),
      getSiteSetting(wallKey).catch(() => null)
    ]);
    const works = wallEntries(albums, setting);
    if (signal.aborted) return;
    const requested = new Set();
    thumbnails = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting || requested.has(entry.target.dataset.wallIndex)) continue;
        thumbnails.unobserve(entry.target);
        requested.add(entry.target.dataset.wallIndex);
        const index = Number(entry.target.dataset.wallIndex);
        load(index);
      }
    }, { rootMargin: "130px 460px" });
    signal.addEventListener("abort", () => thumbnails.disconnect(), {once:true});

    async function load(index) {
      const {work} = works[index];
      const links = () => track.querySelectorAll('[data-wall-index="' + index + '"]');
      try {
        const url = await images.resolve(work.thumbnail_url);
        const image = new Image();
        image.src = url;
        await image.decode();
        if (signal.aborted) return;
        for (const link of links()) {
          link.style.aspectRatio = image.naturalWidth + "/" + image.naturalHeight;
          link.firstElementChild.src = url;
          link.firstElementChild.style.visibility = "visible";
        }
      } catch {
        for (const link of links()) link.remove();
      }
    }

    works.forEach(({album, work}, index) => {
      if (!work.thumbnail_url || work.thumbnail_url === work.image_url) return;
      const link = document.createElement("a");
      link.href = "gallery.html?" + new URLSearchParams({ album: album.id, photo: work.id });
      link.draggable = false;
      link.dataset.wallIndex = index;
      link.style.aspectRatio = "3/2";
      const img = new Image();
      img.alt = work.title || album.title || "摄影作品";
      img.draggable = false;
      img.style.visibility = "hidden";
      link.append(img);
      original.append(link);
      thumbnails.observe(link);
    });
    measure();
  } catch {
    // Keep the music controls available when the gallery connection is unavailable.
  }
}
