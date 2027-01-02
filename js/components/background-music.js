import { listPublishedBackgroundMusicTracks } from "../services/music-service.js";

const spectrum = {
  bars: 12, width: 8, gap: 2, min: 3, radius: 0, color: "--brand",
  fft: 4096, low: 45, high: 13000, attack: 32, release: 160, gain: 1.12,
};
const fallback = {
  duration: 151, title: "Deixar", artist: "Pedro Mizutani / Skinshape",
  audio_url: "assets/audio/deixar-instrumental-pedro-mizutani-skinshape.mp3"
};
const urlFor = track => new URL(track.audio_url.trim(), new URL("../../", import.meta.url));
let player;
export function initMusic() {
  return player ??= createPlayer();
}

function meter(audio, canvas) {
  const cfg = spectrum;
  const pen = canvas.getContext("2d");
  if (!pen?.roundRect) return async () => {};
  let context, analyser, bins, bands, frame, last, barStep, inset, height;
  const heights = new Float32Array(cfg.bars).fill(cfg.min);
  let ink;
  function resize() {
    ink = getComputedStyle(canvas).getPropertyValue(cfg.color).trim();
    const width = canvas.clientWidth;
    height = canvas.clientHeight;
    const count = Math.min(cfg.bars, Math.floor((width + cfg.gap) / (cfg.width + cfg.gap)));
    barStep = cfg.width + cfg.gap;
    inset = count ? (width - ((count - 1) * barStep + cfg.width)) / 2 : 0;
    const ratio = devicePixelRatio || 1;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    bands = Array.from({length:count}, (_, i) => {
      const edge = n => Math.round(cfg.low * (cfg.high / cfg.low) ** (n / count) * cfg.fft / (context?.sampleRate || 48000));
      return [edge(i), Math.max(edge(i)+1, edge(i+1))];
    });
    schedule();
  }
  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    const dt = Math.min(80, now - last || 16);
    last = now;
    const playing = analyser && !audio.paused && !audio.ended && context.state === "running";
    if (playing) analyser.getByteFrequencyData(bins);
    pen.clearRect(0,0,canvas.width,canvas.height);
    pen.fillStyle = ink;
    let settling = false;
    const active = playing || heights.some(height => height > cfg.min);
    bands.forEach(([lo,hi], i) => {
      let energy = 0;
      if (playing) {
        for (let bin = lo; bin < hi && bin < bins.length; bin++) energy += bins[bin] ** 2;
      }
      const level = Math.sqrt(energy / (hi-lo)) / 255;
      const target = cfg.min + (height-cfg.min) * Math.min(1, level ** 1.6 * cfg.gain * (i < 5 ? 1.13 : 1));
      const tau = target > heights[i] ? cfg.attack : cfg.release;
      heights[i] += (target-heights[i]) * (1-Math.exp(-dt/tau));
      if (heights[i] < cfg.min + .04) heights[i] = cfg.min;
      settling ||= heights[i] > cfg.min;
      pen.beginPath();
      pen.roundRect(inset + i * barStep, height - heights[i], cfg.width, heights[i], cfg.radius);
      pen.fill();
    });
    if (active || settling) schedule();
  }
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else schedule();
  });
  audio.addEventListener("playing", schedule);
  audio.addEventListener("pause", schedule);
  resize();
  return async function enable() {
    if (!window.AudioContext) return;
    context ??= new AudioContext();
    if (context.state !== "running") await context.resume();
    if (analyser) return;
    const node = context.createAnalyser();
    node.fftSize = cfg.fft;
    node.smoothingTimeConstant = .25;
    node.minDecibels = -85;
    node.maxDecibels = -22;
    const source = context.createMediaElementSource(audio);
    source.connect(context.destination);
    source.connect(node);
    analyser = node;
    bins = new Uint8Array(node.frequencyBinCount);
    context.onstatechange = schedule;
    resize();
  };
}

function showPlaybackHint(root, audio) {
  const hint = root.querySelector(".sound-invite");
  const key = "zoey:playback-hint:v1";
  if (!hint || new URLSearchParams(location.search).get("design") === "1") return;
  try { if (sessionStorage.getItem(key)) return; } catch { /* Private browsing. */ }
  const controller = new AbortController();
  const {signal} = controller;
  const nav = document.getElementById("site-nav");
  function position() {
    const space = (nav?.getBoundingClientRect().left || 0) - root.getBoundingClientRect().right;
    hint.classList.toggle("below", space < hint.offsetWidth + 24);
  }
  let timer;
  function dismiss() {
    clearTimeout(timer);
    controller.abort();
    hint.classList.remove("is-visible");
    setTimeout(() => { hint.hidden = true; }, 250);
  }
  timer = setTimeout(() => {
    if (!audio.paused || !root.isConnected || !root.querySelector(".nav-sound-tip").hidden) return dismiss();
    hint.hidden = false;
    position();
    hint.classList.add("is-visible");
    try { sessionStorage.setItem(key, "1"); } catch { /* Session storage unavailable. */ }
    window.addEventListener("resize", position, {signal});
    timer = setTimeout(dismiss, 5000);
  }, 950);
  audio.addEventListener("play", dismiss, {signal});
  root.addEventListener("click", dismiss, {signal});
  document.addEventListener("astro:before-swap", dismiss, {signal});
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") dismiss();
  }, {signal});
}

async function createPlayer() {
  const audio = new Audio();
  audio.preload = "none";
  const root = document.querySelector(".nav-sound");
  const toggle = root.querySelector("button");
  const tip = root.querySelector(".nav-sound-tip");
  const enable = meter(audio, root.querySelector("canvas"));
  let queue = [];
  try {
    queue = (await listPublishedBackgroundMusicTracks()).filter(t => {
      if (!t.audio_url?.trim()) return false;
      try { return ["http:", "https:", "blob:", "data:"].includes(urlFor(t).protocol); }
      catch { return false; }
    });
  } catch {
    root.dataset.queueSource = "offline";
  }
  root.dataset.queueSource ??= queue.length ? "published" : "fallback";
  if (!queue.length) queue = [fallback];
  // Keep unknown third-party streams on native output. Never probe audio on page load.
  const storageOrigin = window.__ZOEY_SITE_CONFIG__?.SUPABASE_URL;
  const safe = queue.every(track => {
    const url = urlFor(track);
    return url.origin === location.origin || (url.origin === storageOrigin && url.pathname.startsWith("/storage/v1/object/public/"));
  });
  if (safe) audio.crossOrigin = "anonymous";
  let index = 0;
  const key = "zoey:background-music";
  try {
    const saved = JSON.parse(localStorage.getItem(key) || localStorage.getItem("zoey:floating-music-player") || "{}");
    index = Math.max(0, queue.findIndex(t => urlFor(t).href === saved.audioUrl));
    if (Number.isFinite(saved.volume)) audio.volume = Math.min(1, Math.max(0, saved.volume));
    audio.muted = saved.muted === true;
  } catch { /* Private browsing. */ }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({audioUrl:urlFor(queue[index]).href, volume:audio.volume, muted:audio.muted}));
    } catch { /* Playback stays in memory. */ }
  }
  function paint() {
    const playing = !audio.paused && !audio.ended;
    tip.querySelector("strong").textContent = queue[index].title || "未命名曲目";
    toggle.setAttribute("aria-label", playing ? "暂停背景音乐" : "播放背景音乐");
  }
  let pendingSeek;
  function seek(fraction) {
    if (Number.isFinite(audio.duration)) {
      audio.currentTime = fraction * audio.duration;
      return;
    }
    pendingSeek = fraction;
    if (!audio.hasAttribute("src")) audio.src = urlFor(queue[index]).href;
    audio.preload = "metadata";
  }
  audio.addEventListener("loadedmetadata", () => {
    if (pendingSeek != null && Number.isFinite(audio.duration)) audio.currentTime = pendingSeek * audio.duration;
    pendingSeek = undefined;
  });
  function play() {
    if (!audio.hasAttribute("src")) audio.src = urlFor(queue[index]).href;
    if (safe) enable().catch(() => {});
    audio.play().catch(paint);
  }
  function step(direction) {
    const running = !audio.paused || audio.ended;
    pendingSeek = undefined;
    audio.preload = "none";
    index = (index + direction + queue.length) % queue.length;
    if (audio.hasAttribute("src")) {
      const next = urlFor(queue[index]).href;
      if (audio.src !== next || audio.error) audio.src = next;
      else audio.currentTime = 0;
    }
    audio.dispatchEvent(new Event("trackchange"));
    save();
    paint();
    if (running) play();
  }
  audio.addEventListener("volumechange", save);
  for (const event of ["play","pause","error","ended"]) audio.addEventListener(event, paint);
  audio.addEventListener("ended", () => step(1));
  let tipTimer, gesture, swipeAt = -Infinity;
  toggle.addEventListener("pointerenter", event => {
    if (root.querySelector(".sound-invite.is-visible")) return;
    if (event.pointerType === "mouse") tipTimer = setTimeout(() => { tip.hidden = false; }, 800);
  });
  toggle.addEventListener("pointerleave", () => {
    clearTimeout(tipTimer);
    tip.hidden = true;
  });
  toggle.onclick = event => {
    if (event.detail && performance.now() - swipeAt < 400) return;
    if (audio.paused) play();
    else audio.pause();
  };
  toggle.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    swipeAt = -Infinity;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
    toggle.setPointerCapture(event.pointerId);
  });
  function cancelGesture(event) {
    if (gesture?.id === event.pointerId) gesture = null;
  }
  toggle.addEventListener("pointercancel", cancelGesture);
  toggle.addEventListener("lostpointercapture", cancelGesture);
  toggle.addEventListener("pointerup", event => {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
    gesture = null;
    if (Math.abs(dx) < 35 || Math.abs(dx) < Math.abs(dy) * 1.35) return;
    swipeAt = performance.now();
    if (queue.length > 1) step(dx < 0 ? 1 : -1);
  });
  // Treat one trackpad momentum burst as one gesture. Leave pinch zoom alone.
  let lastWheel = -Infinity;
  toggle.addEventListener("wheel", event => {
    if (queue.length < 2 || event.ctrlKey || !event.deltaY || !event.cancelable) return;
    event.preventDefault();
    const now = performance.now();
    const start = now - lastWheel > 220;
    lastWheel = now;
    if (start) step(Math.sign(event.deltaY));
  }, { passive: false });
  toggle.addEventListener("keydown", event => {
    if (queue.length < 2 || event.repeat || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    step(event.key === "ArrowLeft" ? -1 : 1);
  });
  toggle.disabled = false;
  showPlaybackHint(root, audio);
  paint();
  return {audio, step, seek, button:toggle, get track() { return queue[index]; }};
}
