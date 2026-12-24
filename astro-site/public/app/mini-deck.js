import { initMusic } from "../js/components/background-music.js";
import { mountPhotoWall } from "./photo-wall.js";

const icon = (name) => `<img src="${new URL("./turntable/" + name + ".svg", import.meta.url).href}" alt="">`;
export const miniDeckMarkup = `
<section class="home-photo-music" data-design-id="latest">
  <div class="home-preview">
    <div class="home-photo-wall" aria-label="摄影作品"><div class="photo-track"><div class="photo-strip"></div></div></div>
  </div>
  <div class="home-mini-player" aria-label="音乐播放器">
    <span class="mini-vinyl" aria-hidden="true"></span>
    <div class="mini-track"><strong>正在读取音乐</strong><span></span></div>
    <div class="mini-controls">
      <button type="button" data-command="prev" aria-label="上一首" disabled>${icon("prev")}</button>
      <button type="button" data-command="play" aria-label="播放" disabled>${icon("play")}</button>
      <button type="button" data-command="next" aria-label="下一首" disabled>${icon("next")}</button>
      <button type="button" data-command="mute" aria-label="静音" aria-pressed="false" disabled>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9h4l5-4v14l-5-4H3z"/><path class="mini-waves" stroke="currentColor" stroke-width="1.6" fill="none" d="M15 9q3 3 0 6m3-9q6 6 0 12"/></svg>
      </button>
      <input type="range" min="0" max="1" step=".01" aria-label="音量" disabled>
    </div>
    <div class="mini-progress"><span>0:00</span><input type="range" min="0" max="1" step=".01" aria-label="播放进度" disabled><span>0:00</span></div>
  </div>
</section>`;

const clock = value => {
  const seconds = Math.floor(value || 0);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
};

export async function mountMiniDeck(root, signal) {
  if (!root || signal.aborted) return;
  mountPhotoWall(root.querySelector(".home-photo-wall"), signal);
  const player = await initMusic();
  if (signal.aborted) return;
  const { audio, button, step } = player;
  const [prev, play, next, mute] = root.querySelectorAll("button");
  const [volume, range] = root.querySelectorAll("input");
  const [elapsed, total] = root.querySelectorAll(".mini-progress span");
  const [title, artist] = root.querySelector(".mini-track").children;
  const disc = root.querySelector(".mini-vinyl");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0, last = 0, angle = 0, speed = 0, visible = false;
  const stop = () => { cancelAnimationFrame(frame); frame = last = 0; };
  function schedule() {
    if (!frame && visible && !motion.matches && !document.hidden && !signal.aborted) frame = requestAnimationFrame(turn);
  }
  function turn(now) {
    frame = 0;
    const dt = last ? Math.min(.05, (now - last) / 1000) : 0;
    last = now;
    const target = audio.paused || audio.ended ? 0 : 200;
    speed += (target - speed) * (1 - Math.exp(-dt / .23));
    angle = (angle + speed * dt) % 360;
    disc.style.transform = `rotate(${angle}deg)`;
    if (target || speed > .1) schedule(); else last = 0;
  }
  function progress() {
    const duration = Number.isFinite(audio.duration) ? audio.duration : player.track.duration || 0;
    range.max = duration || 1;
    range.disabled = Boolean(audio.error);
    range.value = audio.currentTime || 0;
    range.style.setProperty("--mini-progress", (duration ? audio.currentTime / duration * 100 : 0) + "%");
    elapsed.textContent = clock(audio.currentTime);
    total.textContent = clock(duration);
  }
  function paint() {
    title.textContent = audio.error ? "暂无可播放音乐" : player.track.title || "未命名歌曲";
    artist.textContent = audio.error ? "" : player.track.artist || "";
    title.title = title.textContent;
    artist.title = artist.textContent;
    const playing = !audio.paused && !audio.ended;
    const name = playing ? "pause" : "play";
    if (play.dataset.icon !== name) {
      play.innerHTML = icon(name);
      play.dataset.icon = name;
    }
    play.setAttribute("aria-label", playing ? "暂停" : "播放");
    play.disabled = Boolean(audio.error);
    progress();
    schedule();
  }
  function paintVolume() {
    volume.value = audio.volume;
    mute.setAttribute("aria-pressed", String(audio.muted));
    mute.setAttribute("aria-label", audio.muted ? "取消静音" : "静音");
    mute.classList.toggle("muted", audio.muted || !audio.volume);
  }
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  play.onclick = () => button.click();
  mute.onclick = () => { audio.muted = !audio.muted; };
  range.oninput = () => { player.seek(range.valueAsNumber / Number(range.max)); };
  volume.oninput = () => { audio.volume = volume.valueAsNumber; };
  prev.disabled = next.disabled = mute.disabled = volume.disabled = false;
  for (const name of ["trackchange", "loadedmetadata", "durationchange", "play", "pause", "ended", "error", "loadstart"]) {
    audio.addEventListener(name, paint, { signal });
  }
  audio.addEventListener("timeupdate", progress, { signal });
  audio.addEventListener("volumechange", paintVolume, { signal });
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) schedule(); else stop();
  });
  observer.observe(disc);
  document.addEventListener("visibilitychange", () => document.hidden ? stop() : schedule(), { signal });
  motion.addEventListener("change", () => motion.matches ? stop() : schedule(), { signal });
  signal.addEventListener("abort", () => { stop(); observer.disconnect(); }, { once: true });
  paint();
  paintVolume();
}
