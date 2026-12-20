import { escapeHtml, plainTextExcerpt } from "../lib/utils.js";
import { listPublishedBackgroundMusicTracks } from "../services/music-service.js";

const PLAYER_ID = "floatingMusicPlayer";
const PLAYER_STATE_KEY = "zoey:floating-music-player";
const PLAYER_RESTORE_GRACE_MS = 12000;
const LOCAL_FALLBACK_TRACK = {
  title: "Deixar",
  artist: "Pedro Mizutani / Skinshape",
  audio_url: "assets/audio/deixar-instrumental-pedro-mizutani-skinshape.mp3",
  lyrics_or_notes: [
    "Deixar - instrumental",
    "Pedro Mizutani / Skinshape",
    "Background music test track",
  ].join("\n"),
};

function getLyricLines(track) {
  const lines = String(track.lyrics_or_notes || track.description || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.length ? lines : ["把耳朵借给这一刻。"];
}

function getSiteRootUrl() {
  const mainScript = document.querySelector('script[src*="js/main.js"]');

  if (mainScript?.src) {
    return new URL("../", mainScript.src);
  }

  return new URL("./", document.baseURI);
}

function resolveAudioUrl(value) {
  const audioUrl = String(value || "").trim();

  if (/^(https?:|data:|blob:)/i.test(audioUrl)) {
    return audioUrl;
  }

  return new URL(audioUrl.replace(/^\.?\//, ""), getSiteRootUrl()).href;
}

function readPlayerState() {
  try {
    return JSON.parse(window.localStorage.getItem(PLAYER_STATE_KEY) || "{}");
  } catch (_error) {
    return {};
  }
}

function writePlayerState(state) {
  try {
    window.localStorage.setItem(PLAYER_STATE_KEY, JSON.stringify({
      ...state,
      updatedAt: Date.now(),
    }));
  } catch (_error) {
    // Storage may be unavailable in private contexts; playback still works for the current page.
  }
}

function sameTrack(left, right) {
  return Boolean(left && right && left === right);
}

function renderPlayer(track, lyrics) {
  const title = track.title || "未命名歌曲";
  const artist = track.artist || "Zoey";
  const audioUrl = resolveAudioUrl(track.audio_url);

  return `
    <aside class="floating-music-player" id="${PLAYER_ID}" aria-label="浮窗音乐播放器" style="--player-progress: 0%;">
      <div class="floating-music-player__record">
        <button class="floating-music-player__button" type="button" aria-label="播放 ${escapeHtml(title)}">
          <span class="floating-music-player__label">
            <strong>${escapeHtml(plainTextExcerpt(title, 8))}</strong>
            <small>${escapeHtml(plainTextExcerpt(artist, 10))}</small>
          </span>
          <span class="floating-music-player__icon" aria-hidden="true"></span>
        </button>
      </div>
      <div class="floating-music-player__lyric" title="${escapeHtml(lyrics[0])}">
        <span>${escapeHtml(lyrics[0])}</span>
      </div>
      <audio preload="metadata" src="${escapeHtml(audioUrl)}"></audio>
    </aside>
  `;
}

function getLyricIndex(audio, lyrics) {
  if (!lyrics.length || !Number.isFinite(audio.duration) || audio.duration <= 0) {
    return 0;
  }

  const ratio = Math.min(0.999, Math.max(0, audio.currentTime / audio.duration));
  return Math.min(lyrics.length - 1, Math.floor(ratio * lyrics.length));
}

function bindPlayer(root, track, lyrics, queue, audio) {

  const button = root.querySelector(".floating-music-player__button");
  const lyricText = root.querySelector(".floating-music-player__lyric span");

  if (!audio || !button || !lyricText) {
    return;
  }

  let trackUrl = audio.src;
  let wantsPlayback = false;
  let restoredPlayback = false;
  let saveTimer = 0;
  const savePlaybackSnapshot = (shouldPlay = wantsPlayback) => {
    if (window !== window.top) return;
    writePlayerState({
      audioUrl: trackUrl,
      title: track.title || "",
      artist: track.artist || "",
      currentTime: Number.isFinite(audio.currentTime) ? audio.currentTime : 0,
      duration: Number.isFinite(audio.duration) ? audio.duration : 0,
      playing: Boolean(shouldPlay),
      volume: audio.volume,
      muted: audio.muted,
      lyric: lyricText.textContent || lyrics[0] || "",
    });
  };
  const scheduleSave = () => {
    if (saveTimer) {
      return;
    }

    saveTimer = window.setTimeout(() => {
      saveTimer = 0;
      savePlaybackSnapshot(!audio.paused);
    }, 700);
  };
  const restorePlayback = async () => {
    if (restoredPlayback) {
      return;
    }

    restoredPlayback = true;
    const previousState = readPlayerState();
    const isFresh = Date.now() - Number(previousState.updatedAt || 0) < PLAYER_RESTORE_GRACE_MS;

    if (!sameTrack(previousState.audioUrl, trackUrl)) {
      return;
    }

    if (Number.isFinite(Number(previousState.currentTime)) && Number(previousState.currentTime) > 0) {
      const targetTime = Math.max(0, Number(previousState.currentTime));
      const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : Infinity;
      audio.currentTime = Math.min(targetTime, Math.max(0, duration - 0.5));
      syncProgress();
    }

    wantsPlayback = Boolean(previousState.playing && isFresh && window === window.top);
    if (!wantsPlayback) {
      return;
    }

    try {
      await audio.play();
    } catch (_error) {
      root.classList.add("has-play-error");
    }
  };
  const syncPlaybackState = () => {
    root.classList.toggle("is-playing", !audio.paused);
    button.setAttribute("aria-label", `${audio.paused ? "播放" : "暂停"} ${track.title || "音乐"}`);
  };

  const syncProgress = () => {
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    const progress = duration ? Math.min(100, Math.max(0, (audio.currentTime / duration) * 100)) : 0;
    const lyric = lyrics[getLyricIndex(audio, lyrics)] || lyrics[0] || "";

    root.style.setProperty("--player-progress", `${progress}%`);
    lyricText.textContent = lyric;
    lyricText.parentElement?.setAttribute("title", lyric);
  };

  const step = (direction) => {
    if (!queue.length) return;
    const index = queue.indexOf(track);
    const playing = !audio.paused;
    track = queue[(index + direction + queue.length) % queue.length];
    lyrics = getLyricLines(track);
    restoredPlayback = true;
    trackUrl = resolveAudioUrl(track.audio_url);
    audio.src = trackUrl;
    button.querySelector("strong").textContent = plainTextExcerpt(track.title || "未命名歌曲", 8);
    button.querySelector("small").textContent = plainTextExcerpt(track.artist || "", 10);
    syncPlaybackState();
    syncProgress();
    savePlaybackSnapshot(playing);
    if (playing) audio.play().catch(() => root.classList.add("has-play-error"));
  };
  button.addEventListener("click", async () => {
    if (audio.paused) {
      try {
        wantsPlayback = true;
        await audio.play();
        savePlaybackSnapshot(true);
      } catch (_error) {
        root.classList.add("has-play-error");
      }
      return;
    }

    wantsPlayback = false;
    audio.pause();
    savePlaybackSnapshot(false);
  });

  audio.addEventListener("play", () => {
    wantsPlayback = true;
    root.classList.remove("has-play-error");
    syncPlaybackState();
    savePlaybackSnapshot(true);
  });
  audio.addEventListener("pause", () => {
    syncPlaybackState();
    savePlaybackSnapshot(wantsPlayback && !audio.ended);
  });
  audio.addEventListener("ended", () => {
    wantsPlayback = false;
    syncPlaybackState();
    savePlaybackSnapshot(false);
  });
  audio.addEventListener("volumechange", () => savePlaybackSnapshot(!audio.paused));
  audio.addEventListener("timeupdate", () => {
    syncProgress();
    scheduleSave();
  });
  audio.addEventListener("loadedmetadata", () => {
    syncProgress();
    restorePlayback();
  });
  window.addEventListener("pagehide", () => {
    savePlaybackSnapshot(wantsPlayback && !audio.paused && !audio.ended);
  });
  window.addEventListener("beforeunload", () => {
    savePlaybackSnapshot(wantsPlayback && !audio.paused && !audio.ended);
  });
  syncPlaybackState();
  syncProgress();
  if (audio.readyState >= 1) {
    restorePlayback();
  }
  return { audio, step, button, get track() { return track; } };
}

let player;

export function resumeBackgroundMusic() {
  const state = readPlayerState();
  if (state.playing && Date.now() - state.updatedAt < PLAYER_RESTORE_GRACE_MS) {
    return initFloatingMusicPlayer();
  }
}
export function initFloatingMusicPlayer() {
  return player ??= createPlayer();
}

async function createPlayer() {
  let queue = [];
  try {
    queue = (await listPublishedBackgroundMusicTracks()).filter(item => item.audio_url?.trim());
  } catch {
    // The original site includes a bundled background track for offline use.
  }
  if (!queue.length) queue = [LOCAL_FALLBACK_TRACK];
  const last = readPlayerState();
  const track = queue.find(item => resolveAudioUrl(item.audio_url) === last.audioUrl) || queue[0];
  const lyrics = getLyricLines(track);
  const host = document.getElementById("soundHost") || document.body;
  host.insertAdjacentHTML("beforeend", renderPlayer(track, lyrics));
  const root = document.getElementById(PLAYER_ID);
  const audio = root.querySelector("audio");
  if (Number.isFinite(last.volume)) audio.volume = Math.min(1, Math.max(0, last.volume));
  audio.muted = last.muted === true;
  // Keep the media element outside the DOM during Astro's body swaps.
  if (host !== document.body) audio.remove();
  const controller = bindPlayer(root, track, lyrics, queue, audio);
  if (host !== document.body) {
    const reveal = () => { host.hidden = false; };
    host.hidden = audio.paused;
    audio.addEventListener("play", reveal, {once:true});
  }
  return controller;
}
