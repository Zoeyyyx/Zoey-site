import {
  getPublishedMusicReviewBySlug,
  listPublishedMusicItems,
  listPublishedMusicReviews
} from "../services/music-service.js";
import { ensureArray, escapeHtml, formatDate, getSearchParam } from "../lib/utils.js";

import { setupReader } from "./reader.js";
import { restoreList, rememberList, connectBack } from "./reading-nav.js";

export function mountPage(signal) {
  const musicRoot = document.querySelector("#musicList");
  const publishedCountNode = document.querySelector("#musicPublishedCount");
  const recentListNode = document.querySelector("#musicRecentList");

  function renderTags(tags) {
    return ensureArray(tags)
      .map((tag) => `<span class="music-review-tag">${escapeHtml(tag)}</span>`)
      .join("");
  }

  function buildNeteaseUrl(review) {
    if (review.netease_url) {
      return review.netease_url;
    }

    if (review.netease_song_id) {
      return `https://music.163.com/#/song?id=${encodeURIComponent(review.netease_song_id)}`;
    }

    if (review.netease_playlist_id) {
      return `https://music.163.com/#/playlist?id=${encodeURIComponent(review.netease_playlist_id)}`;
    }

    return "";
  }

  function buildExternalMusicUrl(review) {
    return buildNeteaseUrl(review) || review.external_music_url || "";
  }

  function buildPlayer(review) {
    const externalUrl = buildExternalMusicUrl(review);
    const isPlaylist = review.player_type === "netease_playlist";
    const playerId = isPlaylist ? review.netease_playlist_id : review.netease_song_id;

    if (review.is_playable && playerId && ["netease_song", "netease_playlist"].includes(review.player_type)) {
      const type = isPlaylist ? "0" : "2";
      const height = isPlaylist ? 110 : 86;
      const playerHeight = isPlaylist ? 90 : 66;
      const src = `https://music.163.com/outchain/player?type=${type}&id=${encodeURIComponent(playerId)}&auto=0&height=${playerHeight}`;

      return `
        <div class="music-player-shell">
          <iframe
            title="${escapeHtml(review.title)} 网易云音乐播放器"
            src="${escapeHtml(src)}"
            width="100%"
            height="${height}"
            frameborder="0"
            loading="lazy"
            allow="encrypted-media"
          ></iframe>
        </div>
      `;
    }

    if (review.is_playable && review.player_type === "preview" && review.preview_url) {
      return `
        <div class="music-player-shell">
          <audio controls preload="none" src="${escapeHtml(review.preview_url)}"></audio>
        </div>
      `;
    }

    if (!externalUrl) {
      return '<p class="music-player-fallback">暂未填写音乐平台链接。</p>';
    }

    const label = buildNeteaseUrl(review) ? "在网易云音乐打开" : "打开音乐平台";
    return `
      <a class="music-open-link" href="${escapeHtml(externalUrl)}" target="_blank" rel="noopener noreferrer">${label}</a>
    `;
  }

  function renderCover(imageUrl, title) {
    return imageUrl
      ? `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(title)}" loading="lazy">`
      : '<div class="music-card-cover-placeholder"><span>Music</span></div>';
  }

  function renderReviewCard(review) {
    return `
      <article class="music-review-card">
        <a class="music-review-cover" href="music.html?review=${encodeURIComponent(review.slug)}" aria-label="阅读 ${escapeHtml(review.title)}">
          ${renderCover(review.cover_url, review.title)}
        </a>
        <div class="music-review-card-body">
          <div class="music-card-head">
            <div>

              <h2>${escapeHtml(review.song_name || review.title)}</h2>
            </div>
            <span class="music-card-date">${escapeHtml(formatDate(review.published_at))}</span>
          </div>
          <p class="music-card-artist">${escapeHtml(review.artist || "未署名")}${review.album ? ` · ${escapeHtml(review.album)}` : ""}</p>
          <p class="music-card-description">${escapeHtml(review.review_short || "还没有写入短评。")}</p>
          <div class="music-review-meta">
            ${review.rating != null ? `<span>评分 ${escapeHtml(review.rating)} / 10</span>` : ""}
            ${review.player_type === "preview" ? "<span>30 秒试听</span>" : review.is_playable ? "<span>网易云外链播放器</span>" : "<span>外链打开</span>"}
          </div>
          <div class="music-review-tags">${renderTags(review.tags)}</div>
          <div class="music-review-actions">
            <a class="music-open-link" href="music.html?review=${encodeURIComponent(review.slug)}">阅读全文</a>
            ${
              !review.is_playable && buildExternalMusicUrl(review)
                ? `<a class="music-open-link is-ghost" href="${escapeHtml(buildExternalMusicUrl(review))}" target="_blank" rel="noopener noreferrer">打开音乐平台</a>`
                : ""
            }
          </div>
        </div>
      </article>
    `;
  }

  function renderMusicItem(item) {
    return `
      <article class="paper content-card music-card" id="track-${escapeHtml(item.id)}">
        <div class="music-card-cover">
          ${renderCover(item.cover_image_url, item.title)}
        </div>
        <div class="music-card-body">
          <div class="music-card-head">
            <div>

              <h2>${escapeHtml(item.title)}</h2>
            </div>
            <span class="music-card-date">${escapeHtml(formatDate(item.publish_date))}</span>
          </div>
          <p class="music-card-artist">${escapeHtml(item.artist || "未署名")}</p>
          <p class="music-card-description">${escapeHtml(item.description || "暂无说明。")}</p>
          ${item.audio_url ? `<audio controls preload="none" src="${escapeHtml(item.audio_url)}"></audio>` : ""}
          ${
            item.lyrics_or_notes
              ? `<details class="music-card-notes"><summary>歌词 / 备注</summary><p>${escapeHtml(item.lyrics_or_notes).replaceAll("\n", "<br>")}</p></details>`
              : ""
          }
        </div>
      </article>
    `;
  }

  function renderMusicPage({ items, reviews, itemError, reviewError }) {
    if (!musicRoot) {
      return;
    }

    if (!items.length && !reviews.length && !itemError && !reviewError) {
      musicRoot.innerHTML = '<p class="writing-empty">还没有已发布的音乐内容。</p>';
      return;
    }

    musicRoot.innerHTML = `
      <section class="music-section-block">
        <div class="music-section-head">
          <div>

            <h2>乐评</h2>
          </div>
          <span>${reviews.length} 篇</span>
        </div>
        <div class="music-review-list">
          ${
            reviews.length
              ? reviews.map(renderReviewCard).join("")
              : reviewError ? '<p class="writing-empty">乐评读取失败。</p>' : '<p class="writing-empty">还没有发布的乐评。</p>'
          }
        </div>
      </section>

      <section class="music-section-block">
        <div class="music-section-head">
          <div>

            <h2>音乐条目</h2>
          </div>
          <span>${items.length} 条</span>
        </div>
        ${items.length ? items.map(renderMusicItem).join("") : itemError ? '<p class="writing-empty">音乐条目读取失败。</p>' : '<p class="writing-empty">还没有已发布的音乐条目。</p>'}
      </section>
    `;
  }

  function renderReviewDetail(review) {
    if (!musicRoot) {
      return;
    }

    musicRoot.innerHTML = `
      <article class="music-review-detail reader">

        <div class="music-review-hero">
          ${review.cover_url ? `<div class="music-review-cover music-review-cover-large">${renderCover(review.cover_url, review.title)}</div>` : ""}
          <div class="music-review-hero-copy">

            <h2>${escapeHtml(review.title)}</h2>
            <p class="music-card-artist">${escapeHtml(review.song_name || "未命名歌曲")} · ${escapeHtml(review.artist || "未署名")}</p>
            ${review.album ? `<p class="music-card-description">专辑：${escapeHtml(review.album)}</p>` : ""}
            <div class="music-review-meta">
              ${review.rating != null ? `<span>评分 ${escapeHtml(review.rating)} / 10</span>` : ""}
              ${review.mood ? `<span>${escapeHtml(review.mood)}</span>` : ""}
              ${review.published_at ? `<span>${escapeHtml(formatDate(review.published_at))}</span>` : ""}
            </div>
            <div class="music-review-tags">${renderTags(review.tags)}</div>
          </div>
        </div>

        ${buildPlayer(review)}

        <div class="article-body music-review-body">

        </div>

        ${
          buildExternalMusicUrl(review)
            ? `<a class="music-open-link is-inline" href="${escapeHtml(buildExternalMusicUrl(review))}" target="_blank" rel="noopener noreferrer">${buildNeteaseUrl(review) ? "在网易云音乐打开" : "打开音乐平台"}</a>`
            : ""
        }
      </article>
    `;
  }

  function renderSidebarMeta({ items, reviews }) {
    if (publishedCountNode) {
      publishedCountNode.textContent = String(items.length + reviews.length);
    }

    if (!recentListNode) {
      return;
    }

    const recent = [
      ...reviews.map((item) => ({ ...item, type: "乐评", date: item.published_at })),
      ...items.map((item) => ({ ...item, type: "音乐", date: item.publish_date }))
    ]
      .sort((left, right) => new Date(right.date || 0).getTime() - new Date(left.date || 0).getTime())
      .slice(0, 4);

    recentListNode.innerHTML = recent.length
      ? recent
          .map((item) => `
            <span>
              <strong>${escapeHtml(item.title)}</strong>
              <small>${escapeHtml(item.type)} · ${escapeHtml(formatDate(item.date))}</small>
            </span>
          `)
          .join("")
      : `
        <span>
          <strong>暂无条目</strong>
          <small>发布后会自动出现在这里</small>
        </span>
      `;
  }

  async function initMusicPage() {
    const reviewSlug = getSearchParam("review");

    try {
      if (reviewSlug) {
        const main = musicRoot.closest("main");
        main.classList.add("reading");
        main.querySelector(".subpage-rail-head").innerHTML = '<a class="reader-back" href="music.html"><svg width="22" height="20" viewBox="0 0 22 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M21 10H2m8-8-8 8 8 8"/></svg>返回音乐</a>';
        connectBack(signal);
        const review = await getPublishedMusicReviewBySlug(reviewSlug);
        if (signal.aborted) return;
        renderReviewDetail(review);
        const { renderProse } = await import("../lib/prose.js");
        if (signal.aborted) return;
        renderProse(musicRoot.querySelector(".article-body"), review.review_body || review.review_short);
        if (!setupReader(signal)) {
          const [items, reviews] = await Promise.allSettled([listPublishedMusicItems(), listPublishedMusicReviews()]);
          if (!signal.aborted) renderSidebarMeta({ items: items.value || [], reviews: reviews.value || [review] });
        }
        return;
      }

      rememberList(signal);
      const [tracks, articles] = await Promise.allSettled([listPublishedMusicItems(), listPublishedMusicReviews()]);
      const items = tracks.value ?? [];
      const reviews = articles.value ?? [];
      if (signal.aborted) return;
      renderMusicPage({ items, reviews, itemError: tracks.status === "rejected", reviewError: articles.status === "rejected" });
      if (location.hash.startsWith("#track-")) document.getElementById(location.hash.slice(1))?.scrollIntoView();
      renderSidebarMeta({ items, reviews });
      restoreList(signal);
    } catch (error) {
      if (signal.aborted) return;
      if (musicRoot) {
        musicRoot.innerHTML = '<p class="writing-empty">音乐内容暂时无法读取，请先完成 Supabase 配置。</p>';
      }
      renderSidebarMeta({ items: [], reviews: [] });
    }
  }

  return initMusicPage();
}

if (!document.querySelector(".zoey-header")) mountPage(new AbortController().signal);
