import {setupLibrary,filtered,fillTrack,syncTrack} from './discography.js';
import {meta} from './catalog.js';
import {iconize} from '../components/admin-nav.js';
let library;
import { guardSave, bootstrapAdminPage, defaultMeta, renderAdminList, setAdminNotice } from "./shared.js";
import { normalizeTagsInput, slugify, tagsToInput } from "../lib/utils.js";
import {
  normalizeCandidates,
  parseMusicInput,
  renderMusicCandidates,
  searchItunes,
  searchMusicBrainz
} from "./music-review-autofill.js";
import {
  deleteBackgroundMusicTrack,
  deleteMusicItem,
  deleteMusicReview,
  listAdminBackgroundMusicTracks,
  listAdminMusicItems,
  listAdminMusicReviews,
  parseNeteaseUrl,
  saveBackgroundMusicTrack,
  saveMusicItem,
  saveMusicReview
} from "../services/music-service.js";
import { STORAGE_BUCKETS, uploadPublicAsset, validateAsset } from "../services/storage.js";

const listRoot = document.querySelector("#adminRecordList");
const itemForm = document.querySelector("#adminEditorForm");
const backgroundForm = document.querySelector("#backgroundMusicForm");
const reviewForm = document.querySelector("#musicReviewForm");
const itemPanel = document.querySelector("#musicItemPanel");
const backgroundPanel = document.querySelector("#backgroundMusicPanel");
const reviewPanel = document.querySelector("#musicReviewPanel");
const newButton = document.querySelector("#createNewRecord");
const deleteItemButton = document.querySelector("#deleteRecord");
const deleteBackgroundButton = document.querySelector("#deleteBackgroundMusicRecord");
const deleteReviewButton = document.querySelector("#deleteReviewRecord");
const itemModeButton = document.querySelector("#musicItemsMode");
const backgroundModeButton = document.querySelector("#backgroundMusicMode");
const reviewModeButton = document.querySelector("#musicReviewsMode");
const saveMusicReviewButton = document.querySelector("#saveMusicReviewBtn");
const autoRecognizeMusicButton = document.querySelector("#autoRecognizeMusicBtn");
const musicCandidatesRoot = document.querySelector("#musicCandidates");
const musicAutofillStatus = document.querySelector("#musicAutofillStatus");

console.log("[admin] music admin loaded");
console.log("[admin] music reviews nav found", Boolean(reviewModeButton));

if (new URLSearchParams(window.location.search).get("view") === "reviews") {
  document.body.dataset.adminPage = "music-reviews";
} else if (new URLSearchParams(window.location.search).get("view") === "background") {
  document.body.dataset.adminPage = "background-music";
}

let activeMode = "items";
let itemRecords = [];
let backgroundRecords = [];
let reviewRecords = [];
let activeItemId = null;
let activeBackgroundId = null;
let activeReviewId = null;
let activeParsedMusicInput = null;
let activeCandidates = [];
let selectedCandidate = null;

function syncMusicNavigationState(mode) {
  const navId = mode === "reviews" ? "music-reviews" : mode === "background" ? "background-music" : "music";
  document.body.dataset.adminPage = navId;

  document.querySelectorAll("#admin-nav [data-nav-id]").forEach((link) => {
    const isActive = link.dataset.navId === navId;
    link.classList.toggle("is-active", isActive);
    if (isActive) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });

  const url = new URL(window.location.href);
  if (mode === "reviews") {
    url.searchParams.set("view", "reviews");
  } else if (mode === "background") {
    url.searchParams.set("view", "background");
  } else {
    url.searchParams.delete("view");
  }

  window.history.replaceState({}, "", url);
}

function toDatetimeLocal(value) {
  if (!value) {
    return "";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60 * 1000);
  return localDate.toISOString().slice(0, 16);
}

function resetItemForm() {
  itemForm?.reset();
  fillTrack(null,backgroundRecords);
  itemForm.elements.id.value = "";
  itemForm.elements.cover_image_url.value = "";
  itemForm.elements.audio_url.value = "";
  activeItemId = null;
}

function resetReviewForm() {
  reviewForm?.reset();
  reviewForm.elements.id.value = "";
  reviewForm.elements.is_playable.checked = true;
  reviewForm.elements.quick_is_published.checked = reviewForm.elements.is_published.checked = true;
  reviewForm.elements.player_type.value = "netease_song";
  activeReviewId = null;
  activeParsedMusicInput = null;
  activeCandidates = [];
  selectedCandidate = null;
  renderCandidateList();
  setAutofillStatus("");
}

function resetBackgroundForm() {
  backgroundForm?.reset();
  backgroundForm.elements.id.value = "";
  backgroundForm.elements.audio_url.value = "";
  activeBackgroundId = null;
}

function populateItemForm(record) {
  if (!itemForm || !record) {
    return;
  }

  itemForm.elements.id.value = record.id || "";
  itemForm.elements.title.value = record.title || "";
  itemForm.elements.artist.value = record.artist || "";
  itemForm.elements.publish_date.value = toDatetimeLocal(record.publish_date);
  itemForm.elements.sort_order.value = record.sort_order ?? "";
  itemForm.elements.cover_image_url.value = record.cover_image_url || "";
  itemForm.elements.audio_url.value = record.audio_url || "";
  itemForm.elements.description.value = record.description || "";
  itemForm.elements.lyrics_or_notes.value = record.lyrics_or_notes || "";
  itemForm.elements.is_published.checked = Boolean(record.is_published);
  fillTrack(record,backgroundRecords);
  activeItemId = record.id;
}

function populateReviewForm(record) {
  if (!reviewForm || !record) {
    return;
  }

  reviewForm.elements.id.value = record.id || "";
  reviewForm.elements.title.value = record.title || "";
  reviewForm.elements.slug.value = record.slug || "";
  reviewForm.elements.song_name.value = record.song_name || "";
  reviewForm.elements.artist.value = record.artist || "";
  reviewForm.elements.album.value = record.album || "";
  reviewForm.elements.rating.value = record.rating ?? "";
  reviewForm.elements.netease_url.value = record.netease_url || "";
  reviewForm.elements.external_music_url.value = record.external_music_url || "";
  reviewForm.elements.preview_url.value = record.preview_url || "";
  reviewForm.elements.netease_song_id.value = record.netease_song_id || "";
  reviewForm.elements.netease_playlist_id.value = record.netease_playlist_id || "";
  reviewForm.elements.player_type.value = record.player_type || "netease_song";
  reviewForm.elements.metadata_source.value = record.metadata_source || "manual";
  reviewForm.elements.mood.value = record.mood || "";
  reviewForm.elements.cover_url.value = record.cover_url || "";
  reviewForm.elements.tags.value = tagsToInput(record.tags);
  reviewForm.elements.quick_tags.value = tagsToInput(record.tags);
  reviewForm.elements.published_at.value = toDatetimeLocal(record.published_at);
  reviewForm.elements.review_short.value = record.review_short || "";
  reviewForm.elements.quick_review_short.value = record.review_short || "";
  reviewForm.elements.review_body.value = record.review_body || "";
  reviewForm.elements.quick_rating.value = record.rating ?? "";
  reviewForm.elements.alternate_title.value = record.alternate_title || "";
  reviewForm.elements.featured_artists.value = tagsToInput(record.featured_artists);
  reviewForm.elements.is_playable.checked = Boolean(record.is_playable);
  reviewForm.elements.is_published.checked = Boolean(record.is_published);
  reviewForm.elements.quick_is_published.checked = Boolean(record.is_published);
  reviewForm.elements.quick_music_input.value = [record.song_name || record.title || "", record.alternate_title || ""].filter(Boolean).join("\n");
  activeReviewId = record.id;
  selectedCandidate = null;
  activeCandidates = [];
  activeParsedMusicInput = null;
  renderCandidateList();
  setAutofillStatus("已载入现有乐评，可直接修改短评后保存。");
}

function populateBackgroundForm(record) {
  if (!backgroundForm || !record) {
    return;
  }

  backgroundForm.elements.audio_file.value="";
  backgroundForm.elements.audio_file.dispatchEvent(new Event("studio:reset"));
  backgroundForm.elements.id.value = record.id || "";
  backgroundForm.elements.title.value = record.title || "";
  backgroundForm.elements.artist.value = record.artist || "";
  backgroundForm.elements.publish_date.value = toDatetimeLocal(record.publish_date);
  backgroundForm.elements.sort_order.value = record.sort_order ?? "";
  backgroundForm.elements.audio_url.value = record.audio_url || "";
  backgroundForm.elements.lyrics_or_notes.value = record.lyrics_or_notes || "";
  backgroundForm.elements.is_published.checked = Boolean(record.is_published);
  activeBackgroundId = record.id;
}

function setMode(mode) {
  console.log("[admin] switch view", mode === "reviews" ? "music-reviews" : mode === "background" ? "background-music" : "music-items");
  if(activeMode!==mode)setAdminNotice("");
  activeMode = mode;
  syncMusicNavigationState(mode);
  const isReviewMode = mode === "reviews";
  const isBackgroundMode = mode === "background";

  if (!itemPanel || !reviewPanel || !backgroundPanel) {
    console.error("[admin] view not found", mode === "reviews" ? "musicReviewsView" : "musicItemPanel");
    setAdminNotice("后台音乐视图容器不存在，请检查 admin/music.html。", "error");
    return;
  }

  const albums=mode==="album";
  document.querySelector("#albumPanel").hidden=!albums;
  document.querySelector("#albumMode").classList.toggle("is-active",albums);
  document.querySelector("#trackFilter").hidden=mode!=="items";
  itemPanel.hidden = mode!=="items";
  backgroundPanel.hidden = !isBackgroundMode;
  reviewPanel.hidden = !isReviewMode;
  itemModeButton?.classList.toggle("is-active", mode==="items");
  backgroundModeButton?.classList.toggle("is-active", isBackgroundMode);
  reviewModeButton?.classList.toggle("is-active", isReviewMode);

  if (newButton) {
    iconize(newButton,"plus",isReviewMode?"新建乐评":isBackgroundMode?"新建背景音乐":albums?"新建专辑":"新建曲目");
  }

  refreshList();
}

function refreshList() {
  if(activeMode==="album"){
    const names=[...new Set(itemRecords.map(row=>meta("music:"+row.id).album).filter(Boolean))];
    renderAdminList(listRoot,names.map((title,index)=>({id:String(index),title})),null,
      item=>itemRecords.filter(row=>meta("music:"+row.id).album===item.title).length+" 首");
    listRoot.querySelectorAll("[data-record-id]").forEach(button=>{
      button.querySelector("small").remove();
      button.onclick=()=>{
        library.open(names[Number(button.dataset.recordId)]);
        for(const other of listRoot.children)other.classList.toggle("is-active",button===other);
      };
    });
    return;
  }
  const records = activeMode === "reviews" ? reviewRecords : activeMode === "background" ? backgroundRecords : filtered(itemRecords);
  const activeId = activeMode === "reviews" ? activeReviewId : activeMode === "background" ? activeBackgroundId : activeItemId;
  const renderMeta =
    activeMode === "reviews"
      ? (item) => `${item.song_name || item.title || "未命名歌曲"} · ${item.artist || "未署名"}`
      : activeMode === "background"
        ? (item) => `${item.artist || "背景音乐"} · ${defaultMeta(item)}`
      : (item) => `${item.artist || "未署名"} · ${defaultMeta(item)}`;

  renderAdminList(listRoot, records, activeId, renderMeta);

  listRoot?.querySelectorAll("[data-record-id]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.getAttribute("data-record-id");

      if (activeMode === "reviews") {
        const record = reviewRecords.find((entry) => entry.id === id);
        if (record) {
          populateReviewForm(record);
        }
      } else if (activeMode === "background") {
        const record = backgroundRecords.find((entry) => entry.id === id);
        if (record) {
          populateBackgroundForm(record);
        }
      } else {
        const record = itemRecords.find((entry) => entry.id === id);
        if (record) {
          populateItemForm(record);
        }
      }

      refreshList();
    });
  });
}

async function loadItemRecords(selectId) {
  itemRecords = await listAdminMusicItems();
  if (selectId) {
    const target = itemRecords.find((record) => record.id === selectId);
    if (target) {
      populateItemForm(target);
    }
  }
}

async function loadReviewRecords(selectId) {
  reviewRecords = await listAdminMusicReviews();
  if (selectId) {
    const target = reviewRecords.find((record) => record.id === selectId);
    if (target) {
      populateReviewForm(target);
    }
  }
}

async function loadBackgroundRecords(selectId) {
  backgroundRecords = await listAdminBackgroundMusicTracks();
  if(itemForm.elements.audio_url.value){
    const bg=itemForm.elements.background;
    bg.checked=backgroundRecords.some(b=>b.audio_url===itemForm.elements.audio_url.value&&b.is_published);
    bg.dataset.before=bg.checked?"on":"off";
  }
  if (selectId) {
    const target = backgroundRecords.find((record) => record.id === selectId);
    if (target) {
      populateBackgroundForm(target);
    }
  }
}

function syncNeteaseIdsFromUrl() {
  if (!reviewForm) {
    return;
  }

  const parsed = parseNeteaseUrl(reviewForm.elements.netease_url.value);

  if (parsed.songId) {
    reviewForm.elements.netease_song_id.value = parsed.songId;
    reviewForm.elements.player_type.value = "netease_song";
  }

  if (parsed.playlistId) {
    reviewForm.elements.netease_playlist_id.value = parsed.playlistId;
    reviewForm.elements.player_type.value = "netease_playlist";
  }
}

function setAutofillStatus(message, type = "info") {
  if (!musicAutofillStatus) {
    return;
  }

  musicAutofillStatus.textContent = message;
  musicAutofillStatus.classList.toggle("is-error", type === "error");
  musicAutofillStatus.classList.toggle("is-success", type === "success");
}

function renderCandidateList() {
  if (!musicCandidatesRoot) {
    return;
  }

  musicCandidatesRoot.innerHTML = renderMusicCandidates(activeCandidates, selectedCandidate?.id || "");
  musicCandidatesRoot.querySelectorAll("[data-use-candidate]").forEach((button) => {
    button.addEventListener("click", () => {
      const candidateId = button.getAttribute("data-use-candidate");
      const candidate = activeCandidates.find((item) => item.id === candidateId);
      if (candidate) {
        applyCandidate(candidate);
      }
    });
  });
}

function applyParsedMusicInput(parsed) {
  if (!reviewForm || !parsed) {
    return;
  }

  reviewForm.elements.song_name.value = parsed.song_name_guess || parsed.display_title || "";
  reviewForm.elements.title.value = parsed.song_name_guess || parsed.display_title || "未命名乐评";
  reviewForm.elements.alternate_title.value = parsed.alternate_title || "";
  reviewForm.elements.featured_artists.value = tagsToInput(parsed.featured_artists);
  reviewForm.elements.artist.value = parsed.artist_guess || "";
  reviewForm.elements.netease_song_id.value = parsed.netease_song_id || "";
  reviewForm.elements.netease_playlist_id.value = parsed.netease_playlist_id || "";
  reviewForm.elements.netease_url.value = parsed.netease_url || "";
  reviewForm.elements.metadata_source.value = parsed.netease_song_id || parsed.netease_playlist_id ? "netease_link" : "manual";

  if (parsed.netease_playlist_id) {
    reviewForm.elements.player_type.value = "netease_playlist";
  } else if (parsed.netease_song_id) {
    reviewForm.elements.player_type.value = "netease_song";
  }
}

function applyCandidate(candidate) {
  selectedCandidate = candidate;
  reviewForm.elements.song_name.value = candidate.title || "";
  reviewForm.elements.title.value = candidate.title || activeParsedMusicInput?.song_name_guess || "未命名乐评";
  reviewForm.elements.artist.value = candidate.artist || "";
  reviewForm.elements.album.value = candidate.album || "";
  reviewForm.elements.cover_url.value = candidate.cover_url || "";
  reviewForm.elements.netease_song_id.value = candidate.netease_song_id || "";
  reviewForm.elements.netease_playlist_id.value = candidate.netease_playlist_id || "";
  reviewForm.elements.netease_url.value = candidate.netease_url || "";
  reviewForm.elements.external_music_url.value = candidate.external_music_url || "";
  reviewForm.elements.preview_url.value = candidate.preview_url || "";
  reviewForm.elements.player_type.value = candidate.player_type || "external_link";
  reviewForm.elements.is_playable.checked = Boolean(candidate.is_playable);
  reviewForm.elements.metadata_source.value = candidate.metadata_source || "manual";

  renderCandidateList();
  setAutofillStatus(`已使用候选：${candidate.title || "未命名歌曲"}。`, "success");
}

async function handleAutoRecognizeMusic() {
  const input = reviewForm?.elements.quick_music_input.value.trim() || "";
  if (!input) {
    setAutofillStatus("请先粘贴歌名、歌手或网易云链接。", "error");
    return;
  }

  activeParsedMusicInput = parseMusicInput(input);
  selectedCandidate = null;
  applyParsedMusicInput(activeParsedMusicInput);
  setAutofillStatus(`正在搜索候选：${activeParsedMusicInput.query}`);
  activeCandidates = [];
  renderCandidateList();

  const [itunesResult, musicBrainzResult] = await Promise.allSettled([
    searchItunes(activeParsedMusicInput.query),
    searchMusicBrainz(activeParsedMusicInput.query)
  ]);

  const errors = [itunesResult, musicBrainzResult]
    .filter((result) => result.status === "rejected")
    .map((result) => result.reason?.message || "搜索失败");

  activeCandidates = normalizeCandidates({
    parsed: activeParsedMusicInput,
    itunes: itunesResult.status === "fulfilled" ? itunesResult.value : [],
    musicBrainz: musicBrainzResult.status === "fulfilled" ? musicBrainzResult.value : []
  });
  renderCandidateList();

  const warningText = activeParsedMusicInput.warnings.length ? ` ${activeParsedMusicInput.warnings.join(" ")}` : "";
  if (activeCandidates.length) {
    setAutofillStatus(`找到 ${activeCandidates.length} 个候选。${warningText}`, "success");
  } else {
    setAutofillStatus(`未找到候选，可手动填写高级信息。${errors.join("；") || warningText}`, errors.length ? "error" : "info");
  }
}

function bindModeControls() {
  if (!reviewModeButton) {
    console.warn("music reviews nav not found");
  }

  itemModeButton?.addEventListener("click", () => setMode("items"));
  backgroundModeButton?.addEventListener("click", () => setMode("background"));
  reviewModeButton?.addEventListener("click", () => {
    console.log("[admin] music reviews nav clicked");
    setMode("reviews");
  });

  newButton?.addEventListener("click", () => {
    if(activeMode==="album")return library.open();
    if (activeMode === "reviews") {
      resetReviewForm();
    } else if (activeMode === "background") {
      resetBackgroundForm();
    } else {
      resetItemForm();
    }
    refreshList();
  });
}

function bindItemForm() {
  deleteItemButton?.addEventListener("click", async () => {
    if (!activeItemId || !window.confirm("确定删除这条音乐内容吗？")) {
      return;
    }

    try {
      await deleteMusicItem(activeItemId);
      meta("music:"+activeItemId,null);
      setAdminNotice("音乐条目已删除。", "success");
      resetItemForm();
      await loadItemRecords();
      refreshList();
    } catch (error) {
      setAdminNotice(error.message || "删除失败，请检查权限配置。", "error");
    }
  });

  itemForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button=itemForm.querySelector("[type=submit]");
    if(button.disabled)return;
    const locked=[...document.querySelectorAll("button,input,select,textarea")].filter(el=>!el.disabled);
    locked.forEach(el=>el.disabled=true);
    try {
      const inputs=itemForm.elements;
      if(!inputs.title.value.trim())throw Error("请输入曲名。");
      if(inputs.background.checked&&!inputs.audio_url.value&&!inputs.audio_file.files.length)throw Error("请先上传音频。");
      let coverImageUrl = itemForm.elements.cover_image_url.value.trim();
      let audioUrl = itemForm.elements.audio_url.value.trim();
      const coverFile = itemForm.elements.cover_file.files?.[0];
      const audioFile = itemForm.elements.audio_file.files?.[0];

      if (audioFile) validateAsset("audio", audioFile);
      if (coverFile) {
        const uploadedCover = await uploadPublicAsset({
          bucket: STORAGE_BUCKETS.covers,
          file: coverFile,
          folder: "music-covers",
          baseName: itemForm.elements.title.value
        });

        coverImageUrl = uploadedCover.url;
      }

      if (audioFile) {
        const uploadedAudio = await uploadPublicAsset({
          bucket: STORAGE_BUCKETS.audio,
          file: audioFile,
          folder: "tracks",
          baseName: itemForm.elements.title.value
        });

        audioUrl = uploadedAudio.url;
      }

      const payload = {
        id: itemForm.elements.id.value || undefined,
        title: itemForm.elements.title.value.trim(),
        artist: itemForm.elements.artist.value.trim(),
        publish_date: itemForm.elements.publish_date.value ? new Date(itemForm.elements.publish_date.value).toISOString() : new Date().toISOString(),
        sort_order: itemForm.elements.sort_order.value,
        cover_image_url: coverImageUrl || null,
        audio_url: audioUrl,
        description: itemForm.elements.description.value.trim(),
        lyrics_or_notes: itemForm.elements.lyrics_or_notes.value.trim(),
        is_published: itemForm.elements.is_published.checked
      };

      const f=itemForm.elements;
      if(f.background.checked&&!audioUrl)throw Error("请先上传音频。");
      const previous=f.audio_url.value;
      const record = await saveMusicItem(payload);
      activeItemId=record.id;
      f.id.value=record.id;f.audio_url.value=audioUrl;f.cover_image_url.value=coverImageUrl;
      f.audio_file.value=f.cover_file.value="";
      for(const input of [f.audio_file,f.cover_file])input.dispatchEvent(new Event("studio:reset"));
      try{
        await syncTrack(record,previous,{album:f.album.value.trim(),original:f.original.checked,source:f.source.value.trim()},f.background.checked);
        await loadBackgroundRecords();
      }catch(err){throw Error("曲目已保存，请核对本机分组及背景队列。"+err.message)}
      setAdminNotice("音乐条目已保存。", "success");
      try { await loadItemRecords(record.id); }
      catch { setAdminNotice("已保存，列表刷新失败。请刷新页面核对。", "error"); }
      refreshList();
    } catch (error) {
      setAdminNotice(error.message || "保存失败，请检查权限配置。", "error");
    }
    finally{locked.forEach(el=>el.disabled=false)}
  });
}

function bindBackgroundForm() {
  deleteBackgroundButton?.addEventListener("click", async () => {
    if (!activeBackgroundId || !window.confirm("确定删除这条背景音乐吗？")) {
      return;
    }

    try {
      await deleteBackgroundMusicTrack(activeBackgroundId);
      setAdminNotice("背景音乐已删除。", "success");
      resetBackgroundForm();
      await loadBackgroundRecords();
      refreshList();
    } catch (error) {
      setAdminNotice(error.message || "删除失败，请检查权限配置。", "error");
    }
  });

  guardSave(backgroundForm, async (event) => {
    event.preventDefault();

    try {
      if(!backgroundForm.elements.title.value.trim())throw Error("请输入背景音乐名称。");
      let audioUrl = backgroundForm.elements.audio_url.value.trim();
      const audioFile = backgroundForm.elements.audio_file.files?.[0];

      if (audioFile) {
        const uploadedAudio = await uploadPublicAsset({
          bucket: STORAGE_BUCKETS.audio,
          file: audioFile,
          folder: "background-music",
          baseName: backgroundForm.elements.title.value
        });

        audioUrl = uploadedAudio.url;
      }

      if (!audioUrl) {
        setAdminNotice("请先上传或保留背景音频文件。", "error");
        return;
      }

      const payload = {
        id: backgroundForm.elements.id.value || undefined,
        title: backgroundForm.elements.title.value.trim(),
        artist: backgroundForm.elements.artist.value.trim(),
        publish_date: backgroundForm.elements.publish_date.value ? new Date(backgroundForm.elements.publish_date.value).toISOString() : new Date().toISOString(),
        sort_order: backgroundForm.elements.sort_order.value,
        audio_url: audioUrl,
        lyrics_or_notes: backgroundForm.elements.lyrics_or_notes.value.trim(),
        is_published: backgroundForm.elements.is_published.checked
      };

      const record = await saveBackgroundMusicTrack(payload);
      activeBackgroundId = record.id;
      backgroundForm.elements.id.value = record.id;
      setAdminNotice("背景音乐已保存。", "success");
      try { await loadBackgroundRecords(record.id); }
      catch { setAdminNotice("已保存，列表刷新失败。请刷新页面核对。", "error"); }
      refreshList();
    } catch (error) {
      const message = error.message || "保存失败，请检查背景音乐表和权限配置。";
      const isRlsError = /row-level security|violates row-level security/i.test(message);
      setAdminNotice(
        isRlsError ? `背景音乐记录保存被 Supabase 表 RLS 拦截。${message}` : message,
        "error"
      );
    }
  });
}

function bindReviewForm() {
  // Keep both editors consistent, including unchecking publication or clearing a field.
  for(const name of ["is_published","tags","rating","review_short"]){
    const full=reviewForm.elements[name], quick=reviewForm.elements["quick_"+name];
    const key=name==="is_published"?"checked":"value";
    full[key]=quick[key];
    full.addEventListener("input",()=>{quick[key]=full[key]});
    quick.addEventListener("input",()=>{full[key]=quick[key]});
  }
  reviewForm?.elements.netease_url.addEventListener("change", syncNeteaseIdsFromUrl);
  reviewForm?.elements.netease_url.addEventListener("blur", syncNeteaseIdsFromUrl);
  reviewForm?.elements.quick_music_input.addEventListener("input", () => {
    const parsed = parseMusicInput(reviewForm.elements.quick_music_input.value);
    activeParsedMusicInput = parsed;
    applyParsedMusicInput(parsed);
  });
  autoRecognizeMusicButton?.addEventListener("click", async () => {
    try {
      await handleAutoRecognizeMusic();
    } catch (error) {
      console.error(error);
      setAutofillStatus(error.message || "自动识别失败。", "error");
    }
  });

  saveMusicReviewButton?.addEventListener("click", () => {
    console.log("[music review] save clicked");
  });

  deleteReviewButton?.addEventListener("click", async () => {
    if (!activeReviewId || !window.confirm("确定删除这篇乐评吗？")) {
      return;
    }

    try {
      await deleteMusicReview(activeReviewId);
      setAdminNotice("乐评已删除。", "success");
      resetReviewForm();
      await loadReviewRecords();
      refreshList();
    } catch (error) {
      setAdminNotice(error.message || "删除失败，请检查权限配置。", "error");
    }
  });

  guardSave(reviewForm, async (event) => {
    event.preventDefault();
    syncNeteaseIdsFromUrl();

    try {
      const quickInput = reviewForm.elements.quick_music_input.value.trim();
      const parsed = activeParsedMusicInput || parseMusicInput(quickInput);
      if (!reviewForm.elements.song_name.value.trim() && parsed.song_name_guess) {
        applyParsedMusicInput(parsed);
      }

      const title =
        reviewForm.elements.title.value.trim() ||
        reviewForm.elements.song_name.value.trim() ||
        parsed.song_name_guess ||
        "未命名乐评";
      if (!title) {
        setAdminNotice("请先填写乐评标题。", "error");
        return;
      }

      const payload = {
        id: reviewForm.elements.id.value || undefined,
        title,
        slug: reviewForm.elements.slug.value.trim() || slugify(`${title}-${reviewForm.elements.artist.value}`),
        song_name: reviewForm.elements.song_name.value.trim(),
        artist: reviewForm.elements.artist.value.trim(),
        album: reviewForm.elements.album.value.trim(),
        rating: reviewForm.elements.quick_rating.value || reviewForm.elements.rating.value,
        netease_url: reviewForm.elements.netease_url.value.trim(),
        netease_song_id: reviewForm.elements.netease_song_id.value.trim(),
        netease_playlist_id: reviewForm.elements.netease_playlist_id.value.trim(),
        external_music_url: reviewForm.elements.external_music_url.value.trim(),
        preview_url: reviewForm.elements.preview_url.value.trim(),
        player_type: reviewForm.elements.player_type.value,
        mood: reviewForm.elements.mood.value.trim(),
        cover_url: reviewForm.elements.cover_url.value.trim() || null,
        tags: normalizeTagsInput(reviewForm.elements.quick_tags.value || reviewForm.elements.tags.value),
        published_at: reviewForm.elements.published_at.value ? new Date(reviewForm.elements.published_at.value).toISOString() : new Date().toISOString(),
        review_short: reviewForm.elements.quick_review_short.value.trim() || reviewForm.elements.review_short.value.trim(),
        review_body: reviewForm.elements.review_body.value.trim(),
        is_playable: reviewForm.elements.is_playable.checked,
        is_published: reviewForm.elements.quick_is_published.checked,
        metadata_source: reviewForm.elements.metadata_source.value.trim() || selectedCandidate?.metadata_source || "manual",
        metadata_raw: selectedCandidate?.metadata_raw || parsed,
        alternate_title: reviewForm.elements.alternate_title.value.trim() || parsed.alternate_title,
        featured_artists: normalizeTagsInput(reviewForm.elements.featured_artists.value).length
          ? normalizeTagsInput(reviewForm.elements.featured_artists.value)
          : parsed.featured_artists
      };

      console.log("[music review] save payload", {
        hasId: Boolean(payload.id),
        title: payload.title,
        slug: payload.slug,
        player_type: payload.player_type,
        hasSongId: Boolean(payload.netease_song_id),
        hasPlaylistId: Boolean(payload.netease_playlist_id),
        is_published: payload.is_published
      });

      const record = await saveMusicReview(payload);
      activeReviewId = record.id;
      reviewForm.elements.id.value = record.id;
      setAdminNotice("乐评已保存。", "success");
      try { await loadReviewRecords(record.id); }
      catch { setAdminNotice("已保存，列表刷新失败。请刷新页面核对。", "error"); }
      refreshList();
    } catch (error) {
      console.error(error);
      setAdminNotice(error.message || "保存失败，请检查乐评字段或权限配置。", "error");
    }
  });
}

async function initMusicAdminPage() {
  const session = await bootstrapAdminPage();
  if (!session) {
    return;
  }

  const loadResults = await Promise.allSettled([loadItemRecords(), loadBackgroundRecords(), loadReviewRecords()]);
  const failedLoads = loadResults
    .map((result, index) => ({
      result,
      label: ["音乐条目", "背景音乐", "乐评"][index]
    }))
    .filter((entry) => entry.result.status === "rejected");

  if (failedLoads.length) {
    failedLoads.forEach((entry) => console.error(`[admin] ${entry.label}列表读取失败`, entry.result.reason));
    setAdminNotice(
      `${failedLoads.map((entry) => entry.label).join("、")}列表读取失败：${failedLoads[0].result.reason?.message || "请确认对应 Supabase 表已创建。"}`,
      "error"
    );
  }

  library=setupLibrary({records:()=>itemRecords,refresh:refreshList,mode:setMode,
    reload:async()=>{await loadItemRecords();resetItemForm();filtered(itemRecords)},
    review:f=>{
      resetReviewForm();setMode("reviews");
      const r=reviewForm.elements;
      r.title.value=r.song_name.value=f.title.value;
      r.artist.value=f.artist.value;r.album.value=f.album.value;
      r.quick_music_input.value=f.source.value||f.title.value;
      if(/^https?:/.test(f.source.value)){r.netease_url.value=f.source.value;syncNeteaseIdsFromUrl()}
    }});
  bindModeControls();
  bindItemForm();
  bindBackgroundForm();
  bindReviewForm();
  const initialView = new URLSearchParams(window.location.search).get("view");
  setMode(initialView === "reviews" ? "reviews" : initialView === "background" ? "background" : "items");
}

initMusicAdminPage();
