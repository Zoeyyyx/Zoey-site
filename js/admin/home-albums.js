import { getSiteSetting, upsertSiteSetting } from "../services/site-settings-service.js";
import { selectedIds, wallKey, wallLimit, hasPreview } from "../lib/home-albums.js";
import { loadAlbums } from "../services/gallery-data.js";
import { createImages } from "../services/gallery-images.js";

export async function initHomeAlbums() {
  const form = document.getElementById("homeAlbums");
  const list = form.querySelector(".wall-choices");
  const status = form.querySelector("[role=status]");
  const submit = form.querySelector("[type=submit]");
  const modes = [...form.querySelectorAll("[data-mode]")];
  const controller = new AbortController();
  const {signal} = controller;
  window.addEventListener("pagehide", event => {
    if (!event.persisted) controller.abort();
  }, {signal});
  const images = createImages(signal);
  try {
    const [albums, setting] = await Promise.all([
      loadAlbums(signal, {publishedOnly:true}), getSiteSetting(wallKey)
    ]);
    if (signal.aborted) return;
    const choices = albums.filter(album => album.is_published &&
      album.works.some(work => work.album_id === album.id && hasPreview(work)));
    const saved = selectedIds(setting);
    const ids = saved.filter(id => choices.some(album => album.id === id));
    let manual = ids.length > 0;
    let previous = JSON.stringify(saved);
    const cards = new Map();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const img = entry.target;
        observer.unobserve(img);
        images.resolve(img.dataset.path).then(url => { img.src = url; }).catch(() => img.hidden = true);
      }
    }, {rootMargin:"100px"});
    signal.addEventListener("abort", () => observer.disconnect(), {once:true});
    function refresh() {
      for (const button of modes) {
        const active = manual === (button.dataset.mode === "manual");
        button.disabled = false;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", active);
      }
      list.hidden = !manual;
      for (const [id, card] of cards) {
        const index = ids.indexOf(id);
        card.setAttribute("aria-pressed", index !== -1);
        card.lastElementChild.textContent = index < 0 ? "" : String(index + 1);
      }
      submit.disabled = (manual && !ids.length) || JSON.stringify(manual ? ids : []) === previous;
      status.textContent = manual ? (choices.length ? "已选 " + ids.length + " / " + wallLimit : "暂无含缩略图的已发布画册") : "";
    }
    for (const album of choices) {
      const works = album.works.filter(hasPreview);
      const cover = works.find(work => work.id === album.cover_item_id) || works[0];
      const card = document.createElement("button");
      card.type = "button";
      card.title = [album.title,album.series,album.date].filter(Boolean).join(" · ");
      const img = new Image();
      img.alt = "";
      img.dataset.path = cover.thumbnail_url;
      img.onerror = () => { img.hidden = true; };
      const label = document.createElement("span");
      label.textContent = album.title || "未命名画册";
      card.append(img, label, document.createElement("b"));
      card.onclick = () => {
        const index = ids.indexOf(album.id);
        if (index >= 0) ids.splice(index,1);
        else if (ids.length < wallLimit) ids.push(album.id);
        else { status.textContent = "最多选择 " + wallLimit + " 本"; return; }
        refresh();
      };
      cards.set(album.id,card);
      list.append(card);
      observer.observe(img);
    }
    for (const button of modes) button.onclick = () => {
      manual = button.dataset.mode === "manual";
      refresh();
    };
    refresh();
    if (saved.length !== ids.length) status.textContent = "已忽略下架或没有缩略图的画册";
    form.onsubmit = async event => {
      event.preventDefault();
      if (submit.disabled) return;
      const albumIds = manual ? ids.slice() : [];
      const controls = [...form.querySelectorAll("button")];
      controls.forEach(button => button.disabled = true);
      status.textContent = "保存中…";
      try {
        await upsertSiteSetting(wallKey, {albumIds});
        previous = JSON.stringify(albumIds);
        refresh();
        status.textContent = "已应用";
      } catch (error) {
        refresh();
        status.textContent = "保存失败 · " + error.message;
      } finally {
        for (const card of cards.values()) card.disabled = false;
      }
    };
  } catch (error) {
    status.textContent = "画册读取失败 · " + error.message;
  }
}
