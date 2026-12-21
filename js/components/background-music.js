import { listPublishedBackgroundMusicTracks } from "../services/music-service.js";

const spectrum = {
  bars: 20, width: 4, gap: 3, min: 3, max: 26, radius: 1, color: "#91A9E3",
  fft: 4096, low: 45, high: 13000, attack: 32, release: 160, gain: 1.12,
};
const fallback = {
  title: "Deixar", artist: "Pedro Mizutani / Skinshape",
  audio_url: "assets/audio/deixar-instrumental-pedro-mizutani-skinshape.mp3"
};
const urlFor = track => new URL(track.audio_url.trim(), new URL("../../", import.meta.url));
let player;
export function initMusic() {
  return player ??= createPlayer();
}

// A media element routed through Web Audio cannot revert to native output.
// Confirm every remote origin before attaching the source, including later tracks.
async function readable(track) {
  const url = urlFor(track);
  if (url.origin === location.origin) return true;
  try {
    const response = await fetch(url, {
      headers: {Range:"bytes=0-1"}, signal: AbortSignal.timeout(5000)
    });
    await response.body?.cancel();
    return response.ok;
  } catch {
    return false;
  }
}

function meter(audio, canvas) {
  const cfg = spectrum;
  canvas.style.height = cfg.max + "px";
  const pen = canvas.getContext("2d");
  if (!pen?.roundRect) return async () => {};
  let context, analyser, bins, bands, frame, last;
  const heights = new Float32Array(cfg.bars).fill(cfg.min);
  function resize() {
    const width = canvas.clientWidth;
    const count = Math.min(cfg.bars, Math.floor((width + cfg.gap) / (cfg.width + cfg.gap)));
    const ratio = devicePixelRatio || 1;
    canvas.width = width * ratio;
    canvas.height = cfg.max * ratio;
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
    pen.fillStyle = cfg.color;
    let settling = false;
    bands.forEach(([lo,hi], i) => {
      let energy = 0;
      if (playing) {
        for (let bin = lo; bin < hi && bin < bins.length; bin++) energy += bins[bin] ** 2;
      }
      const level = Math.sqrt(energy / (hi-lo)) / 255;
      const target = cfg.min + (cfg.max-cfg.min) * Math.min(1, level ** 1.6 * cfg.gain * (i < 5 ? 1.13 : 1));
      const tau = target > heights[i] ? cfg.attack : cfg.release;
      heights[i] += (target-heights[i]) * (1-Math.exp(-dt/tau));
      if (heights[i] < cfg.min + .04) heights[i] = cfg.min;
      settling ||= heights[i] > cfg.min;
      pen.beginPath();
      pen.roundRect(i*(cfg.width+cfg.gap), cfg.max-heights[i], cfg.width, heights[i], cfg.radius);
      pen.fill();
    });
    if (playing || settling) schedule();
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

async function createPlayer() {
  const audio = new Audio();
  audio.preload = "metadata";
  const root = document.querySelector(".nav-sound");
  const [prev, toggle, next] = root.querySelectorAll("button");
  const enable = meter(audio, root.querySelector("canvas"));
  let queue = [];
  try {
    queue = (await listPublishedBackgroundMusicTracks()).filter(t => {
      if (!t.audio_url?.trim()) return false;
      try { return ["http:", "https:", "blob:", "data:"].includes(urlFor(t).protocol); }
      catch { return false; }
    });
  } catch { /* Local track also works offline. */ }
  if (!queue.length) queue = [fallback];
  const safe = (await Promise.all(queue.map(readable))).every(Boolean);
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
      localStorage.setItem(key, JSON.stringify({audioUrl:audio.src, volume:audio.volume, muted:audio.muted}));
    } catch { /* Playback stays in memory. */ }
  }
  function paint() {
    const playing = !audio.paused && !audio.ended;
    toggle.classList.toggle("playing", playing);
    toggle.setAttribute("aria-label", playing ? "暂停背景音乐" : "播放背景音乐");
  }
  function play() {
    if (safe) enable().catch(() => {});
    audio.play().catch(paint);
  }
  function step(direction) {
    const running = !audio.paused || audio.ended;
    index = (index + direction + queue.length) % queue.length;
    audio.src = urlFor(queue[index]).href;
    save();
    if (running) play();
  }
  audio.src = urlFor(queue[index]).href;
  audio.addEventListener("volumechange", save);
  for (const event of ["play","pause","error","ended"]) audio.addEventListener(event, paint);
  audio.addEventListener("ended", () => step(1));
  toggle.onclick = () => audio.paused ? play() : audio.pause();
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  prev.disabled = toggle.disabled = next.disabled = false;
  return {audio, step, button:toggle, get track() { return queue[index]; }};
}
