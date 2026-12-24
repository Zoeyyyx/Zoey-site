import { stripHtml } from "../js/lib/utils.js";

const settings = {
  dwell: 150, reset: 800, fade: 220,
  tolerance: 12, history: 110, rest: 130,
  speeds: [23, 18, 25, 20], starts: [.06, .35, .14, .26], inertia: 95, noteLimits: [20, 27, 23, 30, 25, 28], noteGap: 42, wheelBoost: 110, boostDecay: 420
};

// Each renderer returns a populated layer, or null to keep the mounted photo wall.
const renderers = {
  notes: ({ notes }, signal) => noteStream(notes, signal),
  music: ({ musicItems }) => null,
  writing: ({ posts }) => null,
  explore: ({ tools, friends, bookmarks }) => null
};

function noteStream(notes, signal) {
  const layer = document.createElement("div");
  layer.className = "preview-notes";
  let cursor = 0;
  let serial = 0;

  function nextNote() {
    for (let scanned = 0; scanned < notes.length; scanned++) {
      const note = notes[cursor];
      cursor = (cursor + 1) % notes.length;
      if (!note.is_published || !note.id) continue;
      const text = stripHtml(note.content) || note.title;
      if (!text) continue;
      const characters = Array.from(text);
      const limit = settings.noteLimits[serial++ % settings.noteLimits.length];
      const link = document.createElement("a");
      const span = document.createElement("span");
      span.textContent = characters.length > limit
        ? characters.slice(0, limit).join("").trimEnd() + "……" : text;
      link.href = "notes.html?" + new URLSearchParams({ note: note.id });
      link.append(span);
      return link;
    }
    return null;
  }

  const rows = settings.speeds.flatMap((speed, index) => {
    const link = nextNote();
    if (!link) return [];
    const lane = document.createElement("div");
    lane.className = "preview-notes__lane";
    lane.append(link);
    layer.append(lane);
    return [{ lane, speed, start: settings.starts[index], velocity: 0,
      items: [{ link, x: null }] }];
  });
  if (!rows.length) return null;
  animateNotes(layer, rows, nextNote, signal);
  return layer;
}

function animateNotes(layer, rows, nextNote, signal) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let frame, last, width, boost = 0;
  function layout(row) {
    let nextX = row.items[0]?.x ?? width * row.start;
    for (const item of row.items) {
      item.x = nextX;
      item.width = item.link.offsetWidth;
      nextX += item.width + settings.noteGap;
      item.link.style.transform = "translateX(" + item.x + "px)";
    }
    row.end = nextX;
  }
  function measure() {
    width = layer.clientWidth;
    for (const row of rows) layout(row);
  }
  function tick(now) {
    const dt = Math.min(50, now - last);
    last = now;
    boost *= Math.exp(-dt / settings.boostDecay);
    for (const row of rows) {
      const target = row.lane.querySelector("a:hover, a:focus-visible") ? 0 : row.speed + boost;
      row.velocity += (target - row.velocity) * (1 - Math.exp(-dt / settings.inertia));
      const delta = row.velocity * dt / 1000;
      row.end -= delta;
      for (const item of row.items) {
        item.x -= delta;
        item.link.style.transform = "translateX(" + item.x + "px)";
      }
      while (row.items.length && row.items[0].x + row.items[0].width <= 0) {
        row.items.shift().link.remove();
      }
      while (row.end < width + settings.noteGap) {
        const link = nextNote();
        if (!link) break;
        row.lane.append(link);
        const item = { link, x: row.end, width: link.offsetWidth };
        link.style.transform = "translateX(" + item.x + "px)";
        row.items.push(item);
        row.end += item.width + settings.noteGap;
      }
    }
    frame = requestAnimationFrame(tick);
  }
  let visible = false;
  function sync() {
    cancelAnimationFrame(frame);
    boost = 0;
    if (!visible || layer.inert || document.hidden || signal.aborted || reduced.matches) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  const observer = new ResizeObserver(measure);
  observer.observe(layer);
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  viewport.observe(layer);
  document.fonts.addEventListener("loadingdone", measure, {signal});
  measure();
  layer.addEventListener("wheel", event => {
    if (layer.inert || reduced.matches || event.ctrlKey || !event.cancelable) return;
    const delta = Math.max(Math.abs(event.deltaX), Math.abs(event.deltaY));
    if (!delta) return;
    event.preventDefault();
    boost = Math.min(settings.wheelBoost, boost + (event.deltaMode ? delta * 16 : delta));
  }, {signal, passive: false});
  layer.addEventListener("previewchange", sync, {signal});
  document.addEventListener("visibilitychange", sync, {signal});
  reduced.addEventListener("change", sync, {signal});
  signal.addEventListener("abort", () => {
    viewport.disconnect();
    observer.disconnect();
    cancelAnimationFrame(frame);
  }, {once:true});
}

// Extend the corridor back through the active link so diagonal crossings
// inside the navigation are protected even before reaching its left edge.
function aiming(point, previous, anchor, link, preview) {
  if (!anchor || !previous || point.x >= previous.x || point.x >= anchor.x) return false;
  const span = anchor.x - preview.right;
  if (span <= 0) return false;
  const t = Math.min(1, (anchor.x - point.x) / span);
  const top = link.top + t * (preview.top - link.top);
  const bottom = link.bottom + t * (preview.bottom - link.bottom);
  return point.y >= top - settings.tolerance && point.y <= bottom + settings.tolerance;
}

export function mountPreviews(root, signal) {
  const nav = root.querySelector(".home-v3-nav");
  const stage = root.querySelector(".home-preview");
  const wall = stage.querySelector(".home-photo-wall");
  const desktop = matchMedia("(min-width: 1025px) and (hover: hover) and (pointer: fine)");
  const layers = new Map();
  let current = wall, active, pending, anchor, history = [];
  let dwellTimer, resetTimer, restTimer, pointer;
  for (const el of [stage, nav]) el.style.setProperty("--preview-time", settings.fade + "ms");

  function cancel() {
    clearTimeout(dwellTimer);
    clearTimeout(restTimer);
    pending = null;
  }
  let content;
  function activate(link) {
    cancel();
    active?.classList.remove("is-preview");
    if (link !== active) anchor = history.at(-1);
    active = link;
    active?.classList.add("is-preview");
    const key = link?.dataset.iconKey;
    if (content && key && !layers.has(key)) {
      const layer = renderers[key]?.(content, signal);
      if (layer) {
        layer.inert = true;
        stage.append(layer);
        // Start the transition from the hidden state on first visit.
        layer.getBoundingClientRect();
        layers.set(key, layer);
      }
    }
    const next = layers.get(key) || wall;
    if (current === next) return;
    current.inert = true;
    current.dispatchEvent(new Event("previewchange"));
    current = next;
    current.inert = false;
    current.dispatchEvent(new Event("previewchange"));
  }
  function leave() {
    pointer = null;
    cancel();
    history = [];
    anchor = null;
    if (active && !resetTimer) resetTimer = setTimeout(reset, settings.reset);
  }
  function reset() {
    clearTimeout(resetTimer);
    resetTimer = null;
    history = [];
    activate(null);
  }
  function queue(link) {
    if (pending === link) return;
    cancel();
    if (!link || link === active) return;
    pending = link;
    dwellTimer = setTimeout(() => activate(link), settings.dwell);
  }
  function move(event) {
    if (!desktop.matches || event.pointerType !== "mouse") return;
    const x = event.clientX, y = event.clientY;
    pointer = {clientX:x, clientY:y, pointerType:"mouse"};
    const box = stage.getBoundingClientRect(), menu = nav.getBoundingClientRect();
    const inMenu = x >= menu.left && x <= menu.right && y >= menu.top && y <= menu.bottom;
    const inStage = x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    const bridge = x >= box.right && x <= menu.left && y >= Math.min(box.top, menu.top)
      && y <= Math.max(box.bottom, menu.bottom);
    if (!(inMenu || inStage || bridge)) return leave();
    clearTimeout(resetTimer);
    resetTimer = null;
    clearTimeout(restTimer);
    const link = inMenu && event.target?.closest(".home-v3-nav a");
    const point = { x, y, link, time: performance.now() };
    history = history.filter(p => point.time - p.time <= settings.history);
    const previous = history.at(-1) || anchor;
    history.push(point);
    if (inStage) anchor = null;
    if (link && link === active) {
      if (!anchor || !previous || x > previous.x || previous.link !== active) {
        anchor = point;
      }
    } else if (active && inMenu && aiming(point, previous, anchor, active.getBoundingClientRect(), box)) {
      cancel();
      if (link) restTimer = setTimeout(() => queue(link), settings.rest);
      return;
    } else if (previous && x > previous.x) anchor = null;
    queue(link || null);
  }
  document.addEventListener("pointermove", move, {signal, passive:true});
  document.documentElement.addEventListener("pointerleave", leave, {signal});
  window.addEventListener("blur", leave, {signal});
  function reposition() {
    if (!pointer) return;
    history = [];
    anchor = null;
    move({ ...pointer, target: document.elementFromPoint(pointer.clientX, pointer.clientY) });
  }
  window.addEventListener("scroll", reposition, {signal, passive:true});
  window.addEventListener("resize", reposition, {signal});
  desktop.addEventListener("change", reset, {signal});
  signal.addEventListener("abort", () => {
    cancel();
    clearTimeout(resetTimer);
  }, {once:true});

  return data => {
    content = data;
    if (active) activate(active);
  };
}
