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

function getPlayableTrack(items) {
  return (items || []).find((item) => String(item.audio_url || "").trim());
}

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

function getRestorableTrack() {
  const state = readPlayerState();
  const isFresh = Date.now() - Number(state.updatedAt || 0) < PLAYER_RESTORE_GRACE_MS;

  if (!state.playing || !state.audioUrl || !isFresh) {
    return null;
  }

  return {
    title: state.title || "背景音乐",
    artist: state.artist || "Zoey",
    audio_url: state.audioUrl,
    lyrics_or_notes: state.lyric || "把耳朵借给这一刻。",
  };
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

function bindPlayer(root, track, lyrics) {
  const audio = root.querySelector("audio");
  const button = root.querySelector(".floating-music-player__button");
  const lyricText = root.querySelector(".floating-music-player__lyric span");

  if (!audio || !button || !lyricText) {
    return;
  }

  const trackUrl = audio.currentSrc || audio.src;
  let wantsPlayback = false;
  let restoredPlayback = false;
  let saveTimer = 0;
  const savePlaybackSnapshot = (shouldPlay = wantsPlayback) => {
    writePlayerState({
      audioUrl: trackUrl,
      title: track.title || "",
      artist: track.artist || "",
      currentTime: Number.isFinite(audio.currentTime) ? audio.currentTime : 0,
      duration: Number.isFinite(audio.duration) ? audio.duration : 0,
      playing: Boolean(shouldPlay),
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
      const targetTime = Math.max(0, Number(previousState.currentTime) - 0.35);
      const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : Infinity;
      audio.currentTime = Math.min(targetTime, Math.max(0, duration - 0.5));
      syncProgress();
    }

    wantsPlayback = Boolean(previousState.playing && isFresh);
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
}

export async function initFloatingMusicPlayer() {
  if (document.getElementById(PLAYER_ID)) {
    return;
  }

  let track = getRestorableTrack();

  if (!track) {
    track = LOCAL_FALLBACK_TRACK;

    try {
      const items = await listPublishedBackgroundMusicTracks();
      track = getPlayableTrack(items) || LOCAL_FALLBACK_TRACK;
    } catch (_error) {
      // Temporary local fallback keeps the player testable before background music RLS is settled.
      track = LOCAL_FALLBACK_TRACK;
    }
  }

  const lyrics = getLyricLines(track);
  document.body.insertAdjacentHTML("beforeend", renderPlayer(track, lyrics));
  const root = document.getElementById(PLAYER_ID);
  if (root) {
    bindPlayer(root, track, lyrics);
  }
}
