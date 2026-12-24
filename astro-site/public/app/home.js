import { mountPreviews } from "./home-previews.js";
import { calendarMarkup, mountCreationCalendar } from "./creation-calendar.js";
import { bindHomeNav, homeNavMarkup } from "./home-nav.js";
import { mountMiniDeck, miniDeckMarkup } from './mini-deck.js';
import { layoutController } from './home-layout.js';
import { listPublishedNotes } from "../js/services/notes-service.js";
import { listPublishedPosts } from "../js/services/posts-service.js";
import { calendarPhotos } from "./gallery-data.js";
import { published } from "./published.js";
import { listPublishedMusicItems } from "../js/services/music-service.js";
import { getSiteSetting } from "../js/services/site-settings-service.js";
import { escapeHtml, formatDate, plainTextExcerpt } from "../js/lib/utils.js";

const readPosts = () => listPublishedPosts("id,slug,title,summary,content_html,publish_date,updated_at,is_published");
const readHero = () => getSiteSetting("home_hero");

export function mountHome(signal) {
  const recentGrid = document.querySelector("#homeRecentGrid");
  const recentStats = document.querySelector("#homeRecentStats");
  const signalsGrid = document.querySelector("#homeSignalsGrid");
  const heroCopy = document.querySelector("#homeHeroCopy");
  const heroImage = document.querySelector("#homeHeroImage");
  const DEFAULT_HERO_IMAGE = heroImage?.src;
  const HERO_PLACEHOLDER_SOURCE = "placeholder";
  const HOME_HERO_COPY = {
    kicker: "Opening Frame / Zoey Site",
    titleLines: ["Zoey，", "你在这里", "做甚？"],
    actions: [
      {
        label: "探索更多",
        href: "#homeRecentGrid",
        className: "hero-copy__primary"
      },
      {
        label: "先看碎碎念",
        href: "notes.html",
        className: "hero-copy__secondary"
      }
    ]
  };

  function stripHtml(value = "") {
    return String(value).replace(/<[^>]*>/g, " ");
  }

  function estimateTextUnits(value = "") {
    const text = stripHtml(value).replace(/\s+/g, " ").trim();
    const cjkCount = (text.match(/[\u3400-\u9fff\uf900-\ufaff]/g) || []).length;
    const latinWordCount = (text.replace(/[\u3400-\u9fff\uf900-\ufaff]/g, " ").match(/[A-Za-z0-9]+(?:[-'][A-Za-z0-9]+)*/g) || []).length;
    return cjkCount + latinWordCount;
  }

  function estimateTotalWords(notes, posts) {
    const notesCount = notes.reduce((total, item) => total + estimateTextUnits(item.content), 0);
    const postsCount = posts.reduce(
      (total, item) => total + estimateTextUnits(`${item.content_html || ""} ${item.summary || ""}`),
      0
    );
    return notesCount + postsCount;
  }

  function formatCompactNumber(value) {
    if (value >= 1000) {
      return `${Math.round(value / 1000)}k`;
    }

    return String(value);
  }

  function renderStatDoodle(type) {
    const doodles = {
      notes: `
        <svg class="stat-doodle stat-doodle--notes" viewBox="0 0 80 36" aria-hidden="true">
          <path d="M10 22c12 10 29-15 14-16-12-.8-10 25 8 23 19-2 13-26-1-20-13 5-4 25 12 19 11-4 10-17 1-15-11 2-8 20 8 18 8-1 13-7 16-14"></path>
          <path d="M16 10c6-6 14-8 24-7"></path>
        </svg>
      `,
      posts: `
        <svg class="stat-doodle stat-doodle--posts" viewBox="0 0 80 36" aria-hidden="true">
          <path d="M10 24c18-14 38-19 60-15"></path>
          <path d="M12 28c19-9 36-13 52-13"></path>
        </svg>
      `,
      visual: `
        <svg class="stat-doodle stat-doodle--visual" viewBox="0 0 80 36" aria-hidden="true">
          ${Array.from({ length: 16 })
            .map((_, index) => {
              const x = 18 + (index % 4) * 13;
              const y = 7 + Math.floor(index / 4) * 8;
              const fill = index === 11 || index === 14 ? "var(--color-yellow)" : "#0027BB";
              return `<circle cx="${x}" cy="${y}" r="3.4" fill="${fill}"></circle>`;
            })
            .join("")}
        </svg>
      `,
      music: `
        <svg class="stat-doodle stat-doodle--music" viewBox="0 0 80 36" aria-hidden="true">
          <circle cx="38" cy="18" r="4"></circle>
          <circle cx="38" cy="18" r="13"></circle>
          <circle cx="38" cy="18" r="21"></circle>
          <path d="M58 7c5 6 6 16 1 24"></path>
        </svg>
      `,
      words: `
        <svg class="stat-doodle stat-doodle--words" viewBox="0 0 80 36" aria-hidden="true">
          <path d="M8 24c7-20 12 12 20-6s14 12 23-5 11 9 21-6"></path>
          <circle cx="68" cy="8" r="3"></circle>
        </svg>
      `
    };

    return doodles[type] || "";
  }

  function renderRecentStats({ notes, posts, galleryItems, musicItems }) {
    if (!recentStats) {
      return;
    }

    const stats = [
      { type: "notes", label: "NOTES", zh: "碎碎念", value: notes.length },
      { type: "posts", label: "POSTS", zh: "文章", value: posts.length },
      { type: "visual", label: "VISUAL", zh: "影像", value: galleryItems.length },
      { type: "music", label: "MUSIC", zh: "音乐", value: musicItems.length },
      { type: "words", label: "WORDS", zh: "字数", value: formatCompactNumber(estimateTotalWords(notes, posts)) }
    ];

    recentStats.innerHTML = stats
      .map(
        (item) => `
          <article class="home-recent-stat home-recent-stat--${escapeHtml(item.type)}">
            <span class="home-recent-stat__mark">
              ${renderStatDoodle(item.type)}
              <strong>${escapeHtml(String(item.value))}</strong>
            </span>
            <span class="home-recent-stat__zh">${escapeHtml(item.zh)}</span>
          </article>
        `
      )
      .join("");
  }

  function renderHomeHeroCopy() {
    if (!heroCopy) {
      return;
    }

    heroCopy.innerHTML = `
      <p class="hero-copy__kicker" data-design-id="kicker">${escapeHtml(HOME_HERO_COPY.kicker)}</p>
      <h1 class="hero-copy__title" data-design-id="title">
        ${HOME_HERO_COPY.titleLines.map((line) => `<span>${escapeHtml(line)}</span>`).join("")}
      </h1>
      <p class="hero-copy__desc" data-design-id="desc">${escapeHtml(HOME_HERO_COPY.description)}</p>
      <p class="hero-copy__lead" data-design-id="lead">${escapeHtml(HOME_HERO_COPY.lead)}</p>
      <div class="hero-copy__actions" data-design-id="actions">
        ${HOME_HERO_COPY.actions
          .map(
            (action) => `
              <a class="${escapeHtml(action.className)}" href="${escapeHtml(action.href)}">${escapeHtml(action.label)}</a>
            `
          )
          .join("")}
      </div>
    `;
  }

  function bindHomeHeroScrollEffect() {
    const hero = document.querySelector(".home-hero");

    if (!hero || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.documentElement.style.setProperty("--home-hero-scroll-progress", "0");
      document.documentElement.style.setProperty("--home-hero-effect-progress", "0");
      return;
    }

    let ticking = false;

    const syncProgress = () => {
      if (signal.aborted) return;
      const scrollY = window.scrollY;
      const progress = Math.min(Math.max(scrollY / 280, 0), 1);
      const effectProgress = Math.min(Math.max((scrollY - 112) / 168, 0), 1);
      document.documentElement.style.setProperty("--home-hero-scroll-progress", progress.toFixed(3));
      document.documentElement.style.setProperty("--home-hero-effect-progress", effectProgress.toFixed(3));
      ticking = false;
    };

    syncProgress();

    window.addEventListener(
      "scroll",
      () => {
        if (ticking) {
          return;
        }

        ticking = true;
        window.requestAnimationFrame(syncProgress);
      },
      { passive: true, signal }
    );
  }

  function extractHeroImageUrl(value) {
    if (value && typeof value === "object" && typeof value.image_url === "string") {
      return value.image_url;
    }

    if (typeof value === "string") {
      return value;
    }

    return "";
  }

  function setHeroState(source, status) {
    document.body.dataset.homeHeroSource = source;
    document.body.dataset.homeHeroStatus = status;
  }

  function preloadImage(src) {
    return new Promise((resolve, reject) => {
      if (!src) {
        reject(new Error("Missing hero image source"));
        return;
      }

      const image = new Image();
      image.onload = () => resolve(src);
      image.onerror = reject;
      image.src = src;
    });
  }

  async function setHomeHeroImage(src, source) {
    if (!heroImage || !src) {
      setHeroState(source || HERO_PLACEHOLDER_SOURCE, "empty");
      return false;
    }

    try {
      const bundled = src === DEFAULT_HERO_IMAGE || src.split("?")[0].endsWith("/covers/home/" + heroImage.dataset.original);
      const loadedSrc = bundled ? heroImage.currentSrc || heroImage.src : await preloadImage(src);
      if (signal.aborted) return;
      heroImage.classList.remove("is-loaded");
      if (!bundled) {
        heroImage.removeAttribute("srcset");
        heroImage.src = loadedSrc;
      }
      document.documentElement.style.setProperty("--home-hero-image", `url("${loadedSrc}")`);
      document.body.style.setProperty("--home-hero-image", `url("${loadedSrc}")`);
      requestAnimationFrame(() => {
        if (signal.aborted) return;
        heroImage.classList.add("is-loaded");
        setHeroState(source, "loaded");
      });
      return true;
    } catch (error) {
      if (signal.aborted) return;
      setHeroState(source || HERO_PLACEHOLDER_SOURCE, "failed");
      return false;
    }
  }

  function resolveFeaturedStory(notes, posts) {
    const featuredNote = notes.find((item) => item?.featured || item?.pinned) || null;
    const latestPost = posts[0] || null;

    if (featuredNote) {
      return {
        label: "碎碎念",
        title: plainTextExcerpt(featuredNote.content, 26) || "置顶碎碎念",
        summary: plainTextExcerpt(featuredNote.content, 110),
        date: featuredNote.publish_date || featuredNote.created_at,
        href: "notes.html"
      };
    }

    return {
      label: latestPost?.category || "文章",
      title: latestPost?.title || "最新文章",
      summary: latestPost
        ? plainTextExcerpt(latestPost.summary || latestPost.title, 120)
        : "这里会优先显示一篇最新文章或置顶碎碎念。",
      date: latestPost?.publish_date || "",
      href: latestPost ? `post.html?slug=${encodeURIComponent(latestPost.slug)}` : "writing.html"
    };
  }

  async function applyHomeHeroSetting() {
    setHeroState(HERO_PLACEHOLDER_SOURCE, "loading");

    try {
      const value = await published(readHero);
      if (signal.aborted) return;
      const imageUrl = extractHeroImageUrl(value);

      if (imageUrl) {
        const didLoadRemoteHero = await setHomeHeroImage(imageUrl, "site_settings");
        if (signal.aborted) return;
        if (didLoadRemoteHero) {
          return;
        }
      }

      await setHomeHeroImage(DEFAULT_HERO_IMAGE, "default");
    } catch (error) {
      if (signal.aborted) return;
      await setHomeHeroImage(DEFAULT_HERO_IMAGE, "default");
    }
  }

  function renderHomePreview() {
    if (!recentGrid) {
      return;
    }

    recentGrid.innerHTML = `
      <div class="recent-main-grid" data-design-id="activity">
        ${calendarMarkup}
        ${miniDeckMarkup}

        ${homeNavMarkup}
      </div>
    `;

    bindHomeNav(recentGrid.querySelector(".home-v3-nav"), signal);
    mountMiniDeck(recentGrid.querySelector(".home-photo-music"), signal);
  }

  function renderSignalsGrid({ notes, posts, galleryItems, musicItems }) {
    if (!signalsGrid) {
      return;
    }

    const randomNote = notes.length ? notes[Math.floor(Math.random() * notes.length)] : null;
    const updates = [
      ...notes.slice(0, 2).map((item) => ({
        type: "碎碎念",
        title: plainTextExcerpt(item.content, 32) || "一条碎碎念",
        date: item.publish_date || item.created_at,
        href: "notes.html"
      })),
      ...posts.slice(0, 2).map((item) => ({
        type: "文章",
        title: item.title,
        date: item.publish_date,
        href: `post.html?slug=${encodeURIComponent(item.slug)}`
      })),
      ...galleryItems.slice(0, 1).map((item) => ({
        type: "视觉",
        title: item.title || "视觉作品",
        date: item.publish_date,
        href: "gallery.html"
      })),
      ...musicItems.slice(0, 1).map((item) => ({
        type: "音乐",
        title: item.title || "音乐条目",
        date: item.publish_date,
        href: "music.html"
      }))
    ].sort((left, right) => new Date(right.date).getTime() - new Date(left.date).getTime());

    signalsGrid.innerHTML = `
      <div class="home-content-flow">
        <section class="home-row home-row--signals">
          <article class="home-quote-feature">
            <p class="section-label">Random Line</p>
            <h3>随机一句话</h3>
            <blockquote class="home-random-quote">${escapeHtml(randomNote ? plainTextExcerpt(randomNote.content, 120) : "等有更多碎碎念之后，这里会随机出现一句。")}</blockquote>
          </article>

          <section class="home-updates-block">
            <div class="home-row__intro home-row__intro--compact">
              <p class="section-label">Updates</p>
              <h3>最近更新</h3>
            </div>
            <div class="home-updates-block__list">
              ${
                updates.length
                  ? updates
                      .map(
                        (item) => `
                          <a class="home-list-item" href="${escapeHtml(item.href)}">
                            <strong>${escapeHtml(item.title)}</strong>
                            <span>${escapeHtml(`${item.type} · ${formatDate(item.date)}`)}</span>
                          </a>
                        `
                      )
                      .join("")
                  : '<p class="home-empty-note">近期更新会自动汇总在这里。</p>'
              }
            </div>
          </section>
        </section>
      </div>
    `;
  }

  async function initHomePage() {
    renderHomeHeroCopy();
    renderHomePreview();
    const populatePreviews = recentGrid && mountPreviews(recentGrid, signal);
    const calendar = recentGrid?.querySelector(".creation-calendar");
    const fillCalendar = calendar && mountCreationCalendar(calendar, signal);
    bindHomeHeroScrollEffect();
    applyHomeHeroSetting();

    const data = {notes: [], posts: [], galleryItems: [], musicItems: []};
    const sources = {
      notes: published(listPublishedNotes),
      posts: published(readPosts),
      galleryItems: calendarPhotos(),
      musicItems: published(listPublishedMusicItems)
    };
    await Promise.allSettled(Object.entries(sources).map(async ([name, ready]) => {
      const rows = await ready;
      if (signal.aborted) return;
      data[name] = rows;
      if (name === "notes") populatePreviews?.(data);
      renderRecentStats(data);
      fillCalendar?.(data);
    }));
  }

  initHomePage().then(layoutController(signal));
}
