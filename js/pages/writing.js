import { listPublishedPosts } from "../services/posts-service.js";
import { escapeHtml, formatDate, plainTextExcerpt } from "../lib/utils.js";
import { rememberList, restoreList } from "./reading-nav.js";
import { articleDate } from "./preview.js";
import { indicator } from "./indicator.js";
import { journalMotion } from "./journal-motion.js";

export function fetchRows() {
  return listPublishedPosts("id,slug,title,summary,category,cover_image_url,publish_date,featured");
}

function entry(post, index) {
  const summary = plainTextExcerpt(post.summary, 110);
  const cover = escapeHtml(post.cover_image_url);
  return `<article class="writing-card" data-slug="${escapeHtml(post.slug)}">
    <a class="writing-card-link" href="post.html?slug=${encodeURIComponent(post.slug)}">
      ${cover ? `<div class="writing-card-cover"><img src="${cover}" alt="" ${index ? 'loading="lazy"' : ""}></div>` : ""}
      <div class="entry-copy">
        <h2>${escapeHtml(post.title)}</h2>
        ${summary ? `<p>${escapeHtml(summary)}</p>` : ""}
        <div class="entry-meta"><time datetime="${escapeHtml(post.publish_date)}">${articleDate(post.publish_date)}</time></div>
      </div>
    </a>
    <button type="button" class="preview-toggle" aria-label="预读${escapeHtml(post.title)}" aria-controls="writingInfo" aria-expanded="false">预读</button>
  </article>`;
}

export function mountPage(signal, prepared) {
  rememberList(signal);
  const results = document.querySelector("#writingSections");
  const search = document.querySelector("#writingSearchInput");
  const params = new URLSearchParams(location.search);
  search.value = params.get("q") || "";
  const filters = { category: params.get("category") || "", year: params.get("year") || "" };
  const controls = [];
  const preview = journalMotion(results.parentElement, signal);
  let posts = [];
  function group(root, key, values, label) {
    if (!values.has(filters[key])) filters[key] = "";
    root.innerHTML = ["", ...values].map(value =>
      `<button type="button" data-writing-${key}="${escapeHtml(value)}" value="${escapeHtml(value)}">${escapeHtml(value || label)}</button>`
    ).join("");
    const move = indicator(root, signal);
    controls.push(() => {
      for (const button of root.querySelectorAll("button")) {
        const selected = filters[key] === button.value;
        button.setAttribute("aria-pressed", String(selected));
        if (selected) move(button);
      }
    });
    root.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;
      filters[key] = button.value;
      render();
      if (scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" });
    }, { signal });
  }

  function render() {
    preview.clear();
    const query = search.value.trim().normalize("NFKC").toLowerCase();
    const url = new URL(location.href);
    for (const [key, value] of Object.entries({ ...filters, q: search.value.trim() })) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (url.href !== location.href) history.replaceState(history.state, "", url);
    controls.forEach(update => update());
    const matches = posts.filter(post =>
      (!filters.category || post.category === filters.category) &&
      (!filters.year || formatDate(post.publish_date).startsWith(filters.year)) &&
      [post.title, post.summary, post.category].join(" ").normalize("NFKC").toLowerCase().includes(query));
    results.innerHTML = matches.length ? matches.map(entry).join("")
      : posts.length ? '没有匹配的文章。<button type="button">清除筛选</button>' : "暂无文章";
  }
  async function load(rows) {
    results.textContent = "正在加载…";
    try {
      posts = rows || await fetchRows();
    } catch {
      if (!signal.aborted) results.innerHTML = '文章加载失败。<button type="button">重试</button>';
      return;
    }
    if (signal.aborted) return;
    group(document.querySelector("#writingCategoryNav"), "category", new Set(posts.map(p => p.category).filter(Boolean)), "全部文章");
    group(document.querySelector("#writingYears"), "year", new Set(posts.map(p => formatDate(p.publish_date).slice(0,4)).filter(Boolean)), "全部年份");
    render();
    if (history.state?.readingSlug) preview.restore(history.state.readingSlug, history.state.previewOpen);
    restoreList(signal);
  }
  results.addEventListener("click", event => {
    if (!event.target.closest("#writingSections > button")) return;
    if (!posts.length) return load();
    search.value = filters.year = filters.category = "";
    render();
    search.focus();
  }, { signal });
  search.addEventListener("input", () => { if (posts.length) render(); }, { signal });
  return load(prepared?.rows);
}

if (!document.querySelector(".zoey-header")) mountPage(new AbortController().signal);
