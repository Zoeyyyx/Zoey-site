import { listPublishedGalleryItems } from "../services/gallery-service.js";
import { escapeHtml, formatDate } from "../lib/utils.js";

const gridRoot = document.querySelector("#visual-grid");
const filterButtons = document.querySelectorAll("[data-visual-filter]");
const publishedCountNode = document.querySelector("#galleryPublishedCount");

const CATEGORY_BOOKS = [
  {
    key: "drawing",
    title: "Drawing",
    label: "画画",
    subtitle: "画画集",
    accent: "var(--highlight)",
    coverTone: "var(--text-primary)"
  },
  {
    key: "photo",
    title: "Photography",
    label: "摄影",
    subtitle: "摄影集",
    accent: "var(--brand)",
    coverTone: "var(--text-primary)"
  },
  {
    key: "misc",
    title: "Fragments",
    label: "杂项",
    subtitle: "碎片集",
    accent: "var(--brand)",
    coverTone: "var(--text-primary)"
  }
];

let items = [];
let currentFilter = "all";
let lightbox;
let currentLightboxItems = [];
let currentLightboxIndex = 0;
let currentLightboxBook = null;
let selectedShelfIndex = 0;
let lastShelfWheelAt = 0;
let flowObserver = null;
let flowScrollFrame = 0;

const randomCoverIds = new Map();

function resolveCategoryLabel(category) {
  if (category === "drawing" || category === "画画") {
    return "画画";
  }
  if (category === "photo" || category === "摄影") {
    return "摄影";
  }
  return "杂项";
}

function normalizeCategory(category) {
  if (category === "画画") {
    return "drawing";
  }
  if (category === "摄影") {
    return "photo";
  }
  if (category === "杂项") {
    return "misc";
  }
  return category || "misc";
}

function getCurrentFilterLabel() {
  if (currentFilter === "all") {
    return "作品书架";
  }

  const labels = {
    drawing: "画画",
    photo: "摄影",
    misc: "杂项"
  };

  return labels[currentFilter] || "视觉";
}

function getCategoryMeta(category) {
  const normalized = normalizeCategory(category);
  return CATEGORY_BOOKS.find((book) => book.key === normalized) || CATEGORY_BOOKS[CATEGORY_BOOKS.length - 1];
}

function pickRandomCoverItem(bookKey, bookItems) {
  const cachedId = randomCoverIds.get(bookKey);
  const cached = bookItems.find((item) => item.id === cachedId);

  if (cached) {
    return cached;
  }

  const randomItem = bookItems[Math.floor(Math.random() * bookItems.length)] || bookItems[0];
  if (randomItem?.id) {
    randomCoverIds.set(bookKey, randomItem.id);
  }
  return randomItem;
}

function getCategoryBooks() {
  const groupedItems = new Map(CATEGORY_BOOKS.map((book) => [book.key, []]));

  items.forEach((item) => {
    const key = getCategoryMeta(item.category).key;
    groupedItems.get(key)?.push(item);
  });

  return CATEGORY_BOOKS
    .filter((book) => currentFilter === "all" || book.key === currentFilter)
    .map((book) => {
      const bookItems = groupedItems.get(book.key) || [];
      return {
        ...book,
        items: bookItems,
        coverItem: pickRandomCoverItem(book.key, bookItems)
      };
    })
    .filter((book) => book.items.length);
}

function getTotalPageCount(books) {
  return books.reduce((count, book) => count + book.items.length, 0);
}

function getBookVisualState(index, activeIndex) {
  const offset = index - activeIndex;
  const absOffset = Math.abs(offset);

  return {
    offset,
    absOffset,
    scale: Math.max(0.72, 1 - absOffset * 0.08).toFixed(2),
    opacity: Math.max(0.34, 1 - absOffset * 0.16).toFixed(2),
    rotation: `${Math.max(-16, Math.min(16, offset * -3))}deg`,
    zIndex: String(100 - absOffset)
  };
}

function getImageMarkup(item, mode = "cover") {
  const imageUrl = item.thumbnail_url || item.image_url;
  const placeholderClass = `visual-work-placeholder visual-work-placeholder-${escapeHtml(normalizeCategory(item.category))}`;

  if (!imageUrl) {
    return `<div class="${placeholderClass}"><span>${escapeHtml(item.title || "Visual")}</span></div>`;
  }

  return `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(item.title)}" ${mode === "cover" ? 'loading="lazy"' : ""}>`;
}

function ensureLightbox() {
  if (lightbox) {
    return;
  }

  lightbox = document.createElement("div");
  lightbox.className = "visual-lightbox";
  lightbox.setAttribute("aria-hidden", "true");
  lightbox.innerHTML = `
    <div class="visual-lightbox-backdrop" data-lightbox-close></div>
    <div class="visual-lightbox-dialog visual-flow-reader" role="dialog" aria-modal="true" aria-label="视觉作品信息流查看">
      <button class="visual-lightbox-close" type="button" data-lightbox-close aria-label="关闭">×</button>
      <header class="visual-flow-head">
        <h2 class="visual-reader-title"></h2>
        <p class="visual-reader-count"></p>
      </header>
      <div class="visual-flow-shell">
        <nav class="visual-flow-thumbs" data-flow-thumbs aria-label="作品预览"></nav>
        <div class="visual-flow-list" data-flow-list></div>
      </div>
    </div>
  `;

  lightbox.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }

    if (target.hasAttribute("data-lightbox-close")) {
      closeLightbox();
      return;
    }

    const thumb = target.closest("[data-flow-target]");
    if (thumb instanceof HTMLElement) {
      scrollFlowToIndex(Number(thumb.getAttribute("data-flow-target")));
      return;
    }

    if (target.classList.contains("visual-lightbox-backdrop")) {
      closeLightbox();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (!lightbox?.classList.contains("open")) {
      return;
    }

    if (event.key === "Escape") {
      closeLightbox();
    }
  });

  document.body.append(lightbox);
}

function closeLightbox() {
  if (!lightbox) {
    return;
  }

  flowObserver?.disconnect();
  flowObserver = null;
  window.cancelAnimationFrame(flowScrollFrame);
  flowScrollFrame = 0;
  document.body.classList.remove("gallery-reader-open");
  lightbox.classList.remove("open");
  lightbox.setAttribute("aria-hidden", "true");
}

function getFlowImageMarkup(item, mode = "main") {
  const imageUrl = mode === "thumb" ? item.thumbnail_url || item.image_url : item.image_url || item.thumbnail_url;

  if (!imageUrl) {
    return `<div class="visual-flow-placeholder"><span>${escapeHtml(item.title || "Visual")}</span></div>`;
  }

  return `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(item.title || "视觉作品")}" ${mode === "thumb" ? 'loading="lazy"' : ""}>`;
}

function renderFlowItem(item, index) {
  const category = resolveCategoryLabel(item.category);
  const date = formatDate(item.publish_date);

  return `
    <article class="visual-flow-item" data-flow-item="${index}" id="visual-flow-item-${index}">
      <figure class="visual-flow-media">
        ${getFlowImageMarkup(item)}
      </figure>
      <aside class="visual-flow-info">
        <time class="visual-flow-date" datetime="${escapeHtml(item.publish_date || "")}">${escapeHtml(date)}</time>
        <h3>${escapeHtml(item.title || "未命名作品")}</h3>
        <p class="visual-flow-desc">${escapeHtml(item.description || "这里还没有补充作品说明。")}</p>
        <div class="visual-flow-tags" aria-label="标签">
          <span>标签</span>
          <span>${escapeHtml(category)}</span>
          <span>${escapeHtml(date)}</span>
        </div>
      </aside>
    </article>
  `;
}

function renderFlowThumb(item, index) {
  return `
    <button class="visual-flow-thumb${index === currentLightboxIndex ? " is-active" : ""}" type="button" data-flow-target="${index}" aria-label="跳到 ${escapeHtml(item.title || "视觉作品")}">
      ${getFlowImageMarkup(item, "thumb")}
    </button>
  `;
}

function centerActiveFlowThumb(thumb) {
  const thumbs = lightbox?.querySelector("[data-flow-thumbs]");
  if (!(thumbs instanceof HTMLElement) || !(thumb instanceof HTMLElement)) {
    return;
  }

  const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  const horizontal = thumbs.scrollWidth > thumbs.clientWidth && thumbs.clientHeight < thumb.offsetHeight * 2;

  if (horizontal) {
    const left = thumb.offsetLeft - (thumbs.clientWidth - thumb.offsetWidth) / 2;
    thumbs.scrollTo({ left: Math.max(0, left), behavior });
    return;
  }

  const top = thumb.offsetTop - (thumbs.clientHeight - thumb.offsetHeight) / 2;
  thumbs.scrollTo({ top: Math.max(0, top), behavior });
}

function setActiveFlowThumb(index, forceCenter = false) {
  const nextIndex = Math.max(0, Math.min(index, currentLightboxItems.length - 1));
  const changed = nextIndex !== currentLightboxIndex;
  currentLightboxIndex = nextIndex;

  lightbox.querySelectorAll("[data-flow-target]").forEach((thumb) => {
    const isActive = Number(thumb.getAttribute("data-flow-target")) === currentLightboxIndex;
    thumb.classList.toggle("is-active", isActive);
    if (isActive) {
      thumb.setAttribute("aria-current", "true");
    } else {
      thumb.removeAttribute("aria-current");
    }
  });

  lightbox.querySelectorAll("[data-flow-item]").forEach((item) => {
    item.classList.toggle("is-active", Number(item.getAttribute("data-flow-item")) === currentLightboxIndex);
  });

  if (changed || forceCenter) {
    window.requestAnimationFrame(() => {
      centerActiveFlowThumb(lightbox?.querySelector(`[data-flow-target="${currentLightboxIndex}"]`));
    });
  }
}

function getNearestFlowIndex(list) {
  const listRect = list.getBoundingClientRect();
  const viewportCenter = listRect.top + listRect.height / 2;
  let nearestIndex = currentLightboxIndex;
  let nearestDistance = Number.POSITIVE_INFINITY;

  lightbox.querySelectorAll("[data-flow-item]").forEach((item) => {
    const itemRect = item.getBoundingClientRect();
    const distance = Math.abs(itemRect.top + itemRect.height / 2 - viewportCenter);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestIndex = Number(item.getAttribute("data-flow-item"));
    }
  });

  return nearestIndex;
}

function scrollFlowToIndex(index) {
  if (!Number.isInteger(index) || index < 0) {
    return;
  }

  const list = lightbox?.querySelector("[data-flow-list]");
  const item = lightbox?.querySelector(`[data-flow-item="${index}"]`);

  if (!(list instanceof HTMLElement) || !(item instanceof HTMLElement)) {
    return;
  }

  const listRect = list.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  const top = list.scrollTop + itemRect.top - listRect.top;

  window.cancelAnimationFrame(flowScrollFrame);
  list.scrollTo({ top, behavior: "instant" });
  setActiveFlowThumb(index);
}

function observeFlowItems() {
  flowObserver?.disconnect();
  const list = lightbox.querySelector("[data-flow-list]");
  const entries = lightbox.querySelectorAll("[data-flow-item]");

  if (!(list instanceof HTMLElement) || !entries.length) {
    return;
  }

  list.onscroll = () => {
    window.cancelAnimationFrame(flowScrollFrame);

    flowScrollFrame = window.requestAnimationFrame(() => {
      setActiveFlowThumb(getNearestFlowIndex(list));
    });
  };
}

function renderFlowReader(initialItem) {
  const thumbs = lightbox.querySelector("[data-flow-thumbs]");
  const list = lightbox.querySelector("[data-flow-list]");
  const readerTitle = lightbox.querySelector(".visual-reader-title");
  const readerCount = lightbox.querySelector(".visual-reader-count");

  if (thumbs) {
    thumbs.innerHTML = currentLightboxItems.map(renderFlowThumb).join("");
  }

  if (list) {
    list.innerHTML = currentLightboxItems.map(renderFlowItem).join("");
    list.scrollTop = 0;
  }

  if (readerTitle) {
    readerTitle.textContent = currentLightboxBook?.title || getCurrentFilterLabel();
  }

  if (readerCount) {
    const categoryLabel = currentLightboxBook?.label ? ` · ${currentLightboxBook.label}` : "";
    readerCount.textContent = `${currentLightboxItems.length} 页${categoryLabel}`;
  }

  observeFlowItems();
  window.requestAnimationFrame(() => {
    const initialIndex = currentLightboxItems.findIndex((entry) => entry.id === initialItem.id);
    setActiveFlowThumb(initialIndex, true);
    scrollFlowToIndex(initialIndex);
  });
}

function openLightbox(item, filteredItems, book = null) {
  ensureLightbox();
  currentLightboxBook = book;
  currentLightboxItems = filteredItems.length ? filteredItems : items;
  currentLightboxIndex = Math.max(0, currentLightboxItems.findIndex((entry) => entry.id === item.id));
  renderFlowReader(item);

  document.body.classList.add("gallery-reader-open");
  lightbox.classList.add("open");
  lightbox.setAttribute("aria-hidden", "false");
}

function renderGrid() {
  if (!gridRoot) {
    return;
  }

  const books = getCategoryBooks();
  const totalPages = getTotalPageCount(books);
  selectedShelfIndex = Math.min(Math.max(0, selectedShelfIndex), Math.max(0, books.length - 1));

  if (!books.length) {
    gridRoot.innerHTML = '<p class="notes-empty visual-empty">这个分类下还没有已发布的作品。</p>';
    return;
  }

  const selectedBook = books[selectedShelfIndex];
  gridRoot.innerHTML = `
    <section class="visual-selector" tabindex="0" aria-label="视觉作品分类书架">
      <header class="visual-selector-head">
        <h2>作品书架</h2>
        <p>${books.length} 本 · ${totalPages} 页</p>
      </header>
      <div class="visual-cover-track" data-visual-shelf>
        ${books
          .map((book, index) => {
            const visualState = getBookVisualState(index, selectedShelfIndex);

            return `
              <button
                class="visual-cover visual-cover--${escapeHtml(book.key)}${index === selectedShelfIndex ? " is-active" : ""}"
                type="button"
                data-gallery-book="${index}"
                style="--offset:${visualState.offset}; --abs-offset:${visualState.absOffset}; --cover-scale:${visualState.scale}; --cover-opacity:${visualState.opacity}; --cover-rotate:${visualState.rotation}; --cover-z:${visualState.zIndex}; --book-accent:${book.accent}; --book-tone:${book.coverTone};"
                aria-label="${index === selectedShelfIndex ? "打开" : "选择"}分类书：${escapeHtml(book.label)}"
              >
                <span class="visual-cover-spine" aria-hidden="true"></span>
                <span class="visual-cover-bookmark" aria-hidden="true"></span>
                <span class="visual-cover-art">${getImageMarkup(book.coverItem)}</span>
                <span class="visual-cover-sheen" aria-hidden="true"></span>
                <span class="visual-cover-title">${escapeHtml(book.label)}</span>
                <span class="visual-cover-meta">${book.items.length} 页</span>
              </button>
            `;
          })
          .join("")}
      </div>
      <div class="visual-selector-foot">
        <button class="visual-selector-arrow" type="button" data-gallery-shift="-1" aria-label="上一本书">‹</button>
        <button class="visual-selector-open" type="button" data-open-selected>打开 ${escapeHtml(selectedBook?.label || "分类书")}</button>
        <button class="visual-selector-arrow" type="button" data-gallery-shift="1" aria-label="下一本书">›</button>
      </div>
    </section>
  `;

  const applySelectedState = () => {
    gridRoot.querySelectorAll("[data-gallery-book]").forEach((button) => {
      const index = Number(button.getAttribute("data-gallery-book"));
      const visualState = getBookVisualState(index, selectedShelfIndex);
      const book = books[index];
      button.classList.toggle("is-active", index === selectedShelfIndex);
      button.style.setProperty("--offset", String(visualState.offset));
      button.style.setProperty("--abs-offset", String(visualState.absOffset));
      button.style.setProperty("--cover-scale", visualState.scale);
      button.style.setProperty("--cover-opacity", visualState.opacity);
      button.style.setProperty("--cover-rotate", visualState.rotation);
      button.style.setProperty("--cover-z", visualState.zIndex);
      button.setAttribute("aria-label", `${index === selectedShelfIndex ? "打开" : "选择"}分类书：${book?.label || "视觉"}`);
    });

    const openButton = gridRoot.querySelector("[data-open-selected]");
    if (openButton) {
      openButton.textContent = `打开 ${books[selectedShelfIndex]?.label || "分类书"}`;
    }
  };

  const updateSelected = (nextIndex) => {
    selectedShelfIndex = (nextIndex + books.length) % books.length;
    applySelectedState();
  };

  gridRoot.querySelectorAll("[data-gallery-book]").forEach((button) => {
    button.addEventListener("click", () => {
      const index = Number(button.getAttribute("data-gallery-book"));
      const book = books[index];
      if (!book) {
        return;
      }
      if (index === selectedShelfIndex) {
        openLightbox(book.coverItem || book.items[0], book.items, book);
        return;
      }
      updateSelected(index);
    });
  });

  gridRoot.querySelectorAll("[data-gallery-shift]").forEach((button) => {
    button.addEventListener("click", () => {
      updateSelected(selectedShelfIndex + Number(button.getAttribute("data-gallery-shift")));
    });
  });

  gridRoot.querySelector("[data-open-selected]")?.addEventListener("click", () => {
    if (selectedBook) {
      openLightbox(selectedBook.coverItem || selectedBook.items[0], selectedBook.items, selectedBook);
    }
  });

  gridRoot.querySelector("[data-visual-shelf]")?.addEventListener("wheel", (event) => {
    event.preventDefault();
    const now = Date.now();
    if (now - lastShelfWheelAt < 320 || Math.abs(event.deltaY) < 10) {
      return;
    }

    lastShelfWheelAt = now;
    updateSelected(selectedShelfIndex + (event.deltaY > 0 ? 1 : -1));
  }, { passive: false });
}

function renderSidebarMeta() {
  if (publishedCountNode) {
    publishedCountNode.textContent = String(items.length);
  }
}

async function initGalleryPage() {
  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      currentFilter = button.dataset.visualFilter || "all";
      selectedShelfIndex = 0;
      filterButtons.forEach((candidate) => {
        const isActive = candidate === button;
        candidate.classList.toggle("is-active", isActive);
        candidate.setAttribute("aria-pressed", String(isActive));
      });
      renderGrid();
    });
  });

  try {
    items = await listPublishedGalleryItems();
    renderSidebarMeta();
    renderGrid();
  } catch (error) {
    if (gridRoot) {
      gridRoot.innerHTML = '<p class="notes-empty visual-empty">视觉作品暂时无法读取，请先完成 Supabase 配置。</p>';
    }
    renderSidebarMeta();
  }
}

initGalleryPage();
